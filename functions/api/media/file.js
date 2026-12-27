// Cloudflare Pages Function: /api/media/file
// Public media file retrieval endpoint for images stored in R2 or D1 database fallback

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const key = url.searchParams.get('key');
  const id = url.searchParams.get('id');

  if (!key && !id) {
    return new Response(JSON.stringify({ error: "Parameter 'key' or 'id' required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const r2 = env.MEDIA;
  const db = env.DB || env.apparel_db;

  // 1. If key is provided and R2 is bound, try fetching directly from R2
  if (key && r2 && typeof r2.get === 'function') {
    try {
      const object = await r2.get(key);
      if (object) {
        const contentType = object.httpMetadata?.contentType || 'application/octet-stream';
        return new Response(object.body, {
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff'
          }
        });
      }
    } catch (r2Err) {
      console.warn("R2 retrieval error for key:", key, r2Err);
    }
  }

  // 2. Query D1 database by id or key
  if (db) {
    try {
      let row = null;
      if (id) {
        row = await db.prepare("SELECT filename, file_url, mime_type FROM media WHERE id = ?").bind(Number(id)).first();
      } else if (key) {
        row = await db.prepare("SELECT filename, file_url, mime_type FROM media WHERE filename = ? OR file_url LIKE ? LIMIT 1").bind(key, `%${key}%`).first();
      }

      if (row && row.file_url) {
        // If stored as base64 data URL
        if (row.file_url.startsWith('data:')) {
          return serveDataUrl(row.file_url, row.mime_type);
        }

        // If file_url references R2 key that we didn't find or external URL
        if (row.file_url.startsWith('http://') || row.file_url.startsWith('https://')) {
          return Response.redirect(row.file_url, 302);
        }

        if (row.file_url.startsWith('/assets/') || row.file_url.startsWith('assets/')) {
          const redirectPath = row.file_url.startsWith('/') ? row.file_url : '/' + row.file_url;
          return Response.redirect(new URL(redirectPath, url.origin).toString(), 302);
        }
      }
    } catch (dbErr) {
      console.warn("D1 retrieval error:", dbErr);
    }
  }

  return new Response("Media not found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex"
    }
  });
}

function serveDataUrl(dataUrl, fallbackMime = 'image/jpeg') {
  const match = dataUrl.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (!match) {
    return new Response("Invalid image data", { status: 400 });
  }
  const mime = match[1] || fallbackMime;
  const binary = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
  return new Response(binary, {
    headers: {
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
