-- ============================================================================
-- CLOUDFLARE D1 MIGRATION: 0002_product_images_gallery.sql
-- Normalized Product Images Gallery System
-- Run: npx wrangler d1 migrations apply apparel-db --remote
-- ============================================================================

CREATE TABLE IF NOT EXISTS product_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT DEFAULT '',
  sort_order INTEGER DEFAULT 0,
  is_primary INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_images_prod_sort ON product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_product_images_prod_primary ON product_images(product_id, is_primary);
