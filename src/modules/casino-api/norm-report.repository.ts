import { existsSync } from "node:fs";
import Database from "better-sqlite3";

export type NormObservation = {
    cid: string;
    date: string;
    firstDepositObserved: boolean;
    reportDepositsUsd?: string | null;
};

export function saveNormObservations(
    file: string,
    affiliateId: string,
    brand: string,
    observations: Iterable<NormObservation>,
    coverage?: { start: string; end: string; origin: string },
) {
    const db = new Database(file);
    try {
        return db.transaction(() => {
            db.exec(`
                CREATE TABLE IF NOT EXISTS norm_sync_state (
                    affiliate_id TEXT NOT NULL,
                    brand TEXT NOT NULL,
                    synced_through TEXT NOT NULL,
                    last_success_at TEXT NOT NULL,
                    PRIMARY KEY (affiliate_id, brand)
                );
                CREATE TABLE IF NOT EXISTS norm_players (
                    affiliate_id TEXT NOT NULL,
                    brand TEXT NOT NULL,
                    cid TEXT NOT NULL,
                    last_observed_date TEXT NOT NULL,
                    PRIMARY KEY (affiliate_id, brand, cid)
                );
                CREATE TABLE IF NOT EXISTS norm_first_deposits (
                    affiliate_id TEXT NOT NULL,
                    brand TEXT NOT NULL,
                    cid TEXT NOT NULL,
                    first_observed_ftd_date TEXT NOT NULL,
                    amount_usd TEXT,
                    PRIMARY KEY (affiliate_id, brand, cid),
                    FOREIGN KEY (affiliate_id, brand, cid)
                        REFERENCES norm_players (affiliate_id, brand, cid)
                );
                CREATE TABLE IF NOT EXISTS norm_ftd_report_amounts (
                    affiliate_id TEXT NOT NULL,
                    brand TEXT NOT NULL,
                    cid TEXT NOT NULL,
                    deposits_usd TEXT,
                    PRIMARY KEY (affiliate_id, brand, cid),
                    FOREIGN KEY (affiliate_id, brand, cid)
                        REFERENCES norm_first_deposits (affiliate_id, brand, cid)
                );
            `);
            const player = db.prepare(`
                INSERT INTO norm_players VALUES (?, ?, ?, ?)
                ON CONFLICT (affiliate_id, brand, cid) DO UPDATE SET
                    last_observed_date = max(last_observed_date, excluded.last_observed_date)
            `);
            const firstDeposit = db.prepare(`
                INSERT INTO norm_first_deposits
                    (affiliate_id, brand, cid, first_observed_ftd_date)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (affiliate_id, brand, cid) DO UPDATE SET
                    first_observed_ftd_date = min(first_observed_ftd_date, excluded.first_observed_ftd_date)
            `);
            const amount = db.prepare(`
                INSERT INTO norm_ftd_report_amounts VALUES (?, ?, ?, ?)
                ON CONFLICT (affiliate_id, brand, cid) DO UPDATE SET
                    deposits_usd = CASE
                        WHEN deposits_usd = excluded.deposits_usd THEN deposits_usd
                        ELSE NULL
                    END
            `);
            let playerObservations = 0;
            let ftdObservations = 0;
            for (const { cid, date, firstDepositObserved, reportDepositsUsd } of observations) {
                player.run(affiliateId, brand, cid, date);
                playerObservations++;
                if (firstDepositObserved) {
                    firstDeposit.run(affiliateId, brand, cid, date);
                    if (reportDepositsUsd !== undefined) {
                        amount.run(affiliateId, brand, cid, reportDepositsUsd);
                    }
                    ftdObservations++;
                }
            }
            if (coverage) {
                // Extend the continuous coverage marker only when the new range touches it.
                db.prepare(`
                    INSERT INTO norm_sync_state (affiliate_id, brand, synced_through, last_success_at)
                    SELECT ?, ?, ?, ?
                    WHERE ? <= ? OR EXISTS (
                        SELECT 1 FROM norm_sync_state
                        WHERE affiliate_id = ? AND brand = ? AND date(synced_through, '+1 day') >= ?
                    )
                    ON CONFLICT (affiliate_id, brand) DO UPDATE SET
                        synced_through = max(synced_through, excluded.synced_through),
                        last_success_at = excluded.last_success_at
                `).run(affiliateId, brand, coverage.end, new Date().toISOString(),
                    coverage.start, coverage.origin, affiliateId, brand, coverage.start);
            }
            return { playerObservations, ftdObservations };
        }).immediate();
    } finally {
        db.close();
    }
}

export function readNormSyncState(file: string, affiliateId: string, brand: string) {
    if (!existsSync(file)) {
        return undefined;
    }
    const db = new Database(file, { readonly: true, fileMustExist: true });
    try {
        const table = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'norm_sync_state'").get();
        if (!table) {
            return undefined;
        }
        return db.prepare(`
            SELECT synced_through, last_success_at
            FROM norm_sync_state WHERE affiliate_id = ? AND brand = ?
        `).get(affiliateId, brand) as { synced_through: string; last_success_at: string } | undefined;
    } finally {
        db.close();
    }
}
