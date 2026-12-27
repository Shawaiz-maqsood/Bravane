// Cloudflare Pages Function: /api/categories
// GET: List active categories (or all categories if ?all=true)
// POST: Add new category (Protected)

let cachedPublicCategories = null;
let lastCategoriesFetch = 0;
const CACHE_TTL_MS = 10 * 1000; // 10s short cache to ensure freshness

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;
  const url = new URL(request.url);
  const showAll = Boolean(context.data?.user) && url.searchParams.get("all") === "true";

  const now = Date.now();
  if (!showAll && cachedPublicCategories && (now - lastCategoriesFetch) < CACHE_TTL_MS) {
    return jsonResponse({ success: true, count: cachedPublicCategories.length, data: cachedPublicCategories }, 200, {
      "Cache-Control": "public, max-age=10, must-revalidate"
    });
  }

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    let query = "SELECT id, slug, name, description, image_url, order_index, COALESCE(is_active, 1) as is_active FROM categories";
    if (!showAll) {
      query += " WHERE COALESCE(is_active, 1) = 1";
    }
    query += " ORDER BY order_index ASC, id ASC";

    const { results } = await db.prepare(query).all();
    const categories = results || [];

    if (!showAll) {
      cachedPublicCategories = categories;
      lastCategoriesFetch = now;
    }

    return jsonResponse({ success: true, count: categories.length, data: categories }, 200, {
      "Cache-Control": showAll ? "no-store, no-cache, must-revalidate" : "public, max-age=10, must-revalidate"
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const { name, slug, description = "", image_url = "", order_index = 0, is_active = 1 } = await request.json();

    if (!name) {
      return jsonResponse({ error: "Category name is required" }, 400);
    }

    const finalSlug = (slug || name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const result = await db
      .prepare(
        "INSERT INTO categories (slug, name, description, image_url, order_index, is_active) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .bind(finalSlug, name, description, image_url, order_index, is_active ? 1 : 0)
      .run();

    // Invalidate cache
    cachedPublicCategories = null;
    lastCategoriesFetch = 0;

    return jsonResponse(
      { success: true, id: result.meta?.last_row_id, slug: finalSlug },
      201
    );
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

function jsonResponse(data, status = 200, customHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      ...customHeaders,
    },
  });
}
