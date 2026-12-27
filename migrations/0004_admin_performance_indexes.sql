-- ============================================================================
-- CLOUDFLARE D1 DATABASE MIGRATION - ADMIN PANEL PERFORMANCE INDEXES
-- Run with: npx wrangler d1 execute apparel-db --file=migrations/0004_admin_performance_indexes.sql --remote
-- ============================================================================

-- 1. Optimized Composite Indexes for Inquiries Listing, Status Filtering & Server-Side Sorting
CREATE INDEX IF NOT EXISTS idx_inquiries_list ON inquiries(is_archived, is_important DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_archived_important_id ON inquiries(is_archived, is_important DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_archived_status_id ON inquiries(is_archived, status, is_important DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_archived_type_id ON inquiries(is_archived, lead_type, is_important DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_archived_followup ON inquiries(is_archived, follow_up_date, status);
CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON inquiries(created_at DESC);

-- 2. Optimized Indexes for Activity Logs & Catalog Queries
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_active_featured_id ON products(is_active, is_featured DESC, id DESC);
