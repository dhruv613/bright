import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Phone,
  User,
  X,
} from 'lucide-react';
import { BUSINESS_FALLBACK, MEDIA } from '@/config/media';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { formatInr, publicApi, toTelHref, toWhatsappHref, type VehicleCategoryKey } from '@/services/api';
import { BrightWordmark } from '@/components/BrightWordmark';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const FAQS = [
  {
    q: 'Do you need water and electricity at my parking spot?',
    a: 'During booking you tell us whether water, power, and parking permission are ready. If anything is uncertain, our Mehsana team confirms with you before sending a specialist.',
  },
  {
    q: 'When and how do I pay?',
    a: 'You pay after the wash is completed by cash or UPI. No advance online payment is required.',
  },
  {
    q: 'Can I cancel or reschedule my booking?',
    a: 'Yes. From your account or private tracking link you can cancel before travel starts or request a new date and time. Your original visit stays untouched until dispatch approves the change.',
  },
  {
    q: 'What if no specialist is available for my chosen slot?',
    a: 'Every slot reflects live specialist shifts, leave, mapped areas, and travel buffers. If a slot fills up, we suggest available nearby alternatives immediately.',
  },
];

let introShownThisLoad = false;

export const HomePage: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const galleryRowRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const { customer, logout } = useCustomerAuth();

  const { data: catalog } = useQuery({
    queryKey: ['public-catalog'],
    queryFn: () => publicApi.getCatalog(),
    staleTime: 60_000,
  });

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 820 : false,
  );
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    const pref = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    return pref || Boolean(conn?.saveData);
  });

  const [introPhase, setIntroPhase] = useState<'white' | 'dark' | 'exit' | 'done'>(() =>
    introShownThisLoad ? 'done' : 'white',
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerOnLight, setHeaderOnLight] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleCategoryKey>('sedan');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Breakpoint & motion preference listeners
  useEffect(() => {
    const mqMob = window.matchMedia('(max-width: 820px)');
    const mqRed = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMob = () => setIsMobile(mqMob.matches);
    const onRed = () => setReducedMotion(mqRed.matches);
    mqMob.addEventListener('change', onMob);
    mqRed.addEventListener('change', onRed);
    return () => {
      mqMob.removeEventListener('change', onMob);
      mqRed.removeEventListener('change', onRed);
    };
  }, []);

  // Brief 0.7s white-to-black brand intro on first entry only
  useEffect(() => {
    if (reducedMotion || introShownThisLoad) {
      introShownThisLoad = true;
      setIntroPhase('done');
      return;
    }
    const t1 = window.setTimeout(() => setIntroPhase('dark'), 260);
    const t2 = window.setTimeout(() => setIntroPhase('exit'), 620);
    const t3 = window.setTimeout(() => {
      introShownThisLoad = true;
      setIntroPhase('done');
    }, 980);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [reducedMotion]);

  // Escape closes menu drawer
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Header hide/reveal on scroll direction + contrast switch + mobile sticky bar
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const heroH = heroSectionRef.current?.offsetHeight ?? window.innerHeight;
      const footerTop = footerRef.current?.getBoundingClientRect().top ?? 99999;

      setHeaderOnLight(y > heroH * 0.72);
      if (y > heroH && !menuOpen && footerTop > window.innerHeight * 0.85) {
        if (y < lastY - 4) setStickyVisible(true);
        else if (y > lastY + 8) setStickyVisible(false);
      } else {
        setStickyVisible(false);
      }

      if (menuOpen || y < 80) {
        setHeaderHidden(false);
      } else if (y > lastY + 10) {
        setHeaderHidden(true);
      } else if (y < lastY - 6) {
        setHeaderHidden(false);
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [menuOpen]);

  // Independent hero video playback (pause offscreen / tab hidden; never scrub video.currentTime!)
  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid || reducedMotion || videoFailed) return;

    const tryPlay = () => {
      if (document.hidden) return;
      vid.play().catch(() => undefined);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible) tryPlay();
        else vid.pause();
      },
      { threshold: 0.1 },
    );
    obs.observe(vid);

    const onVis = () => {
      if (document.hidden) vid.pause();
      else tryPlay();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      obs.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reducedMotion, videoFailed, isMobile]);

  // Headline lines rise out of their masks once the intro has cleared.
  const introDone = introPhase === 'done';
  useGSAP(
    () => {
      if (reducedMotion) return;
      const lines = '.br-mask-inner';
      const extras = '.br-hero-content .br-eyebrow, .br-hero-cta, .br-hero-call-cta';
      if (!introDone) {
        gsap.set(lines, { yPercent: 105 });
        gsap.set(extras, { autoAlpha: 0 });
        return;
      }
      gsap.fromTo(
        lines,
        { yPercent: 105 },
        { yPercent: 0, duration: 0.9, ease: 'power3.out', stagger: 0.11 },
      );
      gsap.fromTo(
        '.br-hero-content .br-eyebrow, .br-hero-cta, .br-hero-call-cta',
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out', delay: 0.35, stagger: 0.12 },
      );
    },
    { scope: rootRef, dependencies: [introDone, reducedMotion, isMobile], revertOnUpdate: true },
  );

  // Scoped GSAP ScrollTrigger choreography (native scroll, reversible transforms)
  useGSAP(
    () => {
      if (reducedMotion) return;

      const heroFrame = '.br-hero-frame';
      gsap.to(heroFrame, {
        scale: isMobile ? 0.94 : 0.875,
        ease: 'none',
        scrollTrigger: {
          trigger: '.br-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.4,
        },
      });

      gsap.to('.br-hero-content', {
        y: -52,
        opacity: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: '.br-hero',
          start: 'top top',
          end: '75% top',
          scrub: 0.35,
        },
      });

      gsap.utils.toArray<HTMLElement>('.br-detail-item').forEach((item) => {
        const img = item.querySelector('img');
        if (img) {
          gsap.fromTo(
            img,
            { scale: 1.09 },
            {
              scale: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: item,
                start: 'top 90%',
                end: 'top 35%',
                scrub: 0.4,
              },
            },
          );
        }
        gsap.fromTo(
          item,
          { opacity: 0.25, y: 28 },
          {
            opacity: 1,
            y: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: item,
              start: 'top 92%',
              end: 'top 55%',
              scrub: 0.35,
            },
          },
        );
      });

      // Section headings wipe up into view and hide again when scrolled back above them.
      gsap.utils.toArray<HTMLElement>('.br-section-title').forEach((title) => {
        gsap.fromTo(
          title,
          { clipPath: 'inset(0% -5% 100% -5%)', y: 34 },
          {
            clipPath: 'inset(-10% -5% -10% -5%)',
            y: 0,
            duration: 0.8,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: title,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          },
        );
      });

      // Detail photos open out from an inset crop.
      gsap.utils.toArray<HTMLElement>('.br-detail-img-wrap').forEach((wrap) => {
        gsap.fromTo(
          wrap,
          { clipPath: 'inset(14% 14% 14% 14%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            ease: 'none',
            scrollTrigger: { trigger: wrap, start: 'top 92%', end: 'top 40%', scrub: 0.4 },
          },
        );
      });

      // The black process section widens from an inset frame to the full width.
      gsap.fromTo(
        '.br-dark-panel',
        { clipPath: isMobile ? 'inset(0% 6% 0% 6%)' : 'inset(0% 12% 0% 12%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          ease: 'none',
          scrollTrigger: { trigger: '.br-dark-panel', start: 'top bottom', end: 'top 25%', scrub: 0.4 },
        },
      );

      // Floating gallery: the centre photo grows while the side photos drift by different amounts.
      gsap.fromTo(
        '.br-float-main',
        { scale: isMobile ? 0.605 : 0.9 },
        {
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.br-float-stage',
            start: 'top 90%',
            end: 'center 45%',
            scrub: 0.45,
          },
        },
      );
      gsap.utils.toArray<HTMLElement>('[data-drift]').forEach((el) => {
        const drift = Number(el.dataset.drift ?? '0') * (isMobile ? 0.4 : 1);
        const distance = () => (window.innerHeight * drift) / 100;
        gsap.fromTo(
          el,
          { y: distance },
          {
            y: () => -distance(),
            ease: 'none',
            scrollTrigger: {
              trigger: '.br-floating',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.45,
              invalidateOnRefresh: true,
            },
          },
        );
      });

      const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 300);
      return () => window.clearTimeout(refreshTimer);
    },
    { scope: rootRef, dependencies: [reducedMotion, isMobile], revertOnUpdate: true },
  );

  const skipIntro = () => {
    introShownThisLoad = true;
    setIntroPhase('done');
  };

  const scrollGallery = (dir: -1 | 1) => {
    galleryRowRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const businessPhone = catalog?.business.phone ?? BUSINESS_FALLBACK.phone;
  const telHref = toTelHref(businessPhone);
  const whatsappHref = toWhatsappHref(catalog?.business.whatsapp ?? businessPhone);
  const heroVideoSrc = isMobile ? MEDIA.heroMobileVideo : MEDIA.heroDesktopVideo;
  const heroPosterSrc = isMobile ? MEDIA.heroMobilePoster : MEDIA.heroDesktopPoster;

  return (
    <div ref={rootRef}>
      {/* Brief white-to-black brand intro */}
      {introPhase !== 'done' && (
        <div
          className={`br-intro ${introPhase === 'dark' ? 'phase-dark' : ''} ${introPhase === 'exit' ? 'phase-exit' : ''}`}
          onClick={skipIntro}
          role="presentation"
        >
          <BrightWordmark color={introPhase === 'white' ? 'dark' : 'light'} size="2rem" />
        </div>
      )}

      {/* Minimal transparent overlay header */}
      <header
        className={`br-header ${headerHidden ? 'is-hidden' : ''} ${headerOnLight ? 'on-light' : ''}`}
      >
        <button
          type="button"
          className="br-icon-btn"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <svg width="24" height="14" viewBox="0 0 24 14" fill="none" aria-hidden="true">
            <line x1="0" y1="2" x2="24" y2="2" stroke="currentColor" strokeWidth="1.5" />
            <line x1="0" y1="11" x2="24" y2="11" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>

        <Link to="/" aria-label="BRIGHT Door Step Car Wash Home">
          <BrightWordmark color={headerOnLight ? 'dark' : 'light'} size="1.45rem" />
        </Link>

        <Link
          to="/track"
          className="br-icon-btn"
          aria-label="Track booking"
          title="Track booking"
        >
          <CalendarCheck size={20} strokeWidth={1.6} />
        </Link>
      </header>

      {/* Accessible Slide-Out Menu Drawer */}
      {menuOpen && (
        <>
          <div className="br-drawer-backdrop" onClick={() => setMenuOpen(false)} />
          <nav className="br-drawer" role="dialog" aria-modal="true" aria-label="Site navigation">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
                <BrightWordmark color="light" size="1.5rem" />
                <button
                  type="button"
                  className="br-icon-btn"
                  aria-label="Close menu"
                  onClick={() => setMenuOpen(false)}
                >
                  <X size={22} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <Link to="/book" onClick={() => setMenuOpen(false)} style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', textTransform: 'uppercase' }}>
                  Book a Wash
                </Link>
                <a href="#services" onClick={() => setMenuOpen(false)} style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', textTransform: 'uppercase' }}>
                  Services & Prices
                </a>
                <a href="#gallery" onClick={() => setMenuOpen(false)} style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', textTransform: 'uppercase' }}>
                  See Our Work
                </a>
                <a href="#faq" onClick={() => setMenuOpen(false)} style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', textTransform: 'uppercase' }}>
                  FAQs
                </a>
                <Link to="/track" onClick={() => setMenuOpen(false)} style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', textTransform: 'uppercase' }}>
                  {customer ? 'My Bookings' : 'Track Booking'}
                </Link>
                {customer ? (
                  <div style={{ marginTop: 8, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'rgba(255,255,255,0.9)' }}>
                      <User size={16} /> {customer.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void logout();
                        setMenuOpen(false);
                      }}
                      style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', padding: '6px 10px', fontSize: '0.76rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <LogOut size={14} /> Sign out
                    </button>
                  </div>
                ) : (
                  <Link to="/login" onClick={() => setMenuOpen(false)} style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', textTransform: 'uppercase', color: 'var(--bright-gold)' }}>
                    Sign In
                  </Link>
                )}
              </div>
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.18)', paddingTop: 20, fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a href={telHref} style={{ fontWeight: 700, color: 'var(--bright-gold)' }}>Call Booking: {businessPhone}</a>
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a href={BUSINESS_FALLBACK.instagramHref} target="_blank" rel="noopener noreferrer">{BUSINESS_FALLBACK.instagram}</a>
              <div style={{ marginTop: 12, display: 'flex', gap: 16, opacity: 0.72, fontSize: '0.78rem' }}>
                <a href="/admin/">Admin portal</a>
                <a href="/worker/">Worker portal</a>
              </div>
            </div>
          </nav>
        </>
      )}

      {/* Hero Section (100svh, sharp corners, independent muted loop) */}
      <section ref={heroSectionRef} className="br-hero">
        <div className="br-hero-frame">
          <img
            src={heroPosterSrc}
            alt="Hand washing a soapy car window with a yellow sponge"
            className="br-hero-poster"
            fetchPriority="high"
          />
          {!reducedMotion && !videoFailed && (
            <video
              key={heroVideoSrc}
              ref={heroVideoRef}
              src={heroVideoSrc}
              poster={heroPosterSrc}
              className="br-hero-video"
              muted
              loop
              playsInline
              autoPlay
              preload="metadata"
              onError={() => setVideoFailed(true)}
            />
          )}
          <div className="br-hero-scrim" />

          <div className="br-hero-content">
            <div className="br-eyebrow">MEHSANA · GUJARAT</div>
            <h1 className="br-hero-title br-hero-title-desktop" aria-label="Doorstep Car Wash Inside and Out">
              <span className="br-mask-line"><span className="br-mask-inner">DOORSTEP CAR WASH</span></span>
              <span className="br-mask-line"><span className="br-mask-inner">INSIDE AND OUT</span></span>
            </h1>
            <h1 className="br-hero-title br-hero-title-mobile" aria-label="Doorstep Car Wash Inside + Out">
              <span className="br-mask-line"><span className="br-mask-inner">DOORSTEP</span></span>
              <span className="br-mask-line"><span className="br-mask-inner">CAR WASH</span></span>
              <span className="br-mask-line"><span className="br-mask-inner">INSIDE + OUT</span></span>
            </h1>
            <button
              type="button"
              className="br-hero-cta"
              onClick={() => navigate('/book')}
            >
              BOOK A WASH
            </button>
            <a
              href={telHref}
              className="br-hero-call-cta"
              aria-label={`Call Booking ${businessPhone}`}
            >
              <span className="br-hero-call-label">
                <Phone size={12} strokeWidth={2.2} /> CALL BOOKING
              </span>
              <span className="br-hero-call-number">{businessPhone}</span>
            </a>
          </div>

        </div>
      </section>

      {/* White Detail Spread */}
      <section className="br-details">
        <div className="br-details-head">
          <p className="br-section-label">THE BRIGHT WASH</p>
          <h2 className="br-section-title">Aapki car, hamari zimmedari.</h2>
          <p style={{ color: '#4a4a4a', lineHeight: 1.65, margin: 0 }}>
            Our team comes to your parking spot in Mehsana. We wash the body, wheels, and glass,
            vacuum the cabin, and dry the car by hand.
          </p>
        </div>

        {MEDIA.details.map((item, idx) => (
          <figure key={item.id} className={`br-detail-item pos-${idx}`} style={{ marginBlockStart: 0 }}>
            <div className="br-detail-img-wrap">
              <img src={item.src} alt={item.alt} loading="lazy" />
            </div>
            <figcaption className="br-detail-caption">
              <span className="br-sample-tag">{item.label}</span> · {item.caption}
            </figcaption>
          </figure>
        ))}
      </section>

      {/* Dark Process Section */}
      <section className="br-dark-wrap" id="how-it-works">
        <div className="br-dark-panel">
          <p className="br-section-label" style={{ color: 'rgba(255,255,255,0.65)' }}>
            THREE SIMPLE STEPS
          </p>
          <h2 className="br-section-title" style={{ color: '#FFFFFF', marginBottom: 12 }}>
            HOW IT WORKS
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.75)', maxWidth: 520, margin: '0 auto', lineHeight: 1.6 }}>
            Request a slot in under a minute, track your visit privately, and pay cash or UPI only
            after the checklist is completed.
          </p>

          <div className="br-process-grid">
            <div className="br-process-step">
              <div className="br-process-num">01</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem' }}>Choose Car & Slot</h3>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.72)', fontSize: '0.9rem', lineHeight: 1.55 }}>
                Check your Mehsana area, pick Hatchback, Sedan, or SUV/MUV, and choose a live IST time.
              </p>
            </div>
            <div className="br-process-step">
              <div className="br-process-num">02</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem' }}>Specialist Accepts</h3>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.72)', fontSize: '0.9rem', lineHeight: 1.55 }}>
                Eligible nearby specialists receive your offer. The first confirmed specialist is assigned to you.
              </p>
            </div>
            <div className="br-process-step">
              <div className="br-process-num">03</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem' }}>Checklist & Pay After</h3>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.72)', fontSize: '0.9rem', lineHeight: 1.55 }}>
                Follow live updates via your private tracking link and pay by cash or UPI after completion.
              </p>
            </div>
          </div>

          <img
            src={MEDIA.processPoster}
            alt="Wet roof and windscreen of a black car after rinsing"
            className="br-process-poster"
            loading="lazy"
          />

          <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <button
              type="button"
              className="br-hero-cta"
              onClick={() => navigate('/book')}
              style={{ marginTop: 0 }}
            >
              BOOK NOW
            </button>
            <a
              href={telHref}
              className="br-hero-call-cta"
              aria-label={`Call Booking ${businessPhone}`}
            >
              <span className="br-hero-call-label">
                <Phone size={12} strokeWidth={2.2} /> CALL BOOKING
              </span>
              <span className="br-hero-call-number">{businessPhone}</span>
            </a>
          </div>
        </div>
      </section>

      {/* Services & Live Pricing Strip */}
      <section className="br-services" id="services">
        <p className="br-section-label">PACKAGES · TRANSPARENT RATES</p>
        <h2 className="br-section-title">CHOOSE YOUR WASH</h2>
        <p style={{ color: '#555', margin: '0 0 8px', maxWidth: 600 }}>
          Transparent doorstep wash pricing loaded live. Pay after the wash by cash or UPI.
        </p>

        <div className="br-seg" role="radiogroup" aria-label="Select vehicle type">
          {(
            [
              { key: 'hatchback', label: 'Hatchback' },
              { key: 'sedan', label: 'Sedan' },
              { key: 'suv_muv', label: 'SUV / MUV' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.key}
              type="button"
              role="radio"
              aria-checked={selectedVehicle === cat.key}
              className={selectedVehicle === cat.key ? 'is-active' : ''}
              onClick={() => setSelectedVehicle(cat.key)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="br-pkg-grid">
          {(catalog?.packages ?? []).map((pkg) => (
            <article key={pkg.id} className="br-pkg-card">
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#6a6a6a' }}>
                  {pkg.durationMinutes} min {pkg.badge ? `· ${pkg.badge}` : ''}
                </div>
                <h3 style={{ margin: '6px 0 6px', fontSize: '1.25rem' }}>{pkg.name}</h3>
                <p style={{ margin: 0, color: '#555', fontSize: '0.88rem', lineHeight: 1.5 }}>{pkg.description}</p>
                <div className="br-pkg-price">{formatInr(pkg.prices[selectedVehicle])}</div>
                <ul style={{ paddingLeft: 18, margin: '12px 0 24px', color: '#333', fontSize: '0.86rem', lineHeight: 1.7 }}>
                  {pkg.inclusions.map((inc) => (
                    <li key={inc}>{inc}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                className="br-btn-dark"
                onClick={() => navigate(`/book?service=${encodeURIComponent(pkg.id)}&vehicle=${encodeURIComponent(selectedVehicle)}`)}
              >
                Select {pkg.name}
              </button>
            </article>
          ))}
          {!catalog && (
            <div style={{ color: '#666', fontSize: '0.9rem' }}>Loading live packages...</div>
          )}
        </div>
      </section>

      {/* Horizontal Swipe Gallery */}
      <section className="br-gallery-section" id="gallery">
        <div className="br-gallery-head">
          <div>
            <p className="br-section-label">PORTFOLIO · OUR WORK</p>
            <h2 className="br-section-title" style={{ marginBottom: 0 }}>
              RECENT FINISHES
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="br-icon-btn" style={{ border: '1px solid #ddd' }} aria-label="Previous slide" onClick={() => scrollGallery(-1)}>
              <ChevronLeft size={20} />
            </button>
            <button type="button" className="br-icon-btn" style={{ border: '1px solid #ddd' }} aria-label="Next slide" onClick={() => scrollGallery(1)}>
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <div ref={galleryRowRef} className="br-gallery-row" role="region" aria-label="Our work gallery" tabIndex={0}>
          {MEDIA.gallery.map((item) => (
            <figure key={item.title} className="br-gallery-card" style={{ margin: 0 }}>
              <img src={item.src} alt={item.alt} loading="lazy" />
              <figcaption style={{ marginTop: 10, fontSize: '0.84rem' }}>
                <strong>{item.tag}</strong> · {item.title}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Expandable FAQs */}
      <section className="br-faq" id="faq">
        <p className="br-section-label">GOOD TO KNOW</p>
        <h2 className="br-section-title" style={{ marginBottom: 24 }}>
          COMMON QUESTIONS
        </h2>
        {FAQS.map((item, idx) => {
          const isOpen = openFaq === idx;
          return (
            <div key={item.q} className="br-faq-item">
              <button
                type="button"
                className="br-faq-btn"
                aria-expanded={isOpen}
                onClick={() => setOpenFaq(isOpen ? null : idx)}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={18}
                  style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 180ms ease', flexShrink: 0 }}
                />
              </button>
              {isOpen && (
                <p style={{ margin: '0 0 18px', color: '#444', lineHeight: 1.65, fontSize: '0.92rem' }}>
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {/* Floating Parallax Gallery */}
      <section className="br-floating">
        <div className="br-float-stage">
          <img
            src={MEDIA.floating.main.src}
            alt={MEDIA.floating.main.alt}
            className="br-float-img br-float-main"
            loading="lazy"
          />
          {(
            [
              ['is-left-top', MEDIA.floating.leftTop, 9],
              ['is-right-top', MEDIA.floating.rightTop, 4],
              ['is-left-bottom', MEDIA.floating.leftBottom, 15],
              ['is-right-bottom', MEDIA.floating.rightBottom, 9],
            ] as const
          ).map(([position, image, drift]) => (
            <img
              key={position}
              src={image.src}
              alt={image.alt}
              className={`br-float-img br-float-side ${position}`}
              data-drift={drift}
              loading="lazy"
            />
          ))}
        </div>
        <div className="br-float-copy">
          <p className="br-section-label">READY WHEN YOU ARE</p>
          <h2 className="br-section-title" style={{ marginBottom: 14 }}>
            BOOK AT YOUR DOORSTEP
          </h2>
          <p style={{ color: '#444', margin: '0 0 24px', lineHeight: 1.6 }}>
            Choose a live Mehsana slot and pay only after the wash checklist is complete.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <button type="button" className="br-btn-dark" style={{ minWidth: 240 }} onClick={() => navigate('/book')}>
              Book a Wash
            </button>
            <a href={telHref} className="br-call-btn-light" style={{ minWidth: 240 }}>
              <Phone size={15} /> Call Booking · {businessPhone}
            </a>
          </div>
        </div>
      </section>

      {/* Editorial White Footer */}
      <footer ref={footerRef} className="br-footer">
        <div className="br-footer-grid">
          <div>
            <BrightWordmark color="dark" size="2rem" />
            <p style={{ color: '#555', fontSize: '0.86rem', lineHeight: 1.6, maxWidth: 280, marginTop: 14 }}>
              BRIGHT Door Step Car Wash · Mehsana, Gujarat. Professional doorstep foam wash and interior care.
            </p>
          </div>
          <nav className="br-footer-nav" aria-label="Footer navigation">
            <Link to="/book">Book a Wash</Link>
            <a href="#services">Packages</a>
            <a href="#gallery">Our Work</a>
            <Link to="/track">{customer ? 'My Bookings' : 'Track Booking'}</Link>
          </nav>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
            <a href={telHref} style={{ fontWeight: 700 }}>
              Call Booking: {businessPhone}
            </a>
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
              WhatsApp Support
            </a>
            <a href={BUSINESS_FALLBACK.instagramHref} target="_blank" rel="noopener noreferrer">
              Instagram {BUSINESS_FALLBACK.instagram}
            </a>
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #e5e5e5', display: 'flex', gap: 16, fontSize: '0.78rem', color: '#666' }}>
              <a href="/admin/">Admin</a>
              <a href="/worker/">Worker</a>
            </div>
          </div>
        </div>
        <div style={{ maxWidth: 1280, margin: '36px auto 0', paddingTop: 18, borderTop: '1px solid #eee', fontSize: '0.75rem', color: '#666' }}>
          {MEDIA.attribution}
        </div>
      </footer>

      {/* Smart Mobile Sticky CTA */}
      <div className={`br-mobile-sticky ${stickyVisible && !menuOpen ? '' : 'is-hidden'}`}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className="br-btn-dark"
            style={{ width: '100%', minHeight: 50, boxShadow: '0 8px 24px rgba(0,0,0,0.22)' }}
            onClick={() => navigate('/book')}
          >
            Book a Wash
          </button>
          <a
            href={telHref}
            className="br-call-btn-light"
            style={{ width: '100%', minHeight: 50, boxShadow: '0 8px 24px rgba(0,0,0,0.16)', fontSize: '0.76rem', padding: '0 10px' }}
          >
            <Phone size={15} /> Call Booking
          </a>
        </div>
      </div>
    </div>
  );
};
