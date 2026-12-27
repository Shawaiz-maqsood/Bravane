-- Fresh local schema only. Never execute over production; use reviewed additive migrations.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'editor', -- 'admin' (full access), 'editor', 'sales_manager', 'seo_manager'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  order_index INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  category_id INTEGER REFERENCES categories(id),
  description TEXT,
  short_desc TEXT,
  specs_json TEXT DEFAULT '{}',            -- JSON object: fabric_gsm, composition, fit, sizes, embellishments
  size_chart_json TEXT DEFAULT '{}',       -- JSON object or markdown for sizing specs
  faqs_json TEXT DEFAULT '[]',             -- JSON array of { question, answer }
  related_ids_json TEXT DEFAULT '[]',      -- JSON array of related product IDs
  moq TEXT DEFAULT 'Starts from 25 pcs',
  lead_time TEXT DEFAULT '10–14 days after sample approval',
  price_tier TEXT DEFAULT 'Contact for Quote',
  image_url TEXT,
  gallery_json TEXT DEFAULT '[]',          -- JSON array of image URLs
  is_featured INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,             -- 1 = Published, 0 = Draft
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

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

CREATE TABLE IF NOT EXISTS portfolio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  client_name TEXT,
  description TEXT NOT NULL,
  image_url TEXT,
  stats_json TEXT DEFAULT '[]',            -- JSON array of { label, value } e.g. [{"label":"Units","value":"50,000+"}]
  gallery_json TEXT DEFAULT '[]',          -- JSON array of image URLs
  client_quote TEXT,
  client_author TEXT,
  related_products_json TEXT DEFAULT '[]', -- JSON array of related product IDs
  is_featured INTEGER DEFAULT 0,
  is_published INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_name TEXT NOT NULL,
  brand_name TEXT,
  country TEXT,
  product_type TEXT,
  testimonial_type TEXT DEFAULT 'quote',   -- 'video', 'image', 'quote'
  quote_text TEXT,
  video_url TEXT,
  image_url TEXT,
  rating INTEGER DEFAULT 5,                -- 1 to 5 stars
  is_featured INTEGER DEFAULT 0,           -- 1 = Show on homepage, 0 = Testimonials hub only
  order_index INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  assigned_page TEXT DEFAULT 'global',     -- 'global', 'streetwear', 'sportswear', 'activewear', 'workwear', 'pricing'
  order_index INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  company_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  whatsapp TEXT,
  country TEXT NOT NULL,
  category TEXT NOT NULL,
  product_interest TEXT,
  lead_type TEXT DEFAULT 'contact',        -- 'contact' or 'quote'
  quantity TEXT,
  moq TEXT,
  message TEXT NOT NULL,
  file_url TEXT,
  source TEXT DEFAULT 'Direct Website',
  landing_page TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_term TEXT,
  utm_content TEXT,
  assigned_user TEXT,
  follow_up_date TEXT,
  follow_up_notes TEXT,
  is_important INTEGER DEFAULT 0,
  is_archived INTEGER DEFAULT 0,
  status TEXT DEFAULT 'new',               -- 'new', 'in_review', 'contacted', 'quoted', 'won', 'lost', 'archived'
  notes TEXT,                              -- Internal factory & sales notes (private)
  history_json TEXT DEFAULT '[]',          -- Status & assignment change history audit
  email_status TEXT DEFAULT 'sent',        -- 'sent', 'failed', 'disabled', 'pending'
  email_error TEXT DEFAULT '',             -- Short error message on delivery failure
  email_sent_at DATETIME,                  -- Timestamp of delivery
  customer_email_status TEXT DEFAULT 'none', -- 'sent', 'failed', 'none'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT,
  title TEXT NOT NULL,
  short_desc TEXT,
  description TEXT,
  full_desc TEXT,
  icon TEXT DEFAULT 'fas fa-cogs',
  image_url TEXT,
  hero_image TEXT,
  features_json TEXT DEFAULT '[]',          -- JSON array of bullet points
  stats_json TEXT DEFAULT '[]',             -- JSON array of stats
  meta_title TEXT,
  meta_desc TEXT,
  cta_text TEXT DEFAULT 'Request Quotation',
  cta_url TEXT DEFAULT 'contact.html#quote',
  sort_order INTEGER DEFAULT 0,
  order_index INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active',
  is_active INTEGER DEFAULT 1,
  seo_json TEXT DEFAULT '{}',               -- JSON object: meta_title, meta_desc, og_image
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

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

CREATE TABLE IF NOT EXISTS page_sections (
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

CREATE TABLE IF NOT EXISTS blogs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  cover_image TEXT,
  category TEXT DEFAULT 'Manufacturing',
  author TEXT DEFAULT 'Araiz Maqsood',
  read_time TEXT DEFAULT '5 min read',
  tags_json TEXT DEFAULT '[]',
  is_published INTEGER DEFAULT 1,
  published_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER DEFAULT 0,
  mime_type TEXT,
  alt_text TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  action TEXT NOT NULL,                   -- 'CREATE', 'UPDATE', 'DELETE', 'STATUS_CHANGE', 'BULK_ACTION'
  target_type TEXT NOT NULL,              -- 'product', 'category', 'inquiry', 'portfolio', 'testimonial', 'faq', 'blog', 'settings', 'service', 'redirect'
  target_id TEXT,
  details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);