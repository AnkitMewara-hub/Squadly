"""Gmail SMTP email service with safe local-dev console fallback."""

from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import html
import logging
import smtplib

from app.config import get_settings

logger = logging.getLogger(__name__)

_PLACEHOLDER_USERS = {"", "your_gmail@gmail.com"}
_PLACEHOLDER_PASSWORDS = {"", "your_16_char_gmail_app_password"}


def build_verification_url(verification_token: str) -> str:
    """Build the frontend verification link from FRONTEND_URL."""
    settings = get_settings()
    base_url = settings.frontend_url.rstrip("/")
    return f"{base_url}/verify-email?token={verification_token}"


def send_verification_email(to_email: str, name: str, verification_token: str) -> tuple[bool, str]:
    """Send a first-time Gmail verification email.

    Returns ``(email_sent, mode)`` where ``mode`` is one of:
    - ``"smtp"``: sent cleanly via configured SMTP server.
    - ``"console_fallback"``: SMTP creds missing; link printed to terminal console.
    - ``"smtp_error"``: SMTP connection failed; link printed in dev console.
    """
    settings = get_settings()
    verify_url = build_verification_url(verification_token)

    smtp_user = (settings.smtp_user or "").strip()
    smtp_password = (settings.smtp_password or "").strip()

    if smtp_user.lower() in _PLACEHOLDER_USERS or smtp_password in _PLACEHOLDER_PASSWORDS:
        print("\n" + "=" * 72)
        print("[QuadCode Dev Email Fallback] SMTP credentials not configured.")
        print(f"To:      {to_email}")
        print(f"Subject: Verify your QuadCode Gmail account")
        print(f"Link:    {verify_url}")
        print("=" * 72 + "\n", flush=True)
        return False, "console_fallback"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Verify your QuadCode account"
    msg["From"] = f"{settings.app_name} <{smtp_user}>"
    msg["To"] = to_email

    plain_text = (
        f"Hi {name},\n\n"
        "Welcome to QuadCode! Please verify your Gmail address to activate your account "
        "before signing in:\n\n"
        f"{verify_url}\n\n"
        "This link expires in 24 hours. If you did not create this account, you can ignore this email.\n\n"
        "— QuadCode Team"
    )

    safe_name = html.escape(name)
    safe_url = html.escape(verify_url, quote=True)

    html_body = f"""\
<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F4F6FB;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0F172A;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background:#0F172A;padding:24px 28px;">
          <div style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">
            Quad<span style="color:#06B6D4;">Code</span>
          </div>
          <div style="font-size:12px;color:#94A3B8;margin-top:4px;">Think solo. Challenge together.</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0F172A;">Verify your Gmail address</h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
            Hi <strong>{safe_name}</strong>, click the button below to confirm your Gmail account and unlock sign-in (including Continue with Gmail).
          </p>
          <p style="margin:24px 0;">
            <a href="{safe_url}"
               style="display:inline-block;padding:12px 24px;border-radius:10px;background:#4F46E5;color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
              Verify Gmail &amp; Activate Account
            </a>
          </p>
          <p style="margin:16px 0 6px;font-size:12px;color:#64748B;">
            Or copy and paste this link into your browser:
          </p>
          <p style="margin:0 0 20px;font-size:12px;word-break:break-all;color:#0284C7;">
            <a href="{safe_url}" style="color:#0284C7;">{safe_url}</a>
          </p>
          <p style="margin:0;font-size:12px;color:#94A3B8;">
            This verification link expires in 24 hours. If you didn&apos;t sign up for QuadCode, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>
"""

    msg.attach(MIMEText(plain_text, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.sendmail(smtp_user, [to_email], msg.as_string())
        logger.info("Verification email sent via SMTP to %s", to_email)
        return True, "smtp"
    except Exception as exc:
        logger.exception("Failed to send verification email via SMTP to %s: %s", to_email, exc)
        if settings.environment == "development":
            print("\n" + "=" * 72)
            print(f"[QuadCode Dev Email Fallback] SMTP send failed ({exc}).")
            print(f"To:   {to_email}")
            print(f"Link: {verify_url}")
            print("=" * 72 + "\n", flush=True)
        return False, "smtp_error"
