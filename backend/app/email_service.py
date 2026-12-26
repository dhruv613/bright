"""SMTP email delivery helpers for Email OTP verification and onboarding notifications."""
from __future__ import annotations

from email.message import EmailMessage
import html
import smtplib
import ssl

from app.config import get_settings


class EmailNotConfiguredError(RuntimeError):
    """Raised when SMTP credentials are not configured in the environment."""


class EmailDeliveryError(RuntimeError):
    """Raised when sending an email via SMTP fails."""


def _send_email(to_email: str, subject: str, plain_body: str, html_body: str) -> None:
    settings = get_settings()
    if not settings.smtp_configured:
        raise EmailNotConfiguredError(
            "Email OTP service is not configured yet. Please ask your admin to configure Gmail SMTP settings on the server."
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.effective_smtp_from
    msg["To"] = to_email
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    try:
        if settings.smtp_port == 465:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15, context=context) as server:
                server.login(settings.smtp_user, settings.smtp_pass)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
                server.ehlo()
                if settings.smtp_use_tls:
                    server.starttls(context=context)
                    server.ehlo()
                server.login(settings.smtp_user, settings.smtp_pass)
                server.send_message(msg)
    except (smtplib.SMTPException, OSError) as exc:
        raise EmailDeliveryError("Could not send verification email right now. Please try again in a moment.") from exc


def send_otp_email(to_email: str, recipient_name: str, otp_code: str, ttl_minutes: int) -> None:
    safe_name = (recipient_name or "Team Member").strip()
    escaped_name = html.escape(safe_name)
    escaped_code = html.escape(otp_code)

    subject = "Your BRIGHT Car Wash verification code"
    plain_body = (
        f"Hello {safe_name},\n\n"
        f"Your 6-digit verification code for BRIGHT Door Step Car Wash is: {otp_code}\n\n"
        f"This code expires in {ttl_minutes} minutes. If you did not request a password reset, "
        f"please ignore this email and never share this code with anyone.\n\n"
        f"— BRIGHT Door Step Car Wash, Mehsana"
    )
    html_body = f"""<!doctype html>
<html>
  <body style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;padding:24px;color:#111827;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px;border:1px solid #e5e7eb;">
      <div style="font-weight:800;font-size:18px;letter-spacing:0.5px;margin-bottom:8px;">
        BRIGHT Door Step Car Wash
      </div>
      <p style="font-size:14px;color:#374151;margin:0 0 16px;">Hello {escaped_name},</p>
      <p style="font-size:14px;color:#374151;margin:0 0 18px;">
        Use the 6-digit verification code below to reset your password and sign in:
      </p>
      <div style="background:#111111;color:#FFC107;font-size:30px;font-weight:800;letter-spacing:8px;text-align:center;padding:16px 20px;border-radius:10px;margin-bottom:18px;">
        {escaped_code}
      </div>
      <p style="font-size:13px;color:#4b5563;margin:0 0 8px;">
        This code is valid for <strong>{ttl_minutes} minutes</strong> and can only be used once.
      </p>
      <p style="font-size:12px;color:#6b7280;margin:0;">
        If you did not request this code, you can safely ignore this email. Never share your OTP with anyone.
      </p>
    </div>
  </body>
</html>"""
    _send_email(to_email, subject, plain_body, html_body)


def send_worker_approved_email(to_email: str, worker_name: str) -> bool:
    """Best-effort notification email when an admin approves a worker registration."""
    safe_name = (worker_name or "Team Member").strip()
    escaped_name = html.escape(safe_name)
    subject = "Your BRIGHT Worker account is approved"
    plain_body = (
        f"Hello {safe_name},\n\n"
        f"Your worker registration with BRIGHT Door Step Car Wash has been approved by the admin.\n"
        f"You can now sign in to the Worker Portal with your registered email and password.\n\n"
        f"— BRIGHT Door Step Car Wash, Mehsana"
    )
    html_body = f"""<!doctype html>
<html>
  <body style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;padding:24px;color:#111827;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px;border:1px solid #e5e7eb;">
      <div style="font-weight:800;font-size:18px;letter-spacing:0.5px;margin-bottom:8px;">
        BRIGHT Door Step Car Wash
      </div>
      <p style="font-size:14px;color:#374151;margin:0 0 14px;">Hello {escaped_name},</p>
      <p style="font-size:14px;color:#374151;margin:0 0 14px;">
        Great news — your worker account has been <strong>approved</strong> by the admin.
      </p>
      <p style="font-size:13px;color:#4b5563;margin:0;">
        You can now sign in to the Worker Portal using your registered email and password to view and accept wash jobs.
      </p>
    </div>
  </body>
</html>"""
    try:
        _send_email(to_email, subject, plain_body, html_body)
        return True
    except (EmailNotConfiguredError, EmailDeliveryError):
        return False
