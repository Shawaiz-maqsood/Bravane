// Cloudflare Pages Function: /api/media
// GET: List all media assets
// POST: Upload media (Stores in Cloudflare R2 if configured, or registers URL in D1)

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 30, 1), 100);
    const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
    const offset = (page - 1) * limit;
    const search = url.searchParams.get("q");

    let countQuery = "SELECT COUNT(*) as total FROM media";
    let dataQuery = "SELECT id, filename, file_url, file_size, mime_type, alt_text, created_at FROM media";
    const params = [];

    if (search) {
      countQuery += " WHERE filename LIKE ? OR alt_text LIKE ?";
      dataQuery += " WHERE filename LIKE ? OR alt_text LIKE ?";
      const term = `%${search}%`;
      params.push(term, term);
    }

    dataQuery += " ORDER BY id DESC LIMIT ? OFFSET ?";
    const dataParams = [...params, limit, offset];

    const totalRes = params.length ? await db.prepare(countQuery).bind(...params).first() : await db.prepare(countQuery).first();
    const total = totalRes?.total || 0;

    const { results } = await db.prepare(dataQuery).bind(...dataParams).all();
    return jsonResponse({
      success: true,
      total,
      page,
      limit,
      count: results ? results.length : 0,
      data: results || []
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;
  const r2 = env.MEDIA;

  if (!db) return jsonResponse({ error: "D1 database not bound. Cannot persist media." }, 500);

  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const altText = formData.get("alt_text") || "";

      if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
        return jsonResponse({ error: "No valid file uploaded" }, 400);
      }

      const mimeType = (file.type || "").toLowerCase().trim();
      const allowedMimes = new Set([
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/svg+xml",
        "image/avif",
        "application/pdf"
      ]);

      if (!allowedMimes.has(mimeType)) {
        return jsonResponse({
          error: "Invalid file type. Allowed formats: JPEG, PNG, WebP, GIF, SVG, AVIF, PDF."
        }, 400);
      }

      if (file.size <= 0) {
        return jsonResponse({ error: "Uploaded file is empty." }, 400);
      }

      const hasR2 = Boolean(r2 && typeof r2.put === "function");
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
      const uniqueKey = `${Date.now()}-${safeName}`;

      let fileUrl = "";

      if (hasR2) {
        if (file.size > 25 * 1024 * 1024) {
          return jsonResponse({ error: "File exceeds 25MB maximum upload limit." }, 400);
        }
        const bodyBuf = await file.arrayBuffer();
        await r2.put(uniqueKey, bodyBuf, {
          httpMetadata: { contentType: mimeType }
        });
        fileUrl = `/api/media/file?key=${encodeURIComponent(uniqueKey)}`;
      } else {
        // Durable fallback without R2: store base64 Data URL in D1 (capped at 2MB to protect database performance)
        if (file.size > 2 * 1024 * 1024) {
          return jsonResponse({
            error: "Cloudflare R2 bucket is not configured. Direct database storage is limited to 2MB per file."
          }, 400);
        }
        const arrayBuf = await file.arrayBuffer();
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuf)));
        fileUrl = `data:${mimeType};base64,${base64}`;
      }

      const result = await db
        .prepare(
          "INSERT INTO media (filename, file_url, file_size, mime_type, alt_text) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(safeName, fileUrl, file.size, mimeType, altText)
        .run();

      return jsonResponse(
        {
          success: true,
          message: "File uploaded successfully",
          id: result.meta?.last_row_id,
          url: fileUrl,
          filename: safeName
        },
        201
      );
    } else {
      // JSON registration of existing or external image URL
      const { filename, file_url, file_size = 0, mime_type = "image/jpeg", alt_text = "" } =
        await request.json();

      if (!file_url || !filename) {
        return jsonResponse({ error: "Filename and file_url are required" }, 400);
      }

      const urlStr = String(file_url).trim();
      const isAllowedUrl =
        urlStr.startsWith("https://") ||
        urlStr.startsWith("http://") ||
        urlStr.startsWith("/assets/") ||
        urlStr.startsWith("assets/") ||
        urlStr.startsWith("/api/media/") ||
        urlStr.startsWith("data:image/") ||
        urlStr.startsWith("data:application/pdf");

      if (!isAllowedUrl) {
        return jsonResponse({ error: "Invalid or unsafe file_url scheme." }, 400);
      }

      const safeName = String(filename).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);

      const result = await db
        .prepare(
          "INSERT INTO media (filename, file_url, file_size, mime_type, alt_text) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(safeName, urlStr, Number(file_size) || 0, mime_type, alt_text)
        .run();

      return jsonResponse(
        { success: true, id: result.meta?.last_row_id, url: urlStr },
        201
      );
    }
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
