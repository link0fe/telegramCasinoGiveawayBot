import "dotenv/config";
import { resolve } from "node:path";
import Database from "better-sqlite3";

export const normAffiliateId = process.env.NORM_AFFILIATE_ID ?? "85092";
export const normBrand = "VOLKCASINO";
export const normCacheFile = resolve(process.env.NORM_CACHE_PATH ?? "data/norm-history.norm.db");

export function findNormPlayer(cid: string) {
    try {
        const db = new Database(normCacheFile, { readonly: true, fileMustExist: true });
        try {
            return db.prepare(`
                SELECT amount.deposits_usd
                FROM norm_players AS player
                LEFT JOIN norm_ftd_report_amounts AS amount
                    USING (affiliate_id, brand, cid)
                WHERE player.affiliate_id = ? AND player.brand = ? AND player.cid = ?
            `).get(normAffiliateId, normBrand, cid) as { deposits_usd: string | null } | undefined;
        } finally {
            db.close();
        }
    } catch (error) {
        if (error instanceof Database.SqliteError) {
            console.error("Norm cache read failed:", error.code);
            return undefined;
        }
        throw error;
    }
}
