// Cloudflare Pages Function: /api/faqs
// GET: List FAQs (optionally filtered by assigned_page or category)
// POST: Create a new FAQ (Protected)

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database binding not found" }, 500);

  try {
    const url = new URL(request.url);
    const page = url.searchParams.get("page");
    const activeOnly = !(context.data?.user && url.searchParams.get("all") === "true");

    let query = "SELECT * FROM faqs WHERE 1=1";
    const params = [];

    if (activeOnly) {
      query += " AND is_active = 1";
    }

    if (page && page !== "all") {
      query += " AND (assigned_page = ? OR assigned_page = 'global')";
      params.push(page);
    }

    query += " ORDER BY order_index ASC, id ASC";

    const stmt = db.prepare(query);
    const { results } = params.length ? await stmt.bind(...params).all() : await stmt.all();

    return jsonResponse({ data: results || [] });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database binding not found" }, 500);

  try {
    const body = await request.json();
    const {
      question,
      answer,
      category = "General",
      assigned_page = "global",
      order_index = 0,
      is_active = 1,
    } = body;

    if (!question || !answer) {
      return jsonResponse({ error: "Question and answer are required" }, 400);
    }

    const res = await db
      .prepare(
        `INSERT INTO faqs (question, answer, category, assigned_page, order_index, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        question,
        answer,
        category,
        assigned_page,
        Number(order_index) || 0,
        is_active ? 1 : 0
      )
      .run();

    return jsonResponse({
      success: true,
      id: res.meta.last_row_id,
      message: "FAQ created successfully",
    });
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
