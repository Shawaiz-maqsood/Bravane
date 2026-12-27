// Cloudflare Pages Function: /api/faqs/[id]
// GET, PUT, DELETE a single FAQ

export async function onRequestGet(context) {
  const { params, env } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const item = await db.prepare("SELECT * FROM faqs WHERE id = ?").bind(id).first();
    if (!item || (!context.data?.user && !item.is_active)) return jsonResponse({ error: "FAQ not found" }, 404);
    return jsonResponse({ data: item });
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
    const { question, answer, category, assigned_page, order_index, is_active } = body;

    await db
      .prepare(
        `UPDATE faqs SET
          question = COALESCE(?, question),
          answer = COALESCE(?, answer),
          category = COALESCE(?, category),
          assigned_page = COALESCE(?, assigned_page),
          order_index = COALESCE(?, order_index),
          is_active = COALESCE(?, is_active)
        WHERE id = ?`
      )
      .bind(
        question !== undefined ? question : null,
        answer !== undefined ? answer : null,
        category !== undefined ? category : null,
        assigned_page !== undefined ? assigned_page : null,
        order_index !== undefined ? Number(order_index) : null,
        is_active !== undefined ? (is_active ? 1 : 0) : null,
        id
      )
      .run();

    return jsonResponse({ success: true, message: "FAQ updated" });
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
    await db.prepare("DELETE FROM faqs WHERE id = ?").bind(id).run();
    return jsonResponse({ success: true, message: "FAQ deleted" });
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
