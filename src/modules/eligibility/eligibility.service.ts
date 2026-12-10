import { findNormPlayer, normAffiliateId } from "../casino-api/norm-scope.js";

import {
    GiveawayRepository,
} from "../giveaways/giveaway.repository.js";

import {
    DatabaseCasinoDataProvider,
} from "../casino/database-casino-data.provider.js";

import type {
    EligibilityResult,
} from "./eligibility.types.js";



export class EligibilityService {

    constructor(
        private readonly giveawayRepository =
            new GiveawayRepository(),

        private readonly casinoData =
            new DatabaseCasinoDataProvider(),
    ) {}


    async check(
        giveawayId: number,
        playerId: string,
    ): Promise<EligibilityResult> {

        const data =
            await this.giveawayRepository
                .findByIdWithPartner(
                    giveawayId,
                );


        if (!data) {
            return {
                eligible: false,
                reason:
                    "GIVEAWAY_NOT_FOUND",
            };
        }


        const {
            giveaway,
            partner,
        } = data;


        if (
            giveaway.status !==
            "ACTIVE"
        ) {
            return {
                eligible: false,
                reason:
                    "GIVEAWAY_NOT_ACTIVE",
            };
        }


        if (
            giveaway.endsAt.getTime() <=
            Date.now()
        ) {
            return {
                eligible: false,
                reason:
                    "GIVEAWAY_ENDED",
            };
        }


        if (partner.affiliateId === normAffiliateId) {
            const player = findNormPlayer(playerId);
            if (!player) {
                return { eligible: false, reason: "NORM_PLAYER_PENDING" };
            }
            if (giveaway.requireFirstDeposit && player.deposits_usd === null) {
                return { eligible: false, reason: "NORM_DATA_PENDING" };
            }
            if (giveaway.requireFirstDeposit &&
                Number(player.deposits_usd) < giveaway.minFirstDepositAmount) {
                return { eligible: false, reason: "FIRST_DEPOSIT_TOO_SMALL" };
            }
            return { eligible: true, normAffiliateId };
        }

        const player =
            await this.casinoData
                .findPlayerById(
                    playerId,
                );


        if (!player) {
            return {
                eligible: false,
                reason:
                    "PLAYER_NOT_FOUND",
            };
        }


        if (
            giveaway.requireAffiliate &&
            player.affiliateId !==
                partner.affiliateId
        ) {
            return {
                eligible: false,
                reason:
                    "WRONG_AFFILIATE",
            };
        }


        if (
            giveaway.requireFirstDeposit &&
            player.firstDepositCount < 1
        ) {
            return {
                eligible: false,
                reason:
                    "NO_FIRST_DEPOSIT",
            };
        }


        /*
         * Casino data stores
         * firstDepositAmount in USD.
         *
         * Giveaway condition is entered
         * by partner in RUB.
         *
         * Fixed conversion rate:
         * 1 USD = 84 RUB.
         */
        if (
            giveaway.requireFirstDeposit
        ) {

            if (
                giveaway.requireFirstDeposit &&
                player.firstDepositAmount <
                    giveaway.minFirstDepositAmount
            ) {
                return {
                    eligible: false,
                    reason: "FIRST_DEPOSIT_TOO_SMALL",
                };
            }

        }


        return {
            eligible: true,
        };
    }
}