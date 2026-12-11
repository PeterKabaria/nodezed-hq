/** All settings come from environment variables. See .env.example. Server-only. */
const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const config = {
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,

  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY,

  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  resendApiKey: process.env.RESEND_API_KEY,
  emailFrom: process.env.BRIEFING_EMAIL_FROM,
  emailTo: process.env.BRIEFING_EMAIL_TO,

  cronSecret: process.env.CRON_SECRET,
  dashboardPassword: process.env.DASHBOARD_PASSWORD,

  claudeModel: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
  /** Hard cap on AI spend per calendar month, in USD. Agents are skipped once it is reached. */
  aiMonthlyCapUsd: num(process.env.AI_MONTHLY_CAP_USD, 50),

  /** Value of one minute of Peter's time, used by the daily question. [Guess] $15/hour. */
  peterMinuteValueUsd: num(process.env.PETER_MINUTE_VALUE_USD, 0.25),
  kesPerUsd: num(process.env.KES_PER_USD, 129),
  orgStartDate: process.env.ORG_START_DATE ?? "2026-12-01",
  monthlyRunningCostUsd: num(process.env.MONTHLY_RUNNING_COST_USD, 80),
  reserveMonths: num(process.env.RESERVE_MONTHS, 3),
  timezone: process.env.ORG_TIMEZONE ?? "Africa/Nairobi",

  /** Comma-separated list of URLs the uptime monitor checks. */
  uptimeUrls: (process.env.UPTIME_URLS ?? "https://nodezed.com").split(",").map((s) => s.trim()).filter(Boolean),
  /** Map Paystack plan codes to businesses: "PLN_abc=load-schedule,PLN_def=web-tools". */
  paystackPlanMap: Object.fromEntries(
    (process.env.PAYSTACK_PLAN_MAP ?? "").split(",").map((p) => p.split("=").map((s) => s.trim())).filter((p) => p.length === 2),
  ) as Record<string, string>,
};
