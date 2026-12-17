ALTER TABLE processing_records ALTER COLUMN extraction_method TYPE VARCHAR(120);
ALTER TABLE worker_patient_access ADD COLUMN IF NOT EXISTS caregiver_alerts_enabled BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS caregiver_notifications (id VARCHAR(36) PRIMARY KEY, patient_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, worker_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, event_type VARCHAR(40) NOT NULL, message VARCHAR(300) NOT NULL, is_read BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), read_at TIMESTAMPTZ NULL);
CREATE INDEX IF NOT EXISTS ix_caregiver_notifications_worker_id ON caregiver_notifications(worker_id);
CREATE INDEX IF NOT EXISTS ix_caregiver_notifications_patient_id ON caregiver_notifications(patient_id);
CREATE TABLE IF NOT EXISTS password_reset_otps (id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, code_hash VARCHAR(64) NOT NULL, expires_at TIMESTAMPTZ NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), used_at TIMESTAMPTZ NULL);
CREATE INDEX IF NOT EXISTS ix_password_reset_otps_user_id ON password_reset_otps(user_id);
