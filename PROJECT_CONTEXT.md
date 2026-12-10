# TelegramBot — project handoff

This document summarizes the prior ChatGPT development conversation. It is not a fresh audit of the repository. Verify all paths, implementation details and current behavior against the checked-out code before making changes.

## Purpose and stack
Telegram bot automating partner giveaways, eligibility checks and prize voucher distribution. Node.js, TypeScript, grammY, Drizzle ORM, better-sqlite3/SQLite. Development on Windows with VS Code and PowerShell.

## Existing functionality (reported in development history)
- ADMIN: manage users/partners, giveaways, voucher inventory and casino CSV imports.
- PARTNER: create giveaways, configure conditions, view own giveaways, participants and winners.
- PLAYER: join giveaways, provide casino account details and receive winner notifications.
- Eligibility: partner affiliation, optional minimum historical first deposit, optional channel subscription (verify implementation). First-deposit threshold intended in USD; prize vouchers in RUB.
- Giveaways use one prize denomination and a configured winner count. The older giveawayPrizes table was reportedly removed.
- Winner service uses a crypto-based shuffle, selects eligible participants and allocates unused matching vouchers. Winner creation, voucher consumption and finalization were designed to be transactional. Verify current implementation and concurrency safeguards.
- Real giveaway runs reported successful: 50,000 RUB / 10 winners / 70 participants; 10,000 RUB / 10 winners / 20 participants.

## Repository map (historical; verify)
- `src/index.ts`: application entry point.
- `src/database/schema.ts`, `src/database/db.ts`: schema and SQLite connection; database historically `./data/database.db`, foreign keys enabled.
- `src/modules/giveaways/giveaway.repository.ts`, `giveaway.service.ts`, `giveaway.types.ts`, `giveaway-finalizer.service.ts`.
- `src/modules/winners/winner.service.ts`, `winner.repository.ts`.
- `src/modules/eligibility/eligibility.service.ts`.
- `src/telegram/commands/admin-giveaways.command.ts`, `partner-giveaways.command.ts`.
- Giveaway creation wizard exposes `registerGiveawayWizard`; locate its actual path in source.
- `src/scripts/set-user-role.ts`: role switching for development/testing.
- Historical npm scripts: build = tsc; dev = tsx watch src/index.ts; db:generate = drizzle-kit generate; db:migrate = drizzle-kit migrate. Verify package.json.

## Data model (historical)
Tables: users, partners, giveaways, participants, winners, vouchers, casino_players, casino_imports, player_accounts. Partners have affiliateId. Giveaways include prizeAmount, currency, winnersCount, requireAffiliate, requireFirstDeposit, minFirstDepositAmount, requireChannelSubscription, channelUsername. Voucher codes and winners.voucherCode are unique; voucher usage fields include isUsed, winnerId, usedAt. Verify schema and migrations before relying on these names.

## Previous issues and decisions
- Telegram MESSAGE_TOO_LONG (400) when rendering large participant lists. Pagination code was supplied for admin and partner views: 10 participants/page, optional zero-based callback page, clamped bounds, navigation and no-op page indicator. Verify it was applied. Winner lists may still need pagination.
- getUpdates 401 occurred around a bot token change; stale process was suspected. Never log tokens or run duplicate production polling processes.
- Large CSV files can exceed Telegram Bot API getFile limits; improvement remains open.
- Resetting vouchers alone caused UNIQUE constraint failures on winners.voucherCode. Test-only reset logic was discussed; never reset real results or reuse issued vouchers.
- FTD threshold was temporarily discussed in RUB and then switched back to USD. Verify eligibility logic, wizard prompts, error text and detail displays. Existing stored RUB thresholds may require explicit correction; do not silently migrate them.
- Creation confirmation should describe an existing first-deposit requirement, not instruct the user to make another deposit. Suggested Russian wording: `Условие участия: первый депозит должен составлять не менее $<amount>.`
- Removing organizer text from winner notifications was requested; implementation not confirmed.

## Norm Affiliates API — current investigation
Endpoint: GET https://api.normaffiliates.com/data/affiliate_statistics/reports
Query parameters observed: token, start, end, per_page, page. Token is partner-scoped according to maintainer. Store secrets outside source control; suggested initial environment names NORM_API_URL and NORM_API_TOKEN, not confirmed existing configuration. Do not log full request URLs because token is in the query string.

Observed response shape (sanitized):
```json
{
  "data": [{
    "transaction_date": "2026-12-01",
    "affiliate_id": 85092,
    "serial_id": 12345678,
    "creative_id": 10266,
    "cid": "EXAMPLE_PLAYER_ID",
    "registration": 0,
    "deposits": "30.20005455",
    "deposit_count": 1,
    "ftd_count": 0,
    "tracker_name": "Example tracker",
    "brand": "VOLKCASINO",
    "currency": "RUB"
  }],
  "page": 1,
  "per_page": 10,
  "total_entries": 484,
  "total_pages": 49
}
```
Other fields include an_id, an_id1–an_id5, ggr, ngr, withdrawals, profit, cpa_profit, revenue_share_profit, cpa_count, turnover, casino_turnover and sport_turnover. Monetary values are decimal strings, sometimes negative for revenue metrics. Reports include NORMCASINO and VOLKCASINO in supplied examples. November report returned 17,715 entries, 100/page, 178 pages; the inspected first page had no positive ftd_count. This does not establish that the whole report lacks FTDs. A request with per_page=1000 and a CID-filter experiment were discussed, but their exact results are not established in this handoff.

### Unverified semantics / questions for provider
- Is cid the stable casino player ID? Is it unique across brands?
- Is serial_id a tracker/referral-link identifier? Examples show repeated serial IDs across different players with corresponding tracker names; this is a hypothesis, not a confirmed contract. What does creative_id mean?
- The maintainer confirmed that report amounts are in USD. The currency field describes the currency shown to the player on the casino site.
- What exactly does ftd_count count? Is there an endpoint for exact first-deposit amount and date?
- Can we retrieve all registered players including inactive players? Is there a player-specific endpoint or CID/serial_id filter? Unknown query parameters may be silently ignored.
- What historical coverage, date inclusivity, timezone, update lag, corrections, ordering, page-size limits, rate limits and token expiry apply? Request official documentation or Postman collection.

### Proposed integration, not yet implemented
1. Inspect actual repository and confirm existing CSV/eligibility behavior. Keep production unchanged.
2. Add a read-only `src/scripts/test-norm-api.ts` (proposed path). Fetch all pages for a bounded date range using Node fetch; validate response shape, enforce timeouts and bounded retries, redact secrets, and report aggregate counts, unique players, registrations and positive FTD counts. Use sanitized fixtures for automated tests. No production DB writes.
3. Confirm API semantics with provider before mapping eligibility fields. Aggregate daily deposits cannot prove exact first-deposit amount; earliest observed deposit is not necessarily lifetime FTD. Missing activity does not prove a player is not affiliated.
4. If approved, introduce separate API client/types, synchronization service and repository under a suitable module such as `src/modules/casino-api/`. Keep CSV as historical source/fallback. Store daily reports separately with verified row identity and partner/brand scope; avoid duplicate aggregation on re-sync. Preserve decimal precision and distinguish unknown values from zero.
5. Design atomic, idempotent sync with bounded pagination, retry/backoff, freshness tracking, safe handling of incomplete results and historical corrections. Determine schedule after provider limits are known. Support partner-specific credentials securely; never expose tokens through Telegram or logs.
6. Adapt eligibility only after confirmed mappings and approved business rules. Keep winner/voucher flow unchanged. Test against a separate database before production migration.

## First Codex task
Read AGENTS.md and this file, inspect the repository without editing, and report actual architecture, discrepancies, current eligibility/CSV behavior and a plan for the read-only API investigation. Do not access production secrets or mutate the database. Wait for maintainer approval before implementation.

## Norm Affiliates diagnostic implementation
- `src/scripts/test-norm-api.ts` fetches report pages for up to 31 inclusive days, validates pagination, and summarizes rows for the supplied affiliate ID and VOLKCASINO. The output counts out-of-scope rows, repeated FTD rows per player, and rows with exactly one FTD and multiple deposits. No database or bot imports are used.
- Run with `NORM_API_TOKEN` set in the process environment: `npx.cmd tsx src/scripts/test-norm-api.ts 2026-11-11 2026-12-02 AFFILIATE_ID`. `NORM_API_URL` is optional and defaults to the report endpoint.
- TypeScript build with `--noEmit` and sanitized fixture checks passed. Live API behavior, historical coverage, FTD meaning and exact USD amount remain unverified. No schema or eligibility changes were made.

### Live report check (2026-12-10)
- Initial backfill starts on 2026-11-11 and ends on the run date. A live check for affiliate 85092 and VOLKCASINO through 2026-12-10 fetched both pages with per_page=13930. The API reported 17,632 rows, of which 10,259 matched both fields locally.
- The second page included out-of-brand rows despite the brand query parameter. Keep local affiliate and brand checks.
- Scoped rows included 1,402 with positive ftd_count. In 208 rows ftd_count was 1 and deposit_count was greater than 1. FTD rows had currency=RUB, which the maintainer confirmed is the player-facing currency. Report amounts are in USD. Whether a report row provides the exact first-deposit amount remains unverified. These counts are rows, not deduplicated historical FTD events.
- Previous requests returned HTTP 429 without Retry-After. A two-minute synchronization interval remains unverified. No SQLite changes were made.

### Norm history cache
- Run `npx.cmd tsx src/scripts/sync-norm-api.ts data/history.norm.db [START] [END]` with the token in the process environment. Defaults are 2026-11-11 through the current Riga date. The affiliate ID defaults to 85092 and can be overridden with `NORM_AFFILIATE_ID`. Scope is VOLKCASINO.
- The CLI downloads in date windows of up to 31 inclusive days, checks scope locally, and writes to the explicitly selected separate cache after all pages succeed. It indexes observed players and rows with exactly one FTD by affiliate, brand and CID. The observed date is the report row date. Amount is nullable and preserved on subsequent imports.
- TypeScript build with no emit and an isolated SQLite fixture passed. The CLI has no polling or eligibility hookup. Production SQLite was not opened.
- Live backfill for 2026-11-11 through 2026-12-10 succeeded in data/norm-history.norm.db. The cache contains 3,208 observed players and 1,402 FTD observations with unknown exact amounts. SQLite foreign key check returned zero violations.

### Norm eligibility amount
- Approved business rule for affiliate 85092 and VOLKCASINO: when a minimum applies, compare the USD deposits total on the report row with ftd_count=1 to the giveaway threshold. Store it separately from the exact first-deposit amount. If observations disagree or the amount is missing, leave the report amount unknown and show a pending verification message.
- The configured affiliate reads the separate SQLite cache for eligibility. On first successful join, create the casino identity required for the existing Telegram account link without updating existing CSV facts. Other affiliate IDs retain their existing CSV eligibility path.
- Reloaded the separate Norm cache for 2026-11-11 through 2026-12-10 and verified 1,402 stored report amounts. TypeScript validation and isolated threshold assertions passed. The two-minute scheduler remains unconnected. The production database and Telegram bot were not opened.

### Norm background synchronization
- Bot startup starts the scheduler when NORM_API_TOKEN is configured. The default interval is 120 seconds after each completed cycle, configurable with NORM_SYNC_INTERVAL_SECONDS. Failed cycles back off, and HTTP 429 honors Retry-After.
- The separate cache records last_success_at and synced_through atomically with a complete report. Without a coverage marker it starts on 2026-11-11. Subsequent runs resume with a two-day overlap before the last covered date and catch up through the current Riga date.
- Isolated SQLite checks covered first-time linking, duplicate participation, a threshold match, a lower amount, unknown amounts, no threshold, and an HTTP 429 on a later page leaving the previous cache and marker intact. A scheduler fixture checked Retry-After and return to the default interval. No production bot, SQLite database, or live scheduler was started.

### Live scheduler check (2026-12-10)
- Ran the scheduler directly without starting Telegram polling. The live cycle received 10,262 scoped player observations and 1,402 FTD observations and advanced coverage through 2026-12-10. The next cycle starts at 2026-12-08.
- The check passed the Norm token only via process environment. The workspace bot configuration had a Telegram token but no configured Norm token at the time of this check. Production rollout remains pending.

### VOLKCASINO-only data cleanup
- Backed up the local application SQLite and removed other partners, their giveaway history, non-85092 casino records and links, legacy import logs, and orphaned non-admin Telegram users. Retained affiliate 85092, its three giveaways and existing results, the administrator, and the separate Norm cache.
- Cleared all voucher stock rows. Migration 0001 stores SHA-256 fingerprints of previously issued or reserved codes and ignores matching voucher inserts. The CSV import still accepts new voucher codes. The SQLite function is registered on app startup, so a process running the code from before the migration must be restarted with the rebuilt version before importing.
- Build, an in-memory SQLite fixture for accepted and blocked voucher codes, migration registration and a live foreign-key check passed.
