-- Migration 0003: Email Notification Tracking for Inquiries
-- Adds delivery tracking and error logging to the inquiries table

ALTER TABLE inquiries ADD COLUMN email_status TEXT DEFAULT 'pending';
ALTER TABLE inquiries ADD COLUMN email_error TEXT DEFAULT '';
ALTER TABLE inquiries ADD COLUMN email_sent_at DATETIME;
ALTER TABLE inquiries ADD COLUMN customer_email_status TEXT DEFAULT 'none';

CREATE INDEX IF NOT EXISTS idx_inquiries_email_status ON inquiries(email_status);
