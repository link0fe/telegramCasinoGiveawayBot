import { resolve } from "node:path";
import { historicalStart, rigaDate, syncNormReport } from "../modules/casino-api/norm-sync.service.js";

async function main() {
    const [file, start = historicalStart, end = rigaDate()] = process.argv.slice(2);
    if (!file || !file.toLowerCase().endsWith(".norm.db") || process.argv.length > 5) {
        throw new Error("Usage: tsx src/scripts/sync-norm-api.ts CACHE.norm.db [START] [END]");
    }
    const result = await syncNormReport(start, end, process.env.NORM_API_TOKEN ?? "", resolve(file));
    console.log(JSON.stringify(result, null, 2));
}

main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Norm synchronization failed.");
    process.exitCode = 1;
});
