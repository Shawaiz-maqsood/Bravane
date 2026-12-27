// Cloudflare Pages Function: /api/portfolio/[id]
// GET, PUT, DELETE a single portfolio case study

export async function onRequestGet(context) {
  const { params, env } = context;
  const idOrSlug = params.id;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const isNumeric = /^\d+$/.test(idOrSlug);
    const query = isNumeric
      ? "SELECT * FROM portfolio WHERE id = ?"
      : "SELECT * FROM portfolio WHERE slug = ?";

    const item = await db.prepare(query).bind(isNumeric ? Number(idOrSlug) : idOrSlug).first();

    if (!item || (!context.data?.user && !item.is_published)) {
      return jsonResponse({ error: "Portfolio entry not found" }, 404);
    }

    const formatted = {
      ...item,
      stats: safeJSONParse(item.stats_json, []),
      gallery: safeJSONParse(item.gallery_json, []),
      related_products: safeJSONParse(item.related_products_json, []),
    };

    return jsonResponse({ data: formatted });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { params, request, env } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const body = await request.json();
    const {
      title,
      slug,
      category,
      client_name,
      description,
      stats,
      gallery,
      client_quote,
      client_author,
      related_products,
      is_featured,
      is_published,
    } = body;

    const existing = await db.prepare("SELECT id FROM portfolio WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Portfolio item not found" }, 404);
    }

    await db
      .prepare(
        `UPDATE portfolio SET
          title = COALESCE(?, title),
          slug = COALESCE(?, slug),
          category = COALESCE(?, category),
          client_name = COALESCE(?, client_name),
          description = COALESCE(?, description),
          stats_json = COALESCE(?, stats_json),
          gallery_json = COALESCE(?, gallery_json),
          client_quote = COALESCE(?, client_quote),
          client_author = COALESCE(?, client_author),
          related_products_json = COALESCE(?, related_products_json),
          is_featured = COALESCE(?, is_featured),
          is_published = COALESCE(?, is_published),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`
      )
      .bind(
        title !== undefined ? title : null,
        slug !== undefined ? slug : null,
        category !== undefined ? category : null,
        client_name !== undefined ? client_name : null,
        description !== undefined ? description : null,
        stats !== undefined ? JSON.stringify(stats) : null,
        gallery !== undefined ? JSON.stringify(gallery) : null,
        client_quote !== undefined ? client_quote : null,
        client_author !== undefined ? client_author : null,
        related_products !== undefined ? JSON.stringify(related_products) : null,
        is_featured !== undefined ? (is_featured ? 1 : 0) : null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      )
      .run();

    return jsonResponse({ success: true, message: "Portfolio item updated" });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestDelete(context) {
  const { params, env } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    await db.prepare("DELETE FROM portfolio WHERE id = ?").bind(id).run();
    return jsonResponse({ success: true, message: "Portfolio entry deleted" });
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

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
