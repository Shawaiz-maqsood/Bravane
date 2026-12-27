-- ============================================================================
-- CLOUDFLARE D1 DATABASE MIGRATION: 0001_enterprise_upgrade.sql
-- Non-destructive additive migration for Bravane Industry Enterprise System
-- Run: npx wrangler d1 execute apparel-db --file=migrations/0001_enterprise_upgrade.sql --remote
-- ============================================================================

-- 1. Extend Inquiries Table with CRM & Lead Tracking Columns
ALTER TABLE inquiries ADD COLUMN phone TEXT;
ALTER TABLE inquiries ADD COLUMN whatsapp TEXT;
ALTER TABLE inquiries ADD COLUMN product_interest TEXT;
ALTER TABLE inquiries ADD COLUMN lead_type TEXT DEFAULT 'contact'; -- 'contact' or 'quote'
ALTER TABLE inquiries ADD COLUMN moq TEXT;
ALTER TABLE inquiries ADD COLUMN source TEXT DEFAULT 'Direct Website';
ALTER TABLE inquiries ADD COLUMN landing_page TEXT;
ALTER TABLE inquiries ADD COLUMN utm_source TEXT;
ALTER TABLE inquiries ADD COLUMN utm_medium TEXT;
ALTER TABLE inquiries ADD COLUMN utm_campaign TEXT;
ALTER TABLE inquiries ADD COLUMN utm_term TEXT;
ALTER TABLE inquiries ADD COLUMN utm_content TEXT;
ALTER TABLE inquiries ADD COLUMN assigned_user TEXT;
ALTER TABLE inquiries ADD COLUMN follow_up_date TEXT;
ALTER TABLE inquiries ADD COLUMN follow_up_notes TEXT;
ALTER TABLE inquiries ADD COLUMN is_important INTEGER DEFAULT 0;
ALTER TABLE inquiries ADD COLUMN is_archived INTEGER DEFAULT 0;
ALTER TABLE inquiries ADD COLUMN history_json TEXT DEFAULT '[]';

-- 2. Create Services Management Table
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  short_desc TEXT,
  description TEXT,
  image_url TEXT,
  features_json TEXT DEFAULT '[]',          -- JSON array of bullet points
  cta_text TEXT DEFAULT 'Request Quotation',
  cta_url TEXT DEFAULT 'contact.html#quote',
  order_index INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  seo_json TEXT DEFAULT '{}',               -- JSON object: meta_title, meta_desc, og_image
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Create Redirects Table
CREATE TABLE IF NOT EXISTS redirects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_url TEXT UNIQUE NOT NULL,
  target_url TEXT NOT NULL,
  status_code INTEGER DEFAULT 301,          -- 301 (Permanent) or 302 (Temporary)
  is_active INTEGER DEFAULT 1,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. Create Page Sections Content Table
CREATE TABLE IF NOT EXISTS page_sections (
  page_key TEXT NOT NULL,                  -- 'home', 'about', 'services', 'factory', 'footer'
  section_key TEXT NOT NULL,               -- 'hero', 'why_choose_us', 'process', 'stats', 'cta'
  content_json TEXT NOT NULL,              -- JSON structure of section text/data
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (page_key, section_key)
);

-- 5. Seed Core Services
INSERT OR IGNORE INTO services (id, slug, title, short_desc, description, image_url, features_json, order_index, is_active) VALUES
(1, 'private-label', 'Private Label Manufacturing', 'Custom woven neck labels, satin wash tags, silicone hangtags, and branded retail polybags.', 'Complete turnkey private labeling solutions engineered to position your clothing brand at luxury retail standards. We produce custom damask woven tags, branded drawcords, metal hardware, and barcodes.', 'assets/Streetwear/Hoodies/hoodie.jpg', '["Damask woven neck labels","Heat transfer inner tags","Custom care/wash labels","Debossed metal aglets & buttons","Barcode stickers & luxury polybags"]', 1, 1),
(2, 'oem-manufacturing', 'OEM Full Package Apparel', 'Precision cut-and-sew garment manufacturing executed strictly to your tech packs and measurements.', 'Complete Original Equipment Manufacturing (OEM) from yarn spinning and knitting to pattern grading, automated cutting, precision stitching, and pre-shipment AQL 2.5 inspection.', 'assets/sportswear/jersey.webp', '["Full tech-pack execution","Strict pattern grading tolerances","In-house fabric development","AQL 2.5 multi-stage quality control","Custom dye-lot matching"]', 2, 1),
(3, 'odm-development', 'ODM Style Development', 'White-label tech packs, proven trending silhouettes, and fast-track pattern drafting.', 'Need design inspiration? Select from over 200+ pre-developed streetwear, activewear, and sportswear silhouettes with proven retail fits and customizable fabrications.', 'assets/Activewear/sports-bra/sports-bra.jpg', '["200+ Ready silhouette patterns","Fast-track 3-day sample turnaround","Trending streetwear & activewear blocks","Custom wash and color matching","Low initial development barrier"]', 3, 1),
(4, 'custom-cut-and-sew', 'Custom Cut & Sew Production', 'Heavyweight cottons, loopback terry, custom ribbings, and technical functional fabrics.', 'Specialized high-GSM cut-and-sew manufacturing with flatlock, twin-needle, and bar-tack reinforcement across all high-stress seams.', 'assets/Streetwear/Pants/cargo1.jpg', '["180 to 500 GSM heavyweight fabrics","Laser-cut ventilation panels","Flatlock 4-needle zero-chafe seams","Bespoke pocket & hood construction","Pre-shrunk fabric baths (< 3% shrinkage)"]', 4, 1),
(5, 'low-moq-production', 'Low MOQ Startup Program', 'Flexible 25 pcs / style production runs designed for emerging fashion brands and capsule drops.', 'Launch your apparel brand with minimal inventory risk. Our low 25-piece minimum order quantity per design/colorway allows brands to test new collections efficiently.', 'assets/Gymwear/gym-shorts/gym-shorts.jpg', '["Only 25 pcs per design/colorway","Full customization included","Split sizing across S, M, L, XL","Express sample approval protocol","Seamless scaling to 100,000+ units"]', 5, 1),
(6, 'printing-embroidery', 'Printing & Embroidery Hub', 'High-density 3D puff print, direct-to-film (DTF), silk screen, chenille patches & 3D embroidery.', 'State-of-the-art embellishment lab offering high-definition printing and computerized multi-head embroidery designed for wash durability.', 'assets/Streetwear/tee/washed.jpg', '["3D High-density puff screen print","1440 DPI Direct-to-Film (DTF)","Dye-sublimation 100% colorfastness","Chenille & 3D tatami embroidery","Vintage mineral & enzyme distressing"]', 6, 1),
(7, 'packaging-branding', 'Custom Retail Packaging', 'Custom branded zipper polybags, FSC recycled hangtags, swing cards, and tissue wrap.', 'Elevate your unboxing experience with custom branded packaging that protects your garments during international freight and arrives retail-ready.', 'assets/Workwear/work-coveralls/work-coveralls.jpg', '["Biodegradable matte zipper polybags","Custom embossing & foil stamping","FSC-certified cardstock swing tags","EAN/UPC barcode labeling","Bulk carton export palletizing"]', 7, 1),
(8, 'worldwide-shipping', 'Worldwide Express Export', 'Door-to-door express air courier (DHL/FedEx) and sea cargo with complete customs clearance.', 'We export worldwide with established logistics channels to the USA, UK, Canada, Australia, and the European Union, handling export documentation and duty clearance.', 'assets/sportswear/tracksuit.webp', '["3-5 Day Express Air Courier","DDP / DDU customs clearance handled","Full cargo tracking & insurance","Low freight rates via volume contracts","Sea freight for 5,000+ unit bulk runs"]', 8, 1);

-- 6. Performance Indices
CREATE INDEX IF NOT EXISTS idx_inquiries_type ON inquiries(lead_type, status);
CREATE INDEX IF NOT EXISTS idx_inquiries_followup ON inquiries(follow_up_date);
CREATE INDEX IF NOT EXISTS idx_services_active ON services(is_active, order_index);
CREATE INDEX IF NOT EXISTS idx_redirects_source ON redirects(source_url, is_active);
