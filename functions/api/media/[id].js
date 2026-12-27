// Cloudflare Pages Function: /api/media/[id]
// DELETE a media asset record

export async function onRequestDelete(context) {
  const { params, env } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;
  const r2 = env.MEDIA;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const file = await db.prepare("SELECT * FROM media WHERE id = ?").bind(id).first();
    if (!file) {
      return jsonResponse({ error: "Media file not found" }, 404);
    }

    // If R2 is bound and file is stored there, remove from bucket
    if (r2 && typeof r2.delete === 'function') {
      let r2Key = null;
      if (file.file_url.includes('/api/media/file?key=')) {
        try {
          const u = new URL(file.file_url, 'https://dummy.invalid');
          r2Key = u.searchParams.get('key');
        } catch (_) {}
      } else if (file.file_url.includes('/cdn-cgi/media/')) {
        r2Key = file.file_url.split('/').pop();
      } else if (file.file_url.startsWith('r2:')) {
        r2Key = file.file_url.slice(3);
      }
      if (r2Key) {
        try {
          await r2.delete(decodeURIComponent(r2Key));
        } catch (e) {
          console.warn("R2 deletion error:", e);
        }
      }
    }

    await db.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
    return jsonResponse({ success: true, message: "Media deleted successfully" });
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
