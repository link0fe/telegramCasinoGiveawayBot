type ReportRow = {
    cid: string | number;
    transaction_date?: string;
    deposits?: unknown;
    affiliate_id: string | number;
    brand: string;
    registration: number;
    ftd_count: number;
    deposit_count: number;
};

type ReportPage = {
    data: ReportRow[];
    page: number;
    per_page: number;
    total_entries: number;
    total_pages: number;
};

const defaultUrl = "https://api.normaffiliates.com/data/affiliate_statistics/reports";
const brand = "VOLKCASINO";
const pageSize = 100;
const maxPages = 1_000;

export class NormRateLimitError extends Error {
    constructor(readonly retryAfterMs: number) {
        super("Norm API returned HTTP 429.");
    }
}

function retryDelay(value: string | null) {
    if (!value) {
        return 0;
    }
    const seconds = Number(value);
    const delay = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(value) - Date.now();
    return Number.isFinite(delay) ? Math.min(2_147_483_647, Math.max(0, delay)) : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isCount(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isId(value: unknown): value is string | number {
    return (typeof value === "string" && value.trim().length > 0) || isCount(value);
}

function isRow(value: unknown): value is ReportRow {
    return isRecord(value) && isId(value.cid) && isId(value.affiliate_id)
        && (value.transaction_date === undefined || typeof value.transaction_date === "string")
        && typeof value.brand === "string" && isCount(value.registration)
        && isCount(value.ftd_count) && isCount(value.deposit_count);
}

function parsePage(value: unknown, page: number): ReportPage {
    if (!isRecord(value) || value.page !== page || !isCount(value.per_page)
        || value.per_page < 1 || !isCount(value.total_entries)
        || !isCount(value.total_pages) || value.total_pages > maxPages
        || !Array.isArray(value.data) || !value.data.every(isRow)) {
        throw new Error("Invalid report response or pagination limit exceeded.");
    }

    const expectedPages = Math.ceil(value.total_entries / value.per_page);
    const expectedRows = Math.max(0, Math.min(
        value.per_page, value.total_entries - (page - 1) * value.per_page,
    ));
    const emptyPage = expectedPages === 0 && value.total_pages === 1;
    if ((!emptyPage && value.total_pages !== expectedPages) || value.data.length !== expectedRows) {
        throw new Error("Incomplete report page.");
    }

    return {
        data: value.data,
        page,
        per_page: value.per_page,
        total_entries: value.total_entries,
        total_pages: value.total_pages,
    };
}

async function fetchPage(url: URL, page: number, request: typeof fetch): Promise<ReportPage> {
    url.searchParams.set("page", String(page));

    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await request(url, {
            signal: AbortSignal.timeout(15_000),
            redirect: "error",
        }).catch(() => undefined);

        if (response?.ok) {
            const payload: unknown = await response.json().catch(() => undefined);
            return parsePage(payload, page);
        }

        const status = response?.status;
        await response?.body?.cancel().catch(() => undefined);

        if (status === 429) {
            throw new NormRateLimitError(retryDelay(response?.headers.get("retry-after") ?? null));
        }

        if (status !== undefined && status < 500) {
            throw new Error(`Norm API returned HTTP ${status}.`);
        }

        if (attempt < 2) {
            const retryAfter = response?.headers.get("retry-after");
            const seconds = retryAfter === null || retryAfter === undefined
                ? 0
                : Number(retryAfter);
            if (retryAfter && (!Number.isFinite(seconds) || seconds > 30)) {
                throw new Error("Norm API requested a longer retry delay.");
            }
            const delay = Math.max(1_000 * 2 ** attempt, seconds * 1_000);
            await new Promise<void>((done) => setTimeout(done, delay));
        }
    }

    throw new Error("Norm API request failed after three attempts.");
}

function parseDate(value: string): number {
    const timestamp = Date.parse(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(timestamp)
        || new Date(timestamp).toISOString().slice(0, 10) !== value) {
        throw new Error("Expected dates in YYYY-MM-DD format.");
    }
    return timestamp;
}

export async function inspectNormReport(
    start: string,
    end: string,
    affiliateId: string,
    token: string,
    endpoint = defaultUrl,
    request = fetch,
    options: { pageSize?: number; collect?: (row: ReportRow) => void } = {},
) {
    const days = (parseDate(end) - parseDate(start)) / 86_400_000;
    if (days < 0 || days >= 31 || !/^\d+$/.test(affiliateId) || !token.trim()) {
        throw new Error("Provide an affiliate ID, token, and a date range of up to 31 days.");
    }

    const url = URL.parse(endpoint);
    if (!url || url.origin !== "https://api.normaffiliates.com"
        || url.pathname !== "/data/affiliate_statistics/reports"
        || url.username || url.password || url.search || url.hash) {
        throw new Error("Invalid Norm API endpoint.");
    }
    url.search = new URLSearchParams({
        token, start, end, brand, per_page: String(options.pageSize ?? pageSize),
    }).toString();

    const playerIds = new Set<string>();
    const ftdPlayerIds = new Set<string>();
    const summary = {
        pages: 0,
        rows: 0,
        scopedRows: 0,
        outOfScopeRows: 0,
        registrations: 0,
        positiveFtdRows: 0,
        repeatedFtdRows: 0,
        singleFtdWithMultipleDeposits: 0,
    };
    const first = await fetchPage(url, 1, request);
    for (let page = 1; page <= Math.max(1, first.total_pages); page++) {
        const current = page === 1 ? first : await fetchPage(url, page, request);
        if (current.total_pages !== first.total_pages
            || current.total_entries !== first.total_entries
            || current.per_page !== first.per_page) {
            throw new Error("Report pagination changed during download.");
        }
        summary.pages++;
        summary.rows += current.data.length;

        for (const row of current.data) {
            if (row.brand !== brand || String(row.affiliate_id) !== affiliateId) {
                summary.outOfScopeRows++;
                continue;
            }

            options.collect?.(row);
            const cid = String(row.cid);
            summary.scopedRows++;
            playerIds.add(cid);
            summary.registrations += row.registration;
            if (row.ftd_count > 0) {
                summary.positiveFtdRows++;
                if (ftdPlayerIds.has(cid)) {
                    summary.repeatedFtdRows++;
                }
                ftdPlayerIds.add(cid);
            }
            if (row.ftd_count === 1 && row.deposit_count > 1) {
                summary.singleFtdWithMultipleDeposits++;
            }
        }
    }

    return { ...summary, uniquePlayers: playerIds.size, uniqueFtdPlayers: ftdPlayerIds.size };
}
