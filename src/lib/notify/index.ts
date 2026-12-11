import { config } from "../config";

/**
 * Notification channels: Telegram for anything urgent, email for the daily briefing.
 * If a channel is not configured the message is logged instead, so nothing fails in demo mode.
 * Messages must never contain secrets; redact() is applied as a last line of defence.
 */
export async function sendTelegram(text: string): Promise<boolean> {
  if (!config.telegramBotToken || !config.telegramChatId) {
    console.log(`[telegram:not-configured]\n${text}`);
    return false;
  }
  const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: config.telegramChatId,
      text: redact(text).slice(0, 4000),
      disable_web_page_preview: true,
    }),
  });
  if (!res.ok) console.error(`Telegram send failed: ${res.status}`);
  return res.ok;
}

export async function sendEmail(subject: string, text: string): Promise<boolean> {
  if (!config.resendApiKey || !config.emailFrom || !config.emailTo) {
    console.log(`[email:not-configured] ${subject}\n${text}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${config.resendApiKey}` },
    body: JSON.stringify({ from: config.emailFrom, to: [config.emailTo], subject, text: redact(text) }),
  });
  if (!res.ok) console.error(`Email send failed: ${res.status}`);
  return res.ok;
}

const SECRET_PATTERNS = [
  /sk_(live|test)_[A-Za-z0-9]{10,}/g, // Paystack
  /sk-ant-[A-Za-z0-9_-]{10,}/g, // Anthropic
  /re_[A-Za-z0-9]{16,}/g, // Resend
  /\d{8,10}:[A-Za-z0-9_-]{30,}/g, // Telegram bot token
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g, // JWTs, e.g. Supabase keys
];

export function redact(text: string): string {
  return SECRET_PATTERNS.reduce((t, re) => t.replace(re, "[redacted]"), text);
}
