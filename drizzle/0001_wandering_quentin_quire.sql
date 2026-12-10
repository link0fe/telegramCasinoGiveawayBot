CREATE TABLE IF NOT EXISTS `issued_voucher_fingerprints` (
	`fingerprint` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS vouchers_reject_previously_issued
BEFORE INSERT ON vouchers
FOR EACH ROW
WHEN EXISTS (
    SELECT 1 FROM issued_voucher_fingerprints
    WHERE fingerprint = voucher_fingerprint(NEW.code)
)
BEGIN
    SELECT RAISE(IGNORE);
END;
