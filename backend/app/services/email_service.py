import logging
import smtplib
from email.message import EmailMessage
from typing import Tuple
import httpx

from app.config import settings

logger = logging.getLogger(__name__)


def send_password_reset_email(to_email: str, user_name: str, otp_code: str) -> Tuple[bool, str]:
    """
    Dispatches a 6-digit password reset OTP email using Brevo HTTPS API,
    Resend HTTPS API, or SMTP TLS/SSL.
    Returns (success, channel_or_reason).
    """
    subject = "Student OS — Password Reset Code"
    text_body = (
        f"Hi {user_name},\n\n"
        f"Your Student OS password reset code is: {otp_code}\n\n"
        f"This code expires in 15 minutes. If you did not request this, you can safely ignore this email.\n\n"
        f"— Student OS"
    )

    brevo_key = settings.BREVO_API_KEY.strip()
    brevo_from = settings.BREVO_FROM_EMAIL.strip()
    if brevo_key and brevo_from:
        try:
            resp = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={
                    "api-key": brevo_key,
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                json={
                    "sender": {
                        "name": settings.BREVO_FROM_NAME.strip() or "Student OS",
                        "email": brevo_from,
                    },
                    "to": [{"email": to_email, "name": user_name}],
                    "subject": subject,
                    "textContent": text_body,
                },
                timeout=10.0,
            )
            if 200 <= resp.status_code < 300:
                return True, "brevo"
            logger.warning("Brevo email failed (%s): %s", resp.status_code, resp.text)
            return False, "send_failed"
        except Exception as exc:
            logger.warning("Brevo email exception: %s", exc)
            return False, "send_failed"

    resend_key = settings.RESEND_API_KEY.strip()
    if resend_key:
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.RESEND_FROM_EMAIL.strip() or "Student OS <onboarding@resend.dev>",
                    "to": [to_email],
                    "subject": subject,
                    "text": text_body,
                },
                timeout=10.0,
            )
            if 200 <= resp.status_code < 300:
                return True, "resend"
            logger.warning("Resend email failed (%s): %s", resp.status_code, resp.text)
            return False, "send_failed"
        except Exception as exc:
            logger.warning("Resend email exception: %s", exc)
            return False, "send_failed"

    smtp_host = settings.SMTP_HOST.strip()
    smtp_user = settings.SMTP_USER.strip()
    smtp_pass = settings.SMTP_PASSWORD.strip()
    if smtp_host and smtp_user and smtp_pass:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.SMTP_FROM_EMAIL.strip() or smtp_user
            msg["To"] = to_email
            msg.set_content(text_body)

            if settings.SMTP_PORT == 465:
                with smtplib.SMTP_SSL(smtp_host, settings.SMTP_PORT, timeout=10) as server:
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, settings.SMTP_PORT, timeout=10) as server:
                    server.starttls()
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
            return True, "smtp"
        except Exception as exc:
            logger.warning("SMTP email exception: %s", exc)
            return False, "send_failed"

    return False, "not_configured"
