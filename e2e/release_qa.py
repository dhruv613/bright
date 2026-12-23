"""Release QA in a real browser: booking to paid, then layout, themes, motion and accessibility.

Needs a running unified server on a freshly seeded demo database (synthetic data only):

    SERVE_UNIFIED_DIST=true uvicorn main:app --port 8000      (from backend/)
    python e2e/release_qa.py

Environment:
    SEED_ADMIN_PASSWORD, SEED_WORKER_PASSWORD   the passwords used for the seed (required)
    BRIGHT_BASE_URL   default http://127.0.0.1:8000
    BROWSER_CHANNEL   e.g. msedge or chrome to use an installed browser
    CHROME_PATH       explicit browser executable
    AXE_PATH          path to axe.min.js (npm package axe-core) to run accessibility checks
"""
from __future__ import annotations

import asyncio
import os
import re
import sys
from pathlib import Path

from playwright.async_api import TimeoutError as PlaywrightTimeout
from playwright.async_api import async_playwright, expect

BASE = os.environ.get("BRIGHT_BASE_URL", "http://127.0.0.1:8000").rstrip("/")
ADMIN_EMAIL = "admin@brightcarwash.demo"
ADMIN_PASSWORD = os.environ["SEED_ADMIN_PASSWORD"]
WORKER_PASSWORD = os.environ["SEED_WORKER_PASSWORD"]
AXE_PATH = os.environ.get("AXE_PATH")
SHOTS = Path(__file__).resolve().parent / "screenshots"
WIDTHS = (320, 360, 390, 393, 430, 768, 1250, 1440)
PHONE, NAME, ADDRESS = "9800000011", "Test Customer", "Demo Society"

results: list[tuple[bool, str]] = []
runtime_errors: list[str] = []
a11y: dict[str, str] = {}


def check(ok: bool, label: str, detail: str = "") -> None:
    results.append((bool(ok), label))
    print(("PASS " if ok else "FAIL ") + label + (f"  [{detail}]" if detail else ""), flush=True)


def watch(page, name: str) -> None:
    def on_console(message):
        if message.type != "error":
            return
        url = message.location.get("url", "")
        # Expected: the session probe before sign-in, and the losing worker's accept.
        if ("401" in message.text and url.endswith(("/api/auth/me", "/api/track/me"))) or (
            "409" in message.text and url.endswith("/accept")
        ):
            return
        runtime_errors.append(f"{name}: {message.text[:160]} {url.replace(BASE, '')}")

    page.on("console", on_console)
    page.on("pageerror", lambda error: runtime_errors.append(f"{name}: {str(error)[:200]}"))


async def new_page(browser, name: str, width=1250, height=800, **options):
    context = await browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=width < 600,
        has_touch=width < 600,
        timezone_id="Asia/Kolkata",
        **options,
    )
    page = await context.new_page()
    page.set_default_timeout(12000)
    watch(page, name)
    return page


async def shot(page, name: str, full=False) -> None:
    await page.screenshot(path=str(SHOTS / f"{name}.jpg"), quality=60, type="jpeg", full_page=full)


async def settle(page, ms=900) -> None:
    await page.wait_for_load_state("load")
    try:  # the hero video can keep the network busy, so idle is best-effort
        await page.wait_for_load_state("networkidle", timeout=4000)
    except PlaywrightTimeout:
        pass
    await page.wait_for_timeout(ms)


async def goto(page, path: str, ms=900) -> None:
    await page.goto(BASE + path)
    await settle(page, ms)


async def api(page, path: str) -> dict:
    response = await page.context.request.get(BASE + path)
    assert response.ok, f"{path} -> {response.status}"
    return await response.json()


async def api_list(page, path: str) -> list:
    body = await api(page, path)
    return body if isinstance(body, list) else next(v for v in body.values() if isinstance(v, list))


def rupees(text: str) -> int:
    return int(re.sub(r"[^\d]", "", text) or 0)


async def customer_books(page) -> str:
    await goto(page, "/book")
    await page.get_by_role("button", name=re.compile("Radhanpur")).first.click()
    await page.get_by_role("button", name=re.compile("Continue to Wash")).click()
    await page.get_by_role("button", name=re.compile("CHOOSE A TIME")).click()
    await page.wait_for_timeout(900)
    slots = page.locator("button:not([disabled])", has_text=re.compile(r"^\s*\d{1,2}:\d\d\s*[AP]M"))
    await slots.nth(min(6, await slots.count() - 1)).click()
    await page.get_by_role("button", name=re.compile("Visit Details")).click()
    await page.get_by_placeholder("Your name").fill(NAME)
    await page.get_by_placeholder("+91 98XXXXXXXX").fill(PHONE)
    await page.get_by_placeholder("e.g., Honda City").fill("Honda City")
    await page.get_by_placeholder("House/Flat no., society name").fill(f"12 {ADDRESS}, Test Road")
    await page.get_by_role("button", name=re.compile("Review Request")).click()
    await page.get_by_role("button", name=re.compile("Send request|Submit|Request", re.I)).last.click()
    await expect(page.get_by_text("Request received").first).to_be_visible()
    return re.search(r"BR-\d+", await page.inner_text("body")).group(0)


async def admin_sign_in(page) -> None:
    await goto(page, "/admin/")
    await page.get_by_label("Admin Email").fill(ADMIN_EMAIL)
    await page.get_by_label("Password").fill(ADMIN_PASSWORD)
    await page.get_by_role("button", name=re.compile("Sign In")).click()
    await expect(page.get_by_text("Operations Desk")).to_be_visible()
    await settle(page)


async def worker_sign_in(page, who: str) -> None:
    await goto(page, "/worker/")
    await page.get_by_label("Worker Email").fill(f"{who}@brightcarwash.demo")
    await page.get_by_label("Password").fill(WORKER_PASSWORD)
    await page.get_by_role("button", name=re.compile("Sign", re.I)).click()
    await settle(page)
    await goto(page, "/worker/offers")


async def dashboard_numbers(page) -> dict:
    await goto(page, "/admin/", 1200)

    async def card(title: str) -> int:
        block = page.get_by_text(title, exact=True).first.locator("xpath=ancestor::*[contains(@class,'MuiCard-root') or contains(@class,'MuiPaper-root')][1]")
        lines = [line for line in (await block.inner_text()).split("\n") if re.fullmatch(r"₹?[\d,]+", line.strip())]
        return rupees(lines[0])

    return {
        "collections": await card("Today's Collections"),
        "completed": await card("Completed Washes"),
    }


async def booking_flow(browser) -> dict:
    today = None
    customer = await new_page(browser, "customer", 390, 844)
    admin = await new_page(browser, "admin")
    await admin_sign_in(admin)
    today = (await api(admin, "/api/health"))["serverNow"]
    today = (await admin.evaluate("iso => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date(iso))", today))
    before = (await api(admin, f"/api/admin/reports/daily?date={today}"))["money"]
    before_done = (await api(admin, f"/api/admin/reports/daily?date={today}"))["operations"]["completedJobs"]

    ref = await customer_books(customer)
    check(True, f"Customer creates booking {ref}")
    await customer.get_by_role("button", name=re.compile("Track Booking Status")).click()
    await settle(customer)
    check("#t=" not in customer.url, "Tracking secret is removed from the address bar", customer.url.replace(BASE, ""))
    await customer.reload()
    await settle(customer)
    check(ref in await customer.inner_text("body"), "Tracking page survives a refresh")

    await goto(admin, "/admin/assignments", 1500)
    row = admin.get_by_text(ref).first.locator("xpath=ancestor::*[.//button][1]")
    await row.get_by_role("button", name=re.compile("Broadcast Offer")).click()
    broadcast = admin.get_by_role("button", name=re.compile(r"Broadcast to [1-9]\d* Worker"))
    await expect(broadcast).to_be_enabled()
    label = await broadcast.inner_text()
    await broadcast.click()
    await settle(admin)
    check(True, f"Admin broadcasts ({label.strip()})")

    # Offers carry no reference, so match this booking's own date and start time.
    booked = next(x for x in await api_list(admin, "/api/admin/bookings") if x["id"] == ref)
    day = await admin.evaluate("d => new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', {day:'numeric', month:'short', timeZone:'Asia/Kolkata'})", booked["bookingDate"])
    minutes = booked["slotMinutes"]
    start = f"{(minutes // 60) % 12 or 12}:{minutes % 60:02d} {'PM' if minutes >= 720 else 'AM'} –"
    eligible: dict = {}
    for who in ("jay", "kunal", "ravi", "chirag"):
        page = await new_page(browser, who, 390, 844)
        await worker_sign_in(page, who)
        body = await page.inner_text("body")
        if await page.locator(".MuiCard-root").filter(has_text=f"{day} · {start}").count():
            check(not any(secret in body for secret in (PHONE, NAME, ADDRESS)), f"Offer for {who} hides customer contact and address")
            eligible[who] = page
        if len(eligible) == 3:
            break
    check(len(eligible) == 3, "Three workers receive the offer", ", ".join(eligible))
    (name_a, a), (name_b, b), (name_c, c) = list(eligible.items())[:3]

    async def offer_card(page):
        card = page.locator(".MuiCard-root").filter(has_text=f"{day} · {start}").filter(has=page.get_by_role("button", name="Accept wash"))
        assert await card.count() == 1, f"expected one offer card for {day} {start}, found {await card.count()}"
        return card

    await (await offer_card(a)).get_by_role("button", name="Decline").click()
    await a.get_by_role("button", name="Confirm Decline").click()
    await settle(a)
    check(True, f"Worker A ({name_a}) declines")
    await shot(b, "worker-offers-phone")

    statuses: dict = {}
    for name, page in ((name_b, b), (name_c, c)):
        page.on("response", lambda r, n=name: r.url.endswith("/accept") and statuses.__setitem__(n, r.status))
    buttons = [(await offer_card(page)).get_by_role("button", name="Accept wash") for page in (b, c)]
    await asyncio.gather(*(button.click() for button in buttons))
    await b.wait_for_timeout(2500)
    check(sorted(statuses.values()) == [200, 409], "B and C accept at once: exactly one wins", str(statuses))
    winner_name = next(name for name, status in statuses.items() if status == 200)
    winner, loser = (b, c) if winner_name == name_b else (c, b)
    loser_text = await loser.inner_text("body")
    check(re.search("Another worker accepted", loser_text) is not None, "Losing worker is told another worker accepted")
    check(not any(secret in loser_text for secret in (PHONE, NAME, ADDRESS)), "Losing worker sees no customer details")

    if "/jobs/" not in winner.url:
        await goto(winner, "/worker/")
        await winner.get_by_text(ref).first.click()
        await settle(winner)
    job_url = winner.url
    await winner.get_by_role("button", name="Start travel").click()
    await winner.get_by_role("button", name="Start wash").click()
    await winner.wait_for_timeout(1200)
    finish = winner.get_by_role("button", name=re.compile("Finish|checklist|items", re.I)).last
    check(await finish.is_disabled(), "Finish is locked before the checklist")
    boxes = winner.get_by_role("checkbox")
    total = await boxes.count()
    for index in range(total):
        await boxes.nth(index).click()
        await winner.wait_for_timeout(600)
    await winner.reload()
    await settle(winner)
    ticked = [await winner.get_by_role("checkbox").nth(i).is_checked() for i in range(total)]
    check(total > 0 and all(ticked), "Checklist ticks survive a refresh", f"{sum(ticked)}/{total}")
    await shot(winner, "worker-job-phone", full=True)
    job_state = (winner, job_url)
    await winner.get_by_role("button", name="Finish wash").click()
    await winner.wait_for_timeout(2000)
    body = await winner.inner_text("body")
    check(not any(secret in body for secret in (PHONE, ADDRESS)), "Worker finishes; contact and address disappear")
    await winner.get_by_role("button", name=re.compile("Report UPI")).click()
    await winner.get_by_role("dialog").get_by_role("button").last.click()
    await winner.wait_for_timeout(1500)
    pending = (await api(admin, f"/api/admin/reports/daily?date={today}"))["money"]
    check(pending["totalCollected"] == before["totalCollected"], "A reported payment is not counted until Admin confirms")

    await goto(admin, "/admin/payments", 1500)
    row = admin.locator("tr", has_text=ref).first
    await row.get_by_role("button").first.click()
    await admin.wait_for_timeout(700)
    await admin.get_by_role("dialog").get_by_role("button").last.click()
    await admin.wait_for_timeout(1800)
    paid_row = await admin.locator("tr", has_text=ref).first.inner_text()
    check("Paid" in paid_row, "Admin confirms the payment", " ".join(paid_row.split())[:110])

    await customer.reload()
    await settle(customer, 1500)
    text = await customer.inner_text("body")
    check("Wash complete" in text and re.search(r"\bPaid\b", text, re.I) is not None, "Customer sees completion and paid status")
    await shot(customer, "customer-tracking-paid", full=True)

    daily = await api(admin, f"/api/admin/reports/daily?date={today}")
    monthly = await api(admin, f"/api/admin/reports/monthly?month={today[:7]}")
    money = daily["money"]
    amount = 599
    check(money["upiReceived"] - before["upiReceived"] == amount, "Daily report: UPI rose by the booking price")
    check(money["totalCollected"] == money["cashReceived"] + money["upiReceived"], "Daily report: total equals cash plus UPI")
    check(money["totalCollected"] == sum(x["amountInr"] for x in daily["collectionBookings"]), "Daily report: total equals its rows")
    check(daily["operations"]["completedJobs"] == before_done + 1, "Daily report: one more completed job")
    dash = await dashboard_numbers(admin)
    check(dash["collections"] == money["totalCollected"], "Dashboard collections match the daily report", f"{dash['collections']} / {money['totalCollected']}")
    check(dash["completed"] == daily["operations"]["completedJobs"], "Dashboard completed washes match the daily report", f"{dash['completed']} / {daily['operations']['completedJobs']}")
    await shot(admin, "admin-dashboard-light", full=True)
    await goto(admin, "/admin/reports/daily", 1500)
    check(f"{money['totalCollected']:,}" in await admin.inner_text("body"), "Daily Reports page shows the same total")
    await shot(admin, "admin-daily-report", full=True)
    await goto(admin, "/admin/reports/monthly", 1500)
    month_text = await admin.inner_text("body")
    month_total = next((v for k, v in _walk(monthly) if k == "totalCollected"), None)
    check(month_total is not None and f"{month_total:,}" in month_text, "Monthly Reports page shows the month's collections", str(month_total))
    for label, path in (("daily", f"/api/admin/reports/daily/csv?date={today}"), ("monthly", f"/api/admin/reports/monthly/csv?month={today[:7]}")):
        response = await admin.context.request.get(BASE + path)
        check(response.ok and "text/csv" in response.headers.get("content-type", ""), f"{label} CSV export downloads")

    await goto(admin, "/admin/bookings")
    await admin.reload()
    await settle(admin)
    check("/admin/bookings" in admin.url and ref in await admin.inner_text("body"), "Admin stays signed in after a refresh")
    return {"admin": admin, "worker": winner, "job_url": job_state[1], "customer": customer, "today": today}


def _walk(node):
    if isinstance(node, dict):
        for key, value in node.items():
            yield key, value
            yield from _walk(value)


OVERFLOW_JS = """() => {
  const vw = document.documentElement.clientWidth;
  const clippedOnPurpose = el => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll)/.test(s.overflowX)) return true;
      if (p.matches('.br-hero, .br-floating, .MuiDrawer-root, .br-intro, .br-mask-line, .MuiTableContainer-root, .apexcharts-canvas')) return true;
    }
    return false;
  };
  const bad = [];
  if (document.documentElement.scrollWidth > vw + 1) bad.push('page scrolls sideways ' + document.documentElement.scrollWidth);
  for (const el of document.querySelectorAll('button, a, input, select, textarea, h1, h2, h3, h4, h5, p, label, .MuiChip-root')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    // MUI draws switch and checkbox inputs oversized and transparent on purpose.
    if (el.closest('[aria-hidden="true"], .MuiDrawer-root, .br-mobile-sticky, .MuiSwitch-root')) continue;
    if ((r.right > vw + 1 || r.left < -1) && !clippedOnPurpose(el)) bad.push(el.tagName + ' "' + (el.textContent || '').trim().slice(0, 30) + '"');
  }
  return bad.slice(0, 4);
}"""


async def responsive(state: dict) -> None:
    visitor = await new_page(state["admin"].context.browser, "visitor")
    groups = (
        ("customer", visitor, ["/", "/book", "/track"]),
        ("admin", state["admin"], [f"/admin/{p}" for p in ("", "bookings", "calendar", "assignments", "workers", "customers", "packages", "vehicles", "service-areas", "payments", "reports/daily", "reports/monthly", "notifications", "settings", "profile")]),
        ("worker", state["worker"], [f"/worker/{p}" for p in ("", "offers", "schedule", "history", "payments", "notifications", "profile")] + [state["job_url"].replace(BASE, "")]),
    )
    for panel, page, paths in groups:
        for width in WIDTHS:
            await page.set_viewport_size({"width": width, "height": 800 if width > 600 else 780})
            problems = []
            for path in paths:
                await goto(page, path, 500)
                for item in await page.evaluate(OVERFLOW_JS):
                    problems.append(f"{path}: {item}")
                if path == paths[0]:
                    await shot(page, f"{panel}-{width}")
            check(not problems, f"{panel} at {width}px: no overflow on {len(paths)} pages", "; ".join(problems[:4]))


async def themes(state: dict) -> None:
    for panel, page, toggle, key in (
        ("admin", state["admin"], "Toggle color theme", "/admin/"),
        ("worker", state["worker"], "Toggle theme", "/worker/"),
    ):
        await page.set_viewport_size({"width": 1250, "height": 800})
        await goto(page, key)
        read = "() => getComputedStyle(document.body).backgroundColor"
        light = await page.evaluate(read)
        await axe(page, f"{panel} light")
        await page.get_by_role("button", name=toggle).click()
        await page.wait_for_timeout(600)
        dark = await page.evaluate(read)
        await page.reload()
        await settle(page)
        check(light != dark and await page.evaluate(read) == dark, f"{panel}: dark theme applies and survives a refresh")
        await shot(page, f"{panel}-dark", full=True)
        await axe(page, f"{panel} dark")
        await page.get_by_role("button", name=toggle).click()


async def navigation(state: dict) -> None:
    browser = state["admin"].context.browser
    page = await new_page(browser, "nav", 390, 844)
    await goto(page, "/", 1500)
    await page.get_by_role("button", name="Open menu").click()
    drawer = page.get_by_role("dialog", name="Site navigation")
    await expect(drawer).to_be_visible()
    await page.keyboard.press("Escape")
    await expect(drawer).to_be_hidden()
    check(True, "Customer mobile menu opens and Escape closes it")
    await page.get_by_role("button", name="Open menu").click()
    await drawer.get_by_text(re.compile("book", re.I)).first.click()
    await settle(page)
    check("/book" in page.url or "#" in page.url, "Customer menu link navigates", page.url.replace(BASE, ""))
    await page.go_back()
    await settle(page)
    check(page.url.rstrip("/") == BASE, "Browser Back returns to the home page")
    for panel, target, button, link in (
        ("admin", state["admin"], "Open navigation menu", "Payments"),
        ("worker", state["worker"], "Toggle navigation menu", "Schedule"),
    ):
        await target.set_viewport_size({"width": 390, "height": 844})
        await goto(target, f"/{panel}/")
        await target.get_by_role("button", name=button).click()
        await target.wait_for_timeout(500)
        await target.locator(".MuiDrawer-root").get_by_text(link).first.click()
        await settle(target)
        check(link.lower() in target.url.lower(), f"{panel} mobile menu navigates to {link}")


async def motion(browser) -> None:
    for width, height in ((1250, 712), (390, 844)):
        page = await new_page(browser, f"motion{width}", width, height)
        await goto(page, "/", 2200)
        read = """() => {
          const s = sel => { const e = document.querySelector(sel); if (!e) return null;
            const t = getComputedStyle(e).transform; return t === 'none' ? 1 : +new DOMMatrix(t).a.toFixed(3); };
          return { hero: s('.br-hero-frame'), main: s('.br-float-main'),
                   video: (document.querySelector('video') || {}).paused === false };
        }"""
        top = await page.evaluate(read)
        await page.screenshot(path=str(SHOTS / f"landing-{width}-hero.jpg"), type="jpeg", quality=60)
        await page.evaluate("window.scrollTo(0, innerHeight * 0.7)")
        await page.wait_for_timeout(1300)
        mid = await page.evaluate(read)
        await page.evaluate("window.scrollTo(0, 0)")
        await page.wait_for_timeout(1500)
        back = await page.evaluate(read)
        check(top["video"], f"{width}px: hero video plays")
        check(mid["hero"] < top["hero"] and abs(back["hero"] - top["hero"]) < 0.01, f"{width}px: hero shrinks on scroll and reverses", f"{top['hero']} -> {mid['hero']} -> {back['hero']}")
        floating = await page.evaluate("document.querySelector('.br-floating').getBoundingClientRect().top + scrollY")
        await page.evaluate(f"window.scrollTo(0, {floating} - innerHeight * 0.8)")
        await page.wait_for_timeout(1300)
        small = (await page.evaluate(read))["main"]
        await page.evaluate(f"window.scrollTo(0, {floating} + innerHeight * 0.3)")
        await page.wait_for_timeout(1300)
        big = (await page.evaluate(read))["main"]
        await page.screenshot(path=str(SHOTS / f"landing-{width}-gallery.jpg"), type="jpeg", quality=60)
        await page.evaluate(f"window.scrollTo(0, {floating} - innerHeight * 0.8)")
        await page.wait_for_timeout(1500)
        again = (await page.evaluate(read))["main"]
        check(big > small and abs(again - small) < 0.02, f"{width}px: gallery photo grows and reverses", f"{small} -> {big} -> {again}")
        loaded = await page.evaluate("""() => [...document.querySelectorAll('.br-float-img')].every(i => {
            const r = i.getBoundingClientRect(); return i.complete && i.naturalWidth > 0 && r.right > 0 && r.left < innerWidth; })""")
        check(loaded, f"{width}px: all five gallery photos load and are on screen")
    still = await new_page(browser, "reduced", 1250, 712, reduced_motion="reduce")
    await goto(still, "/", 800)
    await still.evaluate("window.scrollTo(0, innerHeight)")
    await still.wait_for_timeout(800)
    await axe(still, "customer home (resting state, no scroll fade)")
    static = await still.evaluate("() => [getComputedStyle(document.querySelector('.br-hero-frame')).transform, document.querySelectorAll('video').length]")
    check(static[0] == "none" and static[1] == 0, "Reduced motion: no scroll animation and no autoplay video", str(static))
    for path in ("/book", "/track"):
        await goto(still, path)
        await axe(still, f"customer {path}")
    for panel in ("admin", "worker"):
        await goto(still, f"/{panel}/login")
        await axe(still, f"{panel} login")


async def axe(page, label: str) -> None:
    if not AXE_PATH:
        return
    await page.add_script_tag(path=AXE_PATH)
    found = await page.evaluate(
        """async () => (await axe.run({ exclude: [["[data-logo]"]] }, { resultTypes: ['violations'] })).violations
             .filter(v => v.impact === 'serious' || v.impact === 'critical')
             .map(v => `${v.id} x${v.nodes.length} e.g. ${v.nodes[0].target.join(' ').slice(0, 90)}`)"""
    )
    check(not found, f"Accessibility (serious/critical): {label}", " | ".join(found))


async def main() -> int:
    SHOTS.mkdir(exist_ok=True)
    async with async_playwright() as playwright:
        options = {}
        if os.environ.get("CHROME_PATH"):
            options["executable_path"] = os.environ["CHROME_PATH"]
        elif os.environ.get("BROWSER_CHANNEL"):
            options["channel"] = os.environ["BROWSER_CHANNEL"]
        browser = await playwright.chromium.launch(**options)
        state = None
        for stage, run in (
            ("booking flow", lambda: booking_flow(browser)),
            ("responsive", lambda: responsive(state)),
            ("themes", lambda: themes(state)),
            ("navigation", lambda: navigation(state)),
            ("motion", lambda: motion(browser)),
        ):
            print(f"--- {stage}", flush=True)
            try:
                value = await run()
                state = state or value
            except Exception as error:  # keep going so one broken step does not hide the rest
                check(False, f"{stage} stopped", str(error)[:400])
                if state is None:
                    break
        await browser.close()
    check(not runtime_errors, "No unexpected console or page errors", " | ".join(dict.fromkeys(runtime_errors))[:900])
    failed = [label for ok, label in results if not ok]
    print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed")
    for label in failed:
        print("  FAIL", label)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
