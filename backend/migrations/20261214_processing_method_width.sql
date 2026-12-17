-- CareConnect release migration (PostgreSQL)
-- Back up the database before applying. This preserves existing records.
ALTER TABLE IF EXISTS processing_records
    ALTER COLUMN extraction_method TYPE VARCHAR(120);

CREATE TABLE IF NOT EXISTS health_content_submissions (
    id VARCHAR(36) PRIMARY KEY,
    submitted_by VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    language VARCHAR(5) NOT NULL DEFAULT 'en',
    summary VARCHAR(300) NOT NULL,
    content TEXT NOT NULL,
    source_url VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    reviewer_note VARCHAR(500),
    reviewed_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_health_content_submissions_submitted_by
    ON health_content_submissions(submitted_by);
CREATE INDEX IF NOT EXISTS ix_health_content_submissions_category
    ON health_content_submissions(category);
CREATE INDEX IF NOT EXISTS ix_health_content_submissions_status
    ON health_content_submissions(status);
