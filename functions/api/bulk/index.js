// Cloudflare Pages Function: /api/bulk
// POST: Process batch actions on products or inquiries

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database binding not found" }, 500);

  try {
    const body = await request.json();
    const { action, target, ids = [], payload = {} } = body;

    if (!action || !target || !Array.isArray(ids) || ids.length === 0) {
      return jsonResponse({ error: "Action, target, and a non-empty list of IDs are required" }, 400);
    }

    const placeholders = ids.map(() => "?").join(",");

    if (target === "products") {
      switch (action) {
        case "delete": {
          await db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`).bind(...ids).run();
          return jsonResponse({ success: true, message: `Deleted ${ids.length} products` });
        }
        case "set_category": {
          if (!payload.category) return jsonResponse({ error: "Category is required for reassignment" }, 400);
          await db
            .prepare(`UPDATE products SET category = ?, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`)
            .bind(payload.category, ...ids)
            .run();
          return jsonResponse({ success: true, message: `Reassigned ${ids.length} products to ${payload.category}` });
        }
        case "set_status": {
          const isActive = payload.is_active ? 1 : 0;
          await db
            .prepare(`UPDATE products SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`)
            .bind(isActive, ...ids)
            .run();
          return jsonResponse({ success: true, message: `Updated status for ${ids.length} products` });
        }
        default:
          return jsonResponse({ error: `Unknown bulk action: ${action}` }, 400);
      }
    } else if (target === "inquiries") {
      switch (action) {
        case "delete": {
          await db.prepare(`UPDATE inquiries SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`).bind(...ids).run();
          return jsonResponse({ success: true, message: `Deleted ${ids.length} inquiries` });
        }
        case "set_status": {
          if (!payload.status) return jsonResponse({ error: "Status is required" }, 400);
          await db
            .prepare(`UPDATE inquiries SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`)
            .bind(payload.status, ...ids)
            .run();
          return jsonResponse({ success: true, message: `Updated status for ${ids.length} inquiries` });
        }
        default:
          return jsonResponse({ error: `Unknown bulk action: ${action}` }, 400);
      }
    }

    return jsonResponse({ error: "Unsupported target" }, 400);
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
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
