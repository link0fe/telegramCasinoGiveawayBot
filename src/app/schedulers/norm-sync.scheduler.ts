import { getNormSyncStart, rigaDate, syncNormReport } from "../../modules/casino-api/norm-sync.service.js";

import { NormRateLimitError } from "../../modules/casino-api/norm-report.client.js";

const defaultInterval = 120_000;
const maxBackoff = 30 * 60_000;

export function startNormSyncScheduler() {
    const token = process.env.NORM_API_TOKEN?.trim();
    if (!token) {
        return;
    }

    const seconds = Number(process.env.NORM_SYNC_INTERVAL_SECONDS ?? "120");
    const interval = Number.isSafeInteger(seconds) && seconds >= 120 && seconds <= 86_400
        ? seconds * 1_000 : defaultInterval;
    let failures = 0;

    async function run(apiToken: string) {
        let delay = interval;
        try {
            const end = rigaDate();
            const result = await syncNormReport(getNormSyncStart(end), end, apiToken);
            failures = 0;
            console.info("[NormSync] Cache updated.", result);
        } catch (error) {
            failures++;
            delay = Math.max(interval, Math.min(maxBackoff, interval * 2 ** Math.min(failures, 8)));
            if (error instanceof NormRateLimitError) {
                delay = Math.max(delay, error.retryAfterMs);
            }
            console.error("[NormSync] Update failed. Retrying in seconds:", delay / 1_000,
                error instanceof Error ? error.message : "Unknown error");
        } finally {
            setTimeout(() => { void run(apiToken); }, delay).unref();
        }
    }

    void run(token);
}
