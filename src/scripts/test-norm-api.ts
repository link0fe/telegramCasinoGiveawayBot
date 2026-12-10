import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { inspectNormReport } from "../modules/casino-api/norm-report.client.js";

export { inspectNormReport };

async function main() {
    const [start, end, affiliateId] = process.argv.slice(2);
    if (!start || !end || !affiliateId || process.argv.length !== 5) {
        throw new Error("Usage: tsx src/scripts/test-norm-api.ts START END AFFILIATE_ID");
    }
    const result = await inspectNormReport(
        start, end, affiliateId, process.env.NORM_API_TOKEN ?? "", process.env.NORM_API_URL,
    );
    console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    main().catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : "Norm API inspection failed.");
        process.exitCode = 1;
    });
}
