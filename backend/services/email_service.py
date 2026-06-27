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

from config import get_settings

logger = logging.getLogger("pokeprice.email")
settings = get_settings()


def _send_smtp(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> None:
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
    except Exception as exc:
        logger.error("Failed to send email to %s: %s", to_email, exc)


def _send_console(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> None:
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


def send_email_background(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> None:
    """Send an email in a background thread so the API response is not blocked."""
    backend = settings.EMAIL_BACKEND
    if backend == "smtp":
        target = _send_smtp
    else:
        target = _send_console

    thread = threading.Thread(
        target=target,
        args=(to_email, subject, html_body, text_body),
        daemon=True,
    )
    thread.start()


def send_password_reset_email(to_email: str, display_name: str, reset_token: str) -> None:
    """
    Build and send a password reset email with a reset link.
    The link points to the frontend which will call the reset-password endpoint.
    Includes both the email and token so the app can look up the user.
    """
    params = urlencode({"token": reset_token, "email": to_email})
    reset_url = f"{settings.FRONTEND_URL}/reset-password?{params}"

    subject = "PokéPrice — Reset Your Password"

    text_body = (
        f"Hi {display_name},\n\n"
        "We received a request to reset your PokéPrice account password.\n\n"
        "Please open the following link in the PokéPrice app to reset your password:\n\n"
        f"{reset_url}\n\n"
        f"Your password reset token is:\n\n{reset_token}\n\n"
        "This token expires in 1 hour.\n\n"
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
    <p style="margin-bottom: 8px;">Tap the button below to reset your password in the PokéPrice app:</p>
    <div style="text-align: center; margin: 24px 0;">
        <a href="{reset_url}"
           style="background-color: #e94560; color: #fff; text-decoration: none;
                  padding: 12px 32px; border-radius: 8px; font-size: 16px;
                  font-weight: 600; display: inline-block;">
            Reset Password
        </a>
    </div>
    <p style="color: #555; margin-top: 24px;">
        Or copy and paste this token into the app:
    </p>
    <div style="background-color: #f4f4f9; padding: 16px; border-radius: 8px; font-family: monospace; font-size: 18px; text-align: center; margin: 16px 0; letter-spacing: 1px; word-break: break-all;">
        <strong>{reset_token}</strong>
    </div>
    <p style="color: #888; font-size: 13px;">
        This token expires in 1 hour. If you did not request a password reset,
        you can safely ignore this email.
    </p>
    <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
    <p style="color: #aaa; font-size: 12px;">— The PokéPrice Team</p>
</body>
</html>"""

    send_email_background(to_email, subject, html_body, text_body)
