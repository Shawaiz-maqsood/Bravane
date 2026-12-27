// Cloudflare Pages Function: /api/portfolio
// GET: List all portfolio case studies
// POST: Create a new case study (Protected)

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) {
    return jsonResponse({ error: "D1 database binding not found" }, 500);
  }

  try {
    const url = new URL(request.url);
    const category = url.searchParams.get("category");
    const activeOnly = !(context.data?.user && url.searchParams.get("all") === "true");
    const featured = url.searchParams.get("featured") === "true";

    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 30, 1), 100);
    const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
    const offset = (page - 1) * limit;

    let countQuery = "SELECT COUNT(*) as total FROM portfolio WHERE 1=1";
    let query = "SELECT id, slug, title, category, client_name, description, image_url, stats_json, gallery_json, related_products_json, client_quote, client_author, is_featured, is_published, created_at FROM portfolio WHERE 1=1";
    const params = [];

    if (activeOnly) {
      countQuery += " AND is_published = 1";
      query += " AND is_published = 1";
    }

    if (category) {
      countQuery += " AND LOWER(category) = LOWER(?)";
      query += " AND LOWER(category) = LOWER(?)";
      params.push(category);
    }

    if (featured) {
      countQuery += " AND is_featured = 1";
      query += " AND is_featured = 1";
    }

    query += " ORDER BY is_featured DESC, created_at DESC LIMIT ? OFFSET ?";
    const dataParams = [...params, limit, offset];

    const totalRes = params.length ? await db.prepare(countQuery).bind(...params).first() : await db.prepare(countQuery).first();
    const total = totalRes?.total || 0;

    const stmt = db.prepare(query).bind(...dataParams);
    const { results } = await stmt.all();

    const formatted = (results || []).map((item) => ({
      ...item,
      stats: safeJSONParse(item.stats_json, []),
      gallery: safeJSONParse(item.gallery_json, []),
      related_products: safeJSONParse(item.related_products_json, []),
      is_featured: Boolean(item.is_featured),
      is_published: Boolean(item.is_published),
    }));

    return jsonResponse({ success: true, total, page, limit, count: formatted.length, data: formatted });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) {
    return jsonResponse({ error: "D1 database binding not found" }, 500);
  }

  try {
    const body = await request.json();
    const {
      title,
      slug,
      category = "Sportswear",
      client_name = "Verified Client",
      description = "Custom apparel manufacturing run.",
      stats = [],
      gallery = [],
      client_quote = "",
      client_author = "",
      related_products = [],
      is_featured = 0,
      is_published = 1,
    } = body;

    if (!title) {
      return jsonResponse({ error: "Title is required" }, 400);
    }

    const finalSlug = slug || slugify(title);

    const res = await db
      .prepare(
        `INSERT INTO portfolio (slug, title, category, client_name, description, stats_json, gallery_json, client_quote, client_author, related_products_json, is_featured, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        finalSlug,
        title,
        category || "Sportswear",
        client_name || "",
        description || "Custom apparel manufacturing run.",
        JSON.stringify(stats),
        JSON.stringify(gallery),
        client_quote,
        client_author,
        JSON.stringify(related_products),
        is_featured ? 1 : 0,
        is_published ? 1 : 0
      )
      .run();

    return jsonResponse({
      success: true,
      id: res.meta.last_row_id,
      slug: finalSlug,
      message: "Portfolio case study created successfully",
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

function safeJSONParse(str, fallback) {
  try {
    return JSON.parse(str) || fallback;
  } catch {
    return fallback;
  }
}

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
