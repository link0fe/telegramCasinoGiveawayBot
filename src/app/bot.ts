import { Bot, session } from "grammy";
import { env } from "../config/env.js";
import { registerStartCommand } from "../telegram/commands/start.command.js";
import { registerAddPartnerCommand } from "../telegram/commands/add-partner.command.js";
import { registerGiveawayWizard } from "../telegram/commands/giveaway-wizard.command.js";
import { registerJoinGiveawayCommand } from "../telegram/commands/join-giveaway.command.js";
import type { BotContext, BotSession } from "../telegram/session/bot-session.js";
import { startNormSyncScheduler } from "./schedulers/norm-sync.scheduler.js";
import { startGiveawayScheduler } from "./schedulers/giveaway.scheduler.js";
import { registerCasinoDataCommand } from "../telegram/commands/casino-data.command.js";
import { registerAdminPartnersCommand } from "../telegram/commands/admin-partners.command.js";
import { registerAdminGiveawaysCommand } from "../telegram/commands/admin-giveaways.command.js";
import { registerPartnerGiveawaysCommand } from "../telegram/commands/partner-giveaways.command.js";
import { registerCustomEmojiDebug } from "../telegram/helpers/custom-emoji-debug.js";
import { registerPlayerGiveawaysCommand } from "../telegram/commands/player-giveaways.command.js";
import { registerAdminVouchersCommand,} from "../telegram/commands/admin-vouchers.command.js";

export function createBot() {
    const bot = new Bot<BotContext>(
        env.BOT_TOKEN,
    );

    bot.use(
        session({
            initial(): BotSession {
                return {};
            },
        }),
    );

    registerStartCommand(bot);
    registerPlayerGiveawaysCommand(bot);
    registerAddPartnerCommand(bot);
    registerGiveawayWizard(bot);
    registerJoinGiveawayCommand(bot);
    registerCasinoDataCommand(bot);
    registerAdminPartnersCommand(bot);
    registerAdminGiveawaysCommand(bot);
    registerPartnerGiveawaysCommand(bot);
    registerAdminVouchersCommand(bot);
    registerCustomEmojiDebug(bot);

    bot.callbackQuery(
        "profile",
        async (ctx) => {
            await ctx.answerCallbackQuery();

            await ctx.reply(
                `👤 Telegram ID: ${ctx.from.id}`,
            );
        },
    );


    bot.catch((error) => {
        console.error(
            "Telegram bot error:",
            error,
        );
    });

    startGiveawayScheduler(bot);
    startNormSyncScheduler();

    return bot;
}