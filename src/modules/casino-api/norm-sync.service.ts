import { normAffiliateId, normBrand, normCacheFile } from "./norm-scope.js";
import { inspectNormReport } from "./norm-report.client.js";
import { readNormSyncState, saveNormObservations, type NormObservation } from "./norm-report.repository.js";

export const historicalStart = "2026-11-11";
const dayMs = 86_400_000;

export function rigaDate() {
    const parts = new Intl.DateTimeFormat("en", {
        timeZone: "Europe/Riga",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).formatToParts(new Date());
    const datePart = (type: string) => parts.find((part) => part.type === type)?.value;
    return `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
}

export function getNormSyncStart(end: string, file = normCacheFile) {
    const syncedThrough = readNormSyncState(file, normAffiliateId, normBrand)?.synced_through;
    if (!syncedThrough) {
        return historicalStart;
    }

    const overlapStart = parseIsoDate(syncedThrough) - 2 * dayMs;
    return toIsoDate(Math.max(parseIsoDate(historicalStart), Math.min(overlapStart, parseIsoDate(end))));
}

export async function syncNormReport(
    start: string,
    end: string,
    token: string,
    file = normCacheFile,
    request = fetch,
) {
    if (!file.toLowerCase().endsWith(".norm.db")) {
        throw new Error("Norm cache path must end with .norm.db.");
    }
    const observations: NormObservation[] = [];
    let cursor = parseIsoDate(start);
    const last = parseIsoDate(end);
    if (cursor > last) {
        throw new Error("Start date must be on or before end date.");
    }

    while (cursor <= last) {
        const windowEnd = Math.min(cursor + 30 * dayMs, last);
        await inspectNormReport(
            toIsoDate(cursor), toIsoDate(windowEnd), normAffiliateId,
            token, process.env.NORM_API_URL, request,
            {
                pageSize: 13_930,
                collect(row) {
                    const date = row.transaction_date;
                    if (!date) {
                        throw new Error("Missing observation date in Norm report.");
                    }
                    const observed = parseIsoDate(date);
                    if (observed < cursor || observed > windowEnd) {
                        throw new Error("Observation date is outside the requested period.");
                    }
                    observations.push({
                        cid: String(row.cid),
                        date,
                        firstDepositObserved: row.ftd_count === 1,
                        reportDepositsUsd: normalizeDeposits(row.deposits),
                    });
                },
            },
        );
        cursor = windowEnd + dayMs;
    }

    return saveNormObservations(file, normAffiliateId, normBrand, observations, { start, end, origin: historicalStart });
}

function normalizeDeposits(value: unknown): string | null {
    if (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value)) {
        return null;
    }
    const [whole = "0", fraction = ""] = value.split(".");
    const normalizedWhole = whole.replace(/^0+(?=\d)/, "");
    const normalizedFraction = fraction.replace(/0+$/, "");
    return normalizedFraction ? `${normalizedWhole}.${normalizedFraction}` : normalizedWhole;
}

function parseIsoDate(value: string) {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp) || toIsoDate(timestamp) !== value) {
        throw new Error("Expected dates in YYYY-MM-DD format.");
    }
    return timestamp;
}

function toIsoDate(timestamp: number) {
    return new Date(timestamp).toISOString().slice(0, 10);
}
