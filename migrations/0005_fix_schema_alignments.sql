-- ============================================================================
-- CLOUDFLARE D1 DATABASE MIGRATION: 0005_fix_schema_alignments.sql
-- Non-destructive alignment migration for Bravane Industry Enterprise Management System
-- Run: npx wrangler d1 execute apparel-db --file=migrations/0005_fix_schema_alignments.sql --remote
-- ============================================================================

-- 1. Ensure Portfolio Table has image_url
ALTER TABLE portfolio ADD COLUMN image_url TEXT;

-- 2. Ensure Services Table has all API and CMS columns
ALTER TABLE services ADD COLUMN name TEXT;
ALTER TABLE services ADD COLUMN full_desc TEXT;
ALTER TABLE services ADD COLUMN icon TEXT DEFAULT 'fas fa-cogs';
ALTER TABLE services ADD COLUMN hero_image TEXT;
ALTER TABLE services ADD COLUMN stats_json TEXT DEFAULT '[]';
ALTER TABLE services ADD COLUMN meta_title TEXT;
ALTER TABLE services ADD COLUMN meta_desc TEXT;
ALTER TABLE services ADD COLUMN sort_order INTEGER DEFAULT 0;
ALTER TABLE services ADD COLUMN status TEXT DEFAULT 'active';

-- Sync existing data
UPDATE services SET name = title WHERE name IS NULL OR name = '';
UPDATE services SET full_desc = description WHERE full_desc IS NULL OR full_desc = '';
UPDATE services SET sort_order = order_index WHERE sort_order IS NULL OR sort_order = 0;
UPDATE services SET status = CASE WHEN is_active = 1 THEN 'active' ELSE 'inactive' END WHERE status IS NULL;

-- 3. Ensure Page Sections Table alignment
CREATE TABLE IF NOT EXISTS page_sections_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_slug TEXT NOT NULL,
  page_key TEXT,
  section_key TEXT NOT NULL,
  title TEXT DEFAULT '',
  content_json TEXT NOT NULL DEFAULT '{}',
  is_visible INTEGER DEFAULT 1,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(page_slug, section_key)
);

-- Copy existing page_sections if exists
INSERT OR IGNORE INTO page_sections_v2 (page_slug, page_key, section_key, content_json, updated_at)
SELECT page_key, page_key, section_key, content_json, updated_at FROM page_sections;

DROP TABLE IF EXISTS page_sections;
ALTER TABLE page_sections_v2 RENAME TO page_sections;

-- 4. Re-create Optimized Indices
CREATE INDEX IF NOT EXISTS idx_services_status ON services(status, sort_order);
CREATE INDEX IF NOT EXISTS idx_portfolio_image ON portfolio(id, image_url);
CREATE INDEX IF NOT EXISTS idx_page_sections_slug ON page_sections(page_slug, section_key);
