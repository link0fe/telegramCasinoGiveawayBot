# Agent instructions

## Project and workflow
This is a Telegram giveaway bot using Node.js, TypeScript, grammY, Drizzle ORM and SQLite (better-sqlite3). Read `PROJECT_CONTEXT.md` before substantial changes. The checked-out source and migrations are authoritative; historical notes may be stale. Inspect package.json, schema, handlers, services and git status before editing. Explain discrepancies rather than silently assuming the notes are correct.

- Communicate with the maintainer in Russian by default; keep code identifiers and technical documentation in English.
- Make small, focused changes. Preserve existing behavior unless explicitly requested otherwise. For schema changes or major business-rule changes, propose a plan and obtain approval first.
- Separate Telegram handlers, business services, repositories and external API clients. Follow existing conventions and avoid unnecessary dependencies.
- On Windows PowerShell use `npm.cmd` and `npx.cmd` if script execution policy blocks npm/npx. Inspect actual scripts before running them. Run the TypeScript build and relevant tests after changes; report failures and untested behavior honestly.
- Do not overwrite unrelated changes, reset Git, commit, push or deploy without explicit permission. Do not start a second polling bot against a production token.
- Never expose tokens, .env contents, real voucher codes or player records in logs, examples, commits or documentation. Use sanitized fixtures. Treat external API data as untrusted.
- Never modify, reset, migrate or delete the live SQLite database without explicit approval and a backup plan. Use a separate temporary database for tests. Never reuse issued vouchers.

## Business invariants
- Enforce ADMIN/PARTNER/PLAYER permissions server-side, including callback handlers and partner ownership checks.
- Preserve giveaway eligibility rules. First-deposit thresholds are intended to be USD; prize/voucher amounts are RUB. Do not infer first-deposit amounts from aggregate deposits or silently convert existing thresholds.
- Preserve atomic winner selection, unique voucher assignment and giveaway completion. Protect against duplicate finalization and concurrent requests.
- Telegram messages must fit the 4096-character limit. Paginate large participant/winner lists and validate callback parameters.
- API synchronization must not overwrite verified historical CSV facts with missing or ambiguous values. Distinguish unknown from zero. Keep partner and brand boundaries intact. A failed or partial sync must not be interpreted as player ineligibility.

## Current priority
Investigate Norm Affiliates API in a read-only test script before integrating it into production. See PROJECT_CONTEXT.md for endpoint, observed response and unresolved questions. Do not assume CID filtering, currency semantics, tracker identity or FTD semantics are verified.

After substantial approved changes, update PROJECT_CONTEXT.md with verified implementation details, tests and remaining issues. Keep notes concise and free of secrets. In the final report list changed files, validation results, assumptions and blockers.
