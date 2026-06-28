"""Email service for sending password reset and notification emails.

Supports two backends:
  - 'console': prints the email content to stdout (development default).
  - 'smtp':   sends via SMTP using the configured credentials.
"""

import logging
import smtplib
import threading
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
from urllib.parse import urlencode
import resend

from config import get_settings

logger = logging.getLogger("pokeprice.email")
settings = get_settings()

if settings.RESEND_API_KEY:
    resend.api_key = settings.RESEND_API_KEY

# ── Debug: Log resolved email config at startup ────────────────────
logger.info(
    "Email config -> backend=%s | from=%s | resend_key=%s",
    settings.EMAIL_BACKEND,
    settings.SMTP_FROM_EMAIL,
    ("set (" + settings.RESEND_API_KEY[:8] + "...)") if settings.RESEND_API_KEY else "NOT SET",
)
print(
    f"[EMAIL DEBUG] backend={settings.EMAIL_BACKEND} | "
    f"from={settings.SMTP_FROM_EMAIL} | "
    f"resend_key={'SET' if settings.RESEND_API_KEY else 'NOT SET'}"
)


def _send_smtp(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> bool:
    """Send an email via SMTP. Runs synchronously (intended for background thread)."""
    message = MIMEMultipart("alternative")
    message["Subject"] = subject
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = to_email

    if text_body:
        message.attach(MIMEText(text_body, "plain", "utf-8"))
    message.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        if settings.SMTP_USE_TLS:
            server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15)
            server.starttls()
        else:
            server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15)

        if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)

        server.sendmail(settings.SMTP_FROM_EMAIL, to_email, message.as_string())
        server.quit()
        logger.info("Password reset email sent to %s", to_email)
        return True
    except Exception as exc:
        logger.error("Failed to send email to %s: %s", to_email, exc)
        return False


def _send_console(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> bool:
    """Log the email to stdout (development backend)."""
    separator = "=" * 72
    logger.info(
        "%s\n"
        "EMAIL (console backend)\n"
        "%s\n"
        "To:      %s\n"
        "Subject: %s\n"
        "%s\n"
        "%s\n"
        "%s",
        separator,
        separator,
        to_email,
        subject,
        separator,
        text_body or html_body,
        separator,
    )
    return True


def _send_resend(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> bool:
    """Send an email via Resend API."""
    try:
        params = {
            "from": settings.SMTP_FROM_EMAIL,
            "to": [to_email],
            "subject": subject,
            "html": html_body,
        }
        if text_body:
            params["text"] = text_body

        print(f"[RESEND] Attempting to send email to {to_email} from {settings.SMTP_FROM_EMAIL}...")
        res = resend.Emails.send(params)
        logger.info("Email sent via Resend to %s: %s", to_email, res)
        print(f"[RESEND] OK - Success! Response: {res}")
        return True
    except Exception as exc:
        logger.error("Failed to send email via Resend to %s: %s", to_email, exc, exc_info=True)
        print(f"[RESEND] FAILED to send to {to_email}: {exc}")
        return False



def send_email_background(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> None:
    """Send an email in a background thread so the API response is not blocked."""
    backend = settings.EMAIL_BACKEND
    if backend == "resend":
        send_fn = _send_resend
    elif backend == "smtp":
        send_fn = _send_smtp
    else:
        send_fn = _send_console

    def _safe_send():
        try:
            send_fn(to_email, subject, html_body, text_body)
        except Exception as exc:
            logger.error(
                "Unhandled error in email background thread (to=%s): %s",
                to_email, exc, exc_info=True,
            )

    thread = threading.Thread(
        target=_safe_send,
        daemon=True,
    )
    thread.start()


def send_email_sync(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> bool:
    """Send an email synchronously and return success status."""
    backend = settings.EMAIL_BACKEND
    if backend == "resend":
        send_fn = _send_resend
    elif backend == "smtp":
        send_fn = _send_smtp
    else:
        send_fn = _send_console

    try:
        return send_fn(to_email, subject, html_body, text_body)
    except Exception as exc:
        logger.error("Unhandled error in email sync thread (to=%s): %s", to_email, exc, exc_info=True)
        return False


def send_password_reset_email(to_email: str, display_name: str, reset_token: str) -> bool:
    """
    Build and send a password reset email with a 6-character reset code.
    """
    subject = "PokéPrice — Reset Your Password"

    text_body = (
        f"Hi {display_name},\n\n"
        "We received a request to reset your PokéPrice account password.\n\n"
        f"Your password reset code is:\n\n{reset_token}\n\n"
        "Please enter this code in the app to reset your password.\n"
        "This code expires in 1 hour.\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        "— The PokéPrice Team"
    )

    html_body = f"""\
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
             max-width: 560px; margin: 0 auto; padding: 24px; color: #1a1a2e;">
    <h1 style="color: #e94560;">PokéPrice</h1>
    <p>Hi <strong>{display_name}</strong>,</p>
    <p>We received a request to reset your PokéPrice account password.</p>
    <p style="margin-bottom: 8px;">Please use the following 6-character code in the PokéPrice app to reset your password:</p>
    <div style="background-color: #f4f4f9; padding: 24px; border-radius: 8px; font-family: monospace; font-size: 32px; font-weight: bold; text-align: center; margin: 24px 0; letter-spacing: 6px; color: #e94560;">
        {reset_token}
    </div>
    <p style="color: #888; font-size: 13px;">
        This code expires in 1 hour. If you did not request a password reset,
        you can safely ignore this email.
    </p>
    <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
    <p style="color: #aaa; font-size: 12px;">— The PokéPrice Team</p>
</body>
</html>"""

    return send_email_sync(to_email, subject, html_body, text_body)
