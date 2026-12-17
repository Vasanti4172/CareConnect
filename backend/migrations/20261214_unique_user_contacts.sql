-- CareConnect contact uniqueness migration (PostgreSQL)
-- Run once after reviewing the duplicate reports below. This script intentionally
-- stops instead of deleting or changing existing user records automatically.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM users
        WHERE mobile_number IS NOT NULL
        GROUP BY mobile_number
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate mobile_number values exist in users. Resolve them before applying this migration.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM users
        GROUP BY lower(email)
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate email values ignoring case exist in users. Resolve them before applying this migration.';
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_mobile_number
    ON users (mobile_number)
    WHERE mobile_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
    ON users (lower(email));
