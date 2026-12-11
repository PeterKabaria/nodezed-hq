import { config } from "@/lib/config";
import { isJobName, JOBS } from "@/lib/jobs";
import { getStore } from "@/lib/store";

export const maxDuration = 300;

/**
 * Scheduled jobs. Vercel Schedules call these paths (see vercel.json) with
 * "Authorization: Bearer CRON_SECRET". You can also call them by hand with the same header.
 */
async function handle(request: Request, { params }: { params: Promise<{ job: string }> }) {
  if (!config.cronSecret || request.headers.get("authorization") !== `Bearer ${config.cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { job } = await params;
  if (!isJobName(job)) return new Response("Unknown job", { status: 404 });
  try {
    const result = await JOBS[job](getStore());
    return Response.json({ ok: true, job, result });
  } catch (e) {
    console.error(`Job ${job} failed`, e);
    return Response.json({ ok: false, job, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
