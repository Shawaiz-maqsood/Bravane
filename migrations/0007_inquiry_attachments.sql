-- ============================================================================
-- 0007_inquiry_attachments.sql  (ADDITIVE ONLY - no drops, no deletes)
-- Root cause of "D1 DB's isolate exceeded its memory limit":
--   inquiries.file_url holds Base64 files up to ~8 MB. Columns such as
--   is_archived / is_important / status / email_status are stored AFTER
--   file_url in every row, so reading them forces SQLite to walk the whole
--   multi-MB overflow chain for each row. The admin list (50-100 rows) loaded
--   ~100 MB into a 128 MB isolate.
-- Fix: move each Base64 file into this side table (byte-for-byte verified),
--   then replace inquiries.file_url with a short reference 'd1-attachment:<id>'.
--   This table is never scanned by list queries. It is a staging area until
--   the files are moved to R2 object storage.
-- Run: npx wrangler d1 execute apparel-db --remote --file=migrations/0007_inquiry_attachments.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS inquiry_attachments (
  inquiry_id INTEGER PRIMARY KEY,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_name TEXT DEFAULT '',
  size_bytes INTEGER DEFAULT 0,
  storage TEXT NOT NULL DEFAULT 'd1',      -- 'd1' (data_url below) or 'r2' (r2_key)
  r2_key TEXT DEFAULT NULL,
  data_url TEXT,                           -- original data: URL, preserved exactly
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
