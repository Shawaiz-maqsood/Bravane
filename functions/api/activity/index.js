// Cloudflare Pages Function: /api/activity
// GET: List recent activity logs
// POST: Record a new activity log event

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database binding not found" }, 500);

  try {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit")) || 50;

    const { results } = await db
      .prepare("SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT ?")
      .bind(limit)
      .all();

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
    const user = context.data?.user || { name: "System Administrator", email: "admin@example.com" };
    const body = await request.json();
    const { action, target_type, target_id = "", details = "" } = body;

    if (!action || !target_type) {
      return jsonResponse({ error: "Action and target_type are required" }, 400);
    }

    await db
      .prepare(
        `INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        user.name || user.email || "Administrator",
        user.email || "admin@example.com",
        action,
        target_type,
        String(target_id),
        details
      )
      .run();

    return jsonResponse({ success: true });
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
