-- Additive. Inspect deployed columns and migration ledger before applying.
ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS content_tombstones (kind TEXT NOT NULL, slug TEXT NOT NULL, deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(kind,slug));
CREATE TRIGGER IF NOT EXISTS products_tombstone AFTER DELETE ON products BEGIN
 INSERT OR REPLACE INTO content_tombstones(kind,slug) VALUES ('products',OLD.slug);
END;
CREATE TRIGGER IF NOT EXISTS blogs_tombstone AFTER DELETE ON blogs BEGIN
 INSERT OR REPLACE INTO content_tombstones(kind,slug) VALUES ('blogs',OLD.slug);
END;
CREATE TRIGGER IF NOT EXISTS products_old_slug AFTER UPDATE OF slug ON products WHEN OLD.slug != NEW.slug BEGIN
 INSERT OR REPLACE INTO content_tombstones(kind,slug) VALUES ('products',OLD.slug);
END;
CREATE TRIGGER IF NOT EXISTS blogs_old_slug AFTER UPDATE OF slug ON blogs WHEN OLD.slug != NEW.slug BEGIN
 INSERT OR REPLACE INTO content_tombstones(kind,slug) VALUES ('blogs',OLD.slug);
END;
