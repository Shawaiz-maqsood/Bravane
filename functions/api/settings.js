// Cloudflare Pages Function: /api/settings
// GET: Retrieve all site settings and page configuration
// PUT: Update settings key-value entries (Protected)

let cachedSettings = null;
let lastSettingsFetch = 0;
const SETTINGS_CACHE_TTL_MS = 10 * 1000; // 10s short cache

export async function onRequestGet(context) {
  const { env } = context;
  const db = env.DB || env.apparel_db;

  const now = Date.now();
  if (false && cachedSettings && (now - lastSettingsFetch) < SETTINGS_CACHE_TTL_MS) {
    return jsonResponse({ success: true, data: cachedSettings }, 200, {
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
  }

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const { results } = await db.prepare("SELECT key, value_json FROM site_settings").all();
    const settings = {};
    (results || []).forEach((row) => {
      try {
        settings[row.key] = JSON.parse(row.value_json);
      } catch {
        settings[row.key] = row.value_json;
      }
    });

    cachedSettings = settings;
    lastSettingsFetch = now;

    const publicKeys = ['contact_email','whatsapp_number','moq_default','order_intake_paused','site_paused'];
    const visible = context.data?.user?.role === 'admin' ? settings : Object.fromEntries(Object.entries(settings).filter(([key])=>publicKeys.includes(key)));
    return jsonResponse({ success: true, data: visible }, 200, {
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const body = await request.json();
    const { key, value } = body;

    if (!key) {
      return jsonResponse({ error: "Setting key is required" }, 400);
    }

    const valueJson = typeof value === "string" ? value : JSON.stringify(value);

    await db
      .prepare(
        `INSERT INTO site_settings (key, value_json, updated_at) 
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = CURRENT_TIMESTAMP`
      )
      .bind(key, valueJson)
      .run();

    // Invalidate in-memory cache
    cachedSettings = null;
    lastSettingsFetch = 0;

    return jsonResponse({ success: true, message: `Setting '${key}' updated successfully` }, 200, {
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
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
