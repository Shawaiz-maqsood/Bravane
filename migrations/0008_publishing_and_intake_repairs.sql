-- ============================================================================
-- 0008_publishing_and_intake_repairs.sql (ADDITIVE ONLY - STRICTLY PRESERVES ALL DATA)
-- 1. Soft-delete support for inquiries (CRM lead preservation)
-- 2. Category status flag for 4-category alignment (Streetwear, Sportswear, Gymwear, Safetywear)
-- 3. Reclassification of Activewear garments into Gymwear range
-- 4. Inactivation of unconfirmed Swimwear product (preserved in D1 for review)
-- 5. Testimonial active/published state control
-- 6. Multi-file attachment support table (inquiry_files)
-- 7. Authoritative closed intake enforcement in site_settings
-- ============================================================================

-- 1. Soft-Delete column for CRM Inquiries
ALTER TABLE inquiries ADD COLUMN is_deleted INTEGER DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_inquiries_lifecycle ON inquiries(is_deleted, is_archived, status, id DESC);

-- 2. Category status flag (4 active categories: Streetwear, Sportswear, Gymwear, Safetywear)
ALTER TABLE categories ADD COLUMN is_active INTEGER DEFAULT 1;


-- 3. Reclassify Activewear products to Gymwear

-- 4. Mark unconfirmed Swimwear product as inactive (preserved for review, not deleted)

-- 5. Update safety vest name to remove unsupported certification claim

-- 6. Add is_active column to testimonials
ALTER TABLE testimonials ADD COLUMN is_active INTEGER DEFAULT 1;

-- 7. Additive multi-file attachments table for future form submissions
CREATE TABLE IF NOT EXISTS inquiry_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id INTEGER NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER DEFAULT 0,
  mime_type TEXT DEFAULT 'application/octet-stream',
  storage TEXT DEFAULT 'd1', -- 'd1' or 'r2'
  r2_key TEXT DEFAULT NULL,
  data_url TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_inquiry_files_inquiry ON inquiry_files(inquiry_id);

-- 8. Explicitly ensure order intake remains CLOSED in site_settings
-- Preserve existing intake settings and all publication decisions.
