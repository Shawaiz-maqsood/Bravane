// Cloudflare Pages Function: /api/site-state
// Returns public site availability and maintenance status from D1 Database
// Ensures Cache-Control headers prevent stale browser/CDN maintenance screens

export async function onRequestGet(context) {
  const { env } = context;
  const db = env.DB || env.apparel_db;

  let sitePaused = false;
  let orderIntakePaused = true;
  let brandName = "Bravane Industry";

  if (db) {
    try {
      const { results } = await db
        .prepare("SELECT key, value_json FROM site_settings WHERE key IN ('site_paused', 'order_intake_paused', 'general')")
        .all();

      (results || []).forEach((row) => {
        let val;
        try {
          val = JSON.parse(row.value_json);
        } catch (_) {
          val = row.value_json;
        }

        if (row.key === "site_paused") {
          sitePaused = val === true || val === "true";
        } else if (row.key === "order_intake_paused") {
          if (val === false || (typeof val === "string" && val.trim().toLowerCase() === "false")) {
            orderIntakePaused = false;
          } else {
            orderIntakePaused = true;
          }
        } else if (row.key === "general" && typeof val === "object") {
          brandName = val.brand_name || brandName;
        }
      });
    } catch (e) {
      console.warn("Failed to fetch site-state from D1:", e);
    }
  }

  return new Response(
    JSON.stringify({
      success: true,
      site_paused: sitePaused,
      order_intake_paused: orderIntakePaused,
      brand_name: brandName,
      timestamp: new Date().toISOString()
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Pragma": "no-cache"
      }
    }
  );
}
