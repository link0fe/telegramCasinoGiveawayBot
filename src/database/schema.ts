import {
    sqliteTable,
    integer,
    text,
    real,
    uniqueIndex,
} from "drizzle-orm/sqlite-core";


// ==========================================
// USERS
// ==========================================

export const users = sqliteTable(
    "users",
    {
        id: integer("id")
            .primaryKey({ autoIncrement: true }),

        telegramId: text("telegram_id")
            .notNull()
            .unique(),

        username: text("username"),

        firstName: text("first_name"),

        role: text("role", {
            enum: ["PLAYER", "PARTNER", "ADMIN"],
        })
            .notNull()
            .default("PLAYER"),

        createdAt: integer("created_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),

        updatedAt: integer("updated_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),
    },
);


// ==========================================
// PARTNERS
// ==========================================

export const partners = sqliteTable(
    "partners",
    {
        id: integer("id")
            .primaryKey({ autoIncrement: true }),

        userId: integer("user_id")
            .notNull()
            .references(() => users.id),

        name: text("name")
            .notNull(),

        affiliateId: text("affiliate_id")
            .notNull(),

        isActive: integer("is_active", {
            mode: "boolean",
        })
            .notNull()
            .default(true),

        createdAt: integer("created_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),

        updatedAt: integer("updated_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),
    },
    (table) => ({
        userIdUnique: uniqueIndex("partners_user_id_unique")
            .on(table.userId),

        affiliateIdUnique: uniqueIndex(
            "partners_affiliate_id_unique",
        ).on(table.affiliateId),
    }),
);


// ==========================================
// GIVEAWAYS
// ==========================================

export const giveaways = sqliteTable(
    "giveaways",
    {
        id: integer("id")
            .primaryKey({ autoIncrement: true }),

        partnerId: integer("partner_id")
            .notNull()
            .references(() => partners.id),

        title: text("title")
            .notNull(),

        status: text("status", {
            enum: [
                "DRAFT",
                "ACTIVE",
                "FINISHED",
                "CANCELLED",
            ],
        })
            .notNull()
            .default("ACTIVE"),

        startsAt: integer("starts_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),

        endsAt: integer("ends_at", {
            mode: "timestamp",
        })
            .notNull(),

        winnersCount: integer("winners_count")
            .notNull(),

        prizeAmount: real("prize_amount",)
            .notNull(),

        currency: text("currency",)
            .notNull()
            .default("RUB"),

        requireAffiliate: integer(
            "require_affiliate",
            {
                mode: "boolean",
            },
        )
            .notNull()
            .default(true),

        requireFirstDeposit: integer(
            "require_first_deposit",
            {
                mode: "boolean",
            },
        )
            .notNull()
            .default(false),

        minFirstDepositAmount: real(
            "min_first_deposit_amount",
        )
            .notNull()
            .default(0),

        createdAt: integer("created_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),

        updatedAt: integer("updated_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),

        requireChannelSubscription:
            integer(
                "require_channel_subscription",
                {
                    mode: "boolean",
                },
            )
                .notNull()
                .default(false),

        channelUsername:
            text(
                "channel_username",
            ),
    },
);


// ==========================================
// PARTICIPANTS
// ==========================================

export const participants = sqliteTable(
    "participants",
    {
        id: integer("id")
            .primaryKey({ autoIncrement: true }),

        giveawayId: integer("giveaway_id")
            .notNull()
            .references(() => giveaways.id),

        telegramUserId: text("telegram_user_id")
            .notNull(),

        casinoPlayerId: text("casino_player_id")
            .notNull(),

        joinedAt: integer("joined_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),
    },
    (table) => ({
        giveawayTelegramUnique: uniqueIndex(
            "participants_giveaway_telegram_unique",
        ).on(
            table.giveawayId,
            table.telegramUserId,
        ),

        giveawayCasinoPlayerUnique: uniqueIndex(
            "participants_giveaway_player_unique",
        ).on(
            table.giveawayId,
            table.casinoPlayerId,
        ),
    }),
);

export const winners = sqliteTable(
    "winners",
    {
        id: integer("id").primaryKey({
            autoIncrement: true,
        }),

        giveawayId: integer("giveaway_id")
            .notNull()
            .references(() => giveaways.id),

        participantId: integer("participant_id")
            .notNull()
            .references(() => participants.id),

        place: integer("place").notNull(),

        prizeAmount: real("prize_amount").notNull(),

        currency: text("currency")
            .notNull(),

        voucherCode: text("voucher_code")
            .notNull()
            .unique(),

        createdAt: integer("created_at", {
            mode: "timestamp",
        })
            .notNull()
            .$defaultFn(() => new Date()),
    },
    (table) => ({
        giveawayPlaceUnique: uniqueIndex(
            "winners_giveaway_place_unique",
        ).on(
            table.giveawayId,
            table.place,
        ),

        giveawayParticipantUnique: uniqueIndex(
            "winners_giveaway_participant_unique",
        ).on(
            table.giveawayId,
            table.participantId,
        ),
    }),
);

export const casinoPlayers = sqliteTable(
    "casino_players",
    {
        id: integer("id").primaryKey({
            autoIncrement: true,
        }),

        playerId: text("player_id")
            .notNull()
            .unique(),

        affiliateId: text("affiliate_id")
            .notNull(),

        affiliateName: text("affiliate_name")
            .notNull()
            .default(""),

        firstDepositCount: integer(
            "first_deposit_count",
        )
            .notNull()
            .default(0),

        firstDepositAmount: real(
            "first_deposit_amount",
        )
            .notNull()
            .default(0),

        importedAt: integer(
            "imported_at",
            {
                mode: "timestamp",
            },
        )
            .notNull()
            .$defaultFn(() => new Date()),

        registrationDate: text(
            "registration_date",
        ),

        firstDepositDate: text(
            "first_deposit_date",
        ),
    },
);

// ==========================================
// PLAYER ACCOUNTS
// ==========================================

export const playerAccounts =sqliteTable(
    "player_accounts",
    {
        id: integer("id")
            .primaryKey({
                autoIncrement: true,
            }),

        userId: integer("user_id")
            .notNull()
            .references(
                () => users.id,
            ),

        casinoPlayerId: integer(
            "casino_player_id",
        )
            .notNull()
            .references(
                () => casinoPlayers.id,
            ),

        createdAt: integer(
            "created_at",
            {
                mode: "timestamp",
            },
        )
            .notNull()
            .$defaultFn(
                () => new Date(),
            ),
    },

    (table) => ({
        userIdUnique:
            uniqueIndex(
                "player_accounts_user_id_unique",
            ).on(
                table.userId,
            ),

        casinoPlayerIdUnique:
            uniqueIndex(
                "player_accounts_casino_player_id_unique",
            ).on(
                table.casinoPlayerId,
            ),
    }),
);

export const casinoImports =
    sqliteTable(
        "casino_imports",
        {
            id: integer("id")
                .primaryKey({
                    autoIncrement: true,
                }),

            source: text(
                "source",
                {
                    enum: [
                        "TELEGRAM",
                        "PLAYWRIGHT",
                        "CLI",
                    ],
                },
            ).notNull(),

            fileName: text(
                "file_name",
            ),

            totalRows: integer(
                "total_rows",
            )
                .notNull()
                .default(0),

            importedRows: integer(
                "imported_rows",
            )
                .notNull()
                .default(0),

            skippedRows: integer(
                "skipped_rows",
            )
                .notNull()
                .default(0),

            status: text(
                "status",
                {
                    enum: [
                        "SUCCESS",
                        "FAILED",
                    ],
                },
            ).notNull(),

            uploadedByUserId: integer(
                "uploaded_by_user_id",
            ).references(
                () => users.id,
            ),

            errorMessage: text(
                "error_message",
            ),

            startedAt: integer(
                "started_at",
                {
                    mode: "timestamp",
                },
            )
                .notNull()
                .$defaultFn(
                    () => new Date(),
                ),

            finishedAt: integer(
                "finished_at",
                {
                    mode: "timestamp",
                },
            ),
        },
    );

    export const vouchers =
        sqliteTable(
            "vouchers",
            {
                id: integer("id")
                    .primaryKey({
                        autoIncrement: true,
                    }),

                code: text("code")
                    .notNull()
                    .unique(),

                amount: real("amount")
                    .notNull(),

                currency: text("currency")
                    .notNull()
                    .default("RUB"),

                isUsed: integer(
                    "is_used",
                    {
                        mode: "boolean",
                    },
                )
                    .notNull()
                    .default(false),

                winnerId: integer(
                    "winner_id",
                ).references(
                    () => winners.id,
                ),

                usedAt: integer(
                    "used_at",
                    {
                        mode: "timestamp",
                    },
                ),

                createdAt: integer(
                    "created_at",
                    {
                        mode: "timestamp",
                    },
                )
                    .notNull()
                    .$defaultFn(
                        () => new Date(),
                    ),
            },
        );
export const issuedVoucherFingerprints = sqliteTable(
    "issued_voucher_fingerprints",
    {
        fingerprint: text("fingerprint").primaryKey().notNull(),
    },
);
