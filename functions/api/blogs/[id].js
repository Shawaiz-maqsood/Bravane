// Cloudflare Pages Function: /api/blogs/[id]
// GET, PUT (Update), DELETE a single blog post

export async function onRequestGet(context) {
  const { params, env } = context;
  const idOrSlug = params.id;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    let blog;
    if (isNaN(Number(idOrSlug))) {
      blog = await db.prepare("SELECT * FROM blogs WHERE slug = ?").bind(idOrSlug).first();
    } else {
      blog = await db.prepare("SELECT * FROM blogs WHERE id = ?").bind(Number(idOrSlug)).first();
    }

    if (!blog || (!context.data?.user && !blog.is_published)) {
      return jsonResponse({ error: "Article not found" }, 404);
    }

    return jsonResponse({
      success: true,
      data: {
        ...blog,
        tags: safeParseJSON(blog.tags_json, []),
        is_published: Boolean(blog.is_published),
      },
    });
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
    const {
      title,
      slug,
      excerpt,
      content,
      cover_image,
      category,
      author,
      read_time,
      tags,
      is_published,
    } = body;

    const existing = await db.prepare("SELECT * FROM blogs WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Article not found" }, 404);
    }

    if (slug !== undefined && slug && slug !== existing.slug) {
      await db.prepare("INSERT OR REPLACE INTO content_tombstones (kind, slug) VALUES ('blogs', ?)").bind(existing.slug).run().catch(()=>{});
    }

    await db
      .prepare(
        `UPDATE blogs SET
          title = COALESCE(?, title),
          slug = COALESCE(?, slug),
          excerpt = COALESCE(?, excerpt),
          content = COALESCE(?, content),
          cover_image = COALESCE(?, cover_image),
          category = COALESCE(?, category),
          author = COALESCE(?, author),
          read_time = COALESCE(?, read_time),
          tags_json = COALESCE(?, tags_json),
          is_published = COALESCE(?, is_published),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`
      )
      .bind(
        title ?? null,
        slug ?? null,
        excerpt ?? null,
        content ?? null,
        cover_image ?? null,
        category ?? null,
        author ?? null,
        read_time ?? null,
        tags !== undefined ? JSON.stringify(tags) : null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      )
      .run();

    return jsonResponse({ success: true, message: "Article updated successfully" });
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
    const existing = await db.prepare("SELECT slug FROM blogs WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Article not found" }, 404);
    }
    await db.prepare("INSERT OR REPLACE INTO content_tombstones (kind, slug) VALUES ('blogs', ?)").bind(existing.slug).run().catch(()=>{});

    const result = await db.prepare("DELETE FROM blogs WHERE id = ?").bind(id).run();
    if (result.meta?.changes === 0) {
      return jsonResponse({ error: "Article not found" }, 404);
    }
    return jsonResponse({ success: true, message: "Article deleted successfully" });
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
