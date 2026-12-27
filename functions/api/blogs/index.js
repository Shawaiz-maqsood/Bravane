// Cloudflare Pages Function: /api/blogs
// GET: List blog posts (with pagination / published filter)
// POST: Create a new blog post (Protected)

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const url = new URL(request.url);
    const publishedOnly = !(context.data?.user && url.searchParams.get("all") === "true");
    const category = url.searchParams.get("category");
    const search = url.searchParams.get("q");

    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 20, 1), 50);
    const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
    const offset = (page - 1) * limit;

    let countQuery = "SELECT COUNT(*) as total FROM blogs WHERE 1=1";
    let query = "SELECT id, slug, title, excerpt, category, author, read_time, cover_image, tags_json, is_published, published_at, created_at FROM blogs WHERE 1=1";
    const params = [];

    if (publishedOnly) {
      countQuery += " AND is_published = 1";
      query += " AND is_published = 1";
    }

    if (category) {
      countQuery += " AND LOWER(category) = LOWER(?)";
      query += " AND LOWER(category) = LOWER(?)";
      params.push(category);
    }

    if (search) {
      countQuery += " AND (title LIKE ? OR excerpt LIKE ? OR content LIKE ?)";
      query += " AND (title LIKE ? OR excerpt LIKE ? OR content LIKE ?)";
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    query += " ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?";
    const dataParams = [...params, limit, offset];

    const totalRes = params.length ? await db.prepare(countQuery).bind(...params).first() : await db.prepare(countQuery).first();
    const total = totalRes?.total || 0;

    const stmt = db.prepare(query).bind(...dataParams);
    const { results } = await stmt.all();

    const parsedBlogs = (results || []).map((b) => ({
      ...b,
      tags: safeParseJSON(b.tags_json, []),
      is_published: Boolean(b.is_published),
    }));

    return jsonResponse({ success: true, total, page, limit, count: parsedBlogs.length, data: parsedBlogs });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const body = await request.json();
    const {
      title,
      slug,
      excerpt = "",
      content,
      cover_image = "",
      category = "Manufacturing",
      author = "Araiz Maqsood",
      read_time = "5 min read",
      tags = [],
      is_published = true,
    } = body;

    if (!title || !content) {
      return jsonResponse({ error: "Title and content are required" }, 400);
    }

    const finalSlug = (slug || title)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const result = await db
      .prepare(
        `INSERT INTO blogs (slug, title, excerpt, content, cover_image, category, author, read_time, tags_json, is_published, published_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
      )
      .bind(
        finalSlug,
        title,
        excerpt,
        content,
        cover_image,
        category,
        author,
        read_time,
        JSON.stringify(tags),
        is_published ? 1 : 0
      )
      .run();

    return jsonResponse(
      {
        success: true,
        message: "Blog post published successfully",
        id: result.meta?.last_row_id,
        slug: finalSlug,
      },
      201
    );
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

function safeParseJSON(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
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
