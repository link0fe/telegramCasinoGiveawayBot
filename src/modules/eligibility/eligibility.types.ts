export type EligibilityResult =
    | {
        eligible: true;
        normAffiliateId?: string;
    }
    | {
        eligible: false;
        reason:
            | "GIVEAWAY_NOT_FOUND"
            | "GIVEAWAY_NOT_ACTIVE"
            | "GIVEAWAY_ENDED"
            | "PLAYER_NOT_FOUND"
            | "WRONG_AFFILIATE"
            | "NORM_PLAYER_PENDING"
            | "NORM_DATA_PENDING"
            | "NO_FIRST_DEPOSIT"
            | "FIRST_DEPOSIT_TOO_SMALL";
    };