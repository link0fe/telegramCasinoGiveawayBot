# Casino Giveaway Telegram Bot

A Telegram bot for running casino-affiliate giveaways. Partners can create giveaways, players can join, and administrators can manage casino player data and prize vouchers. When a giveaway finishes, the bot selects eligible winners and assigns available vouchers.

## Features

### Players
- Join giveaways through Telegram deep links.
- Participate in giveaways associated with a casino affiliate.
- Have eligibility checked against imported casino player data.
- Receive winner notifications and voucher codes when selected.

### Partners
- Create giveaways using an interactive Telegram wizard.
- Set the giveaway duration, number of winners, and voucher value.
- Require an existing first deposit and set its minimum amount.
- View their giveaways, participants, and winners.
- Share giveaway links with players.

### Administrators
- Manage giveaways and review participants and winners.
- Import casino player data from CSV files.
- Import and manage prize voucher codes.
- Review casino import information.

## Currency Rules

**The minimum first deposit (FTD) is measured in USD.** The bot checks the player's *existing first deposit* against the giveaway's minimum; it does not ask the player to make a new deposit during entry.

**Giveaway prizes and vouchers are denominated in RUB.** For example, a giveaway may require an existing first deposit of at least **$20** and award a **3,000 RUB** voucher.

> Important: If you previously stored FTD thresholds in RUB, review existing giveaways before switching to USD-based comparisons. Stored numeric values are not converted automatically.

## Tech Stack

- **Node.js** and **TypeScript**
- **grammY** for the Telegram Bot API
- **SQLite** with **better-sqlite3**
- **Drizzle ORM** for database access and migrations

## Requirements

- Node.js and npm
- A Telegram bot token obtained from [@BotFather](https://t.me/BotFather)
- Casino player import data and voucher codes for the relevant giveaways

## Getting Started

1. Clone the repository and install dependencies:

   ```bash
   git clone <repository-url>
   cd <repository-directory>
   npm install
   ```

2. Configure the bot token and any other required environment variables according to the configuration used by `src/index.ts`. **Do not commit tokens or other secrets to Git.**

3. Apply database migrations:

   ```bash
   npm run db:migrate
   ```

4. Start the development bot:

   ```bash
   npm run dev
   ```

5. Build the TypeScript project:

   ```bash
   npm run build
   ```

On Windows PowerShell, if script execution restrictions prevent `npm` from running, use `npm.cmd` instead (for example, `npm.cmd run dev`).

### Available npm Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the bot in development mode with `tsx watch` |
| `npm run build` | Compile TypeScript with `tsc` |
| `npm run db:generate` | Generate Drizzle migrations |
| `npm run db:migrate` | Apply Drizzle migrations |

## Giveaway Workflow

1. A partner starts the giveaway creation wizard.
2. The partner enters a title and duration.
3. The partner chooses whether an existing first deposit is required. If so, they enter the minimum amount **in USD**.
4. The partner sets the number of winners and the value of each prize voucher **in RUB**.
5. The bot creates the giveaway and provides a shareable Telegram link, such as:

   ```text
   https://t.me/<bot-username>?start=g_<giveaway-id>
   ```

6. Players join using the link. Their eligibility is evaluated against the giveaway requirements and available casino data.
7. At the end of the giveaway, the winner-selection process assigns available matching vouchers to selected winners.

### Example Giveaway

```text
Giveaway: Weekend Giveaway
Winners: 1
Prize per winner: 3,000 RUB voucher
Entry requirement: existing first deposit of at least $20
```

## Casino Data and Vouchers

The bot uses imported casino player data to check player eligibility, including affiliate association and first-deposit information. Administrators can import voucher codes with their denominations; a matching unused voucher must be available for a winner to receive that prize.

Voucher codes are intended for one-time assignment. **Do not reset or reuse vouchers that have already been issued to real winners.**

CSV columns and voucher import formats depend on the project's import handlers; check those handlers before preparing production files.

## Project Structure

```text
src/
├── database/                  # SQLite connection and Drizzle schema
├── modules/
│   ├── eligibility/           # Giveaway eligibility checks
│   ├── giveaways/             # Giveaway operations and finalization
│   ├── users/                 # User and role management
│   └── winners/               # Winner selection and voucher assignment
├── telegram/
│   ├── commands/              # Telegram commands, callbacks, and wizards
│   ├── helpers/               # Shared Telegram helpers
│   └── session/               # Session types and state
└── index.ts                   # Application entry point
```

## Operational Notes

- Telegram messages have a length limit; participant lists are paginated to avoid oversized messages.
- Keep the bot token private. If a token is exposed, rotate it using BotFather.
- Avoid running multiple polling instances with conflicting bot configurations.
- Back up the SQLite database before migrations, imports, or test-data resets.
- Test winner selection and voucher availability before running a production giveaway.

