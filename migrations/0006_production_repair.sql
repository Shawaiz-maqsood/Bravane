-- ============================================================================
-- CLOUDFLARE D1 DATABASE MIGRATION: 0006_production_repair.sql
-- Idempotent performance & feature migration for Bravane Industry
-- Run with: npx wrangler d1 execute apparel-db --file=migrations/0006_production_repair.sql --remote
-- ============================================================================

-- 1. Safely normalize NULL archived & important states for zero-table-scan index matching
UPDATE inquiries SET is_archived = 0 WHERE is_archived IS NULL;
UPDATE inquiries SET is_important = 0 WHERE is_important IS NULL;

-- 2. Optimized Composite Performance Indexes for Inquiries List
CREATE INDEX IF NOT EXISTS idx_inquiries_archived_list 
  ON inquiries(is_archived, is_important DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_archived_status_list 
  ON inquiries(is_archived, status, is_important DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_archived_type_list 
  ON inquiries(is_archived, lead_type, is_important DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_archived_followup_list 
  ON inquiries(is_archived, follow_up_date, status);

-- 3. Seed Default Admin & Website State Settings
INSERT OR IGNORE INTO site_settings (key, value_json) VALUES ('site_paused', 'false');
INSERT OR IGNORE INTO site_settings (key, value_json) VALUES ('order_intake_paused', 'true');

-- 4. (Removed) Default admin123 account seeds were removed for security.
--    Production accounts are managed manually; never seed public default credentials.
