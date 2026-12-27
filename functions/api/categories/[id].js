// Cloudflare Pages Function: /api/categories/[id]
// GET, PUT, DELETE a single category

export async function onRequestGet(context) {
  const { params, env } = context;
  const db = env.DB || env.apparel_db;
  const { id } = params;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const isNumeric = /^\d+$/.test(id);
    const query = isNumeric
      ? "SELECT id, slug, name, description, image_url, order_index, COALESCE(is_active, 1) as is_active FROM categories WHERE id = ? LIMIT 1"
      : "SELECT id, slug, name, description, image_url, order_index, COALESCE(is_active, 1) as is_active FROM categories WHERE slug = ? LIMIT 1";

    const category = await db.prepare(query).bind(id).first();

    if (!category || (!context.data?.user && !category.is_active)) {
      return jsonResponse({ error: "Category not found" }, 404);
    }

    return jsonResponse({ success: true, data: category });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { params, request, env } = context;
  const db = env.DB || env.apparel_db;
  const { id } = params;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const data = await request.json();
    const { name, slug, description = "", image_url = "", order_index = 0, is_active } = data;

    if (!name) {
      return jsonResponse({ error: "Category name is required" }, 400);
    }

    const finalSlug = (slug || name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const existing = await db.prepare("SELECT * FROM categories WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Category not found" }, 404);
    }

    const activeVal = is_active !== undefined ? (is_active ? 1 : 0) : (existing.is_active ?? 1);

    await db
      .prepare(
        "UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, order_index = ?, is_active = ? WHERE id = ?"
      )
      .bind(name, finalSlug, description, image_url, order_index, activeVal, id)
      .run();

    return jsonResponse({ success: true, message: "Category updated successfully" });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestDelete(context) {
  const { params, env } = context;
  const db = env.DB || env.apparel_db;
  const { id } = params;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const category = await db.prepare("SELECT id, name, slug FROM categories WHERE id = ?").bind(id).first();
    if (!category) {
      return jsonResponse({ error: "Category not found" }, 404);
    }

    // Check if products reference this category
    const prodCount = await db.prepare("SELECT COUNT(*) as cnt FROM products WHERE category_id = ? OR LOWER(category) = LOWER(?)").bind(category.id, category.slug).first();
    if (prodCount && prodCount.cnt > 0) {
      return jsonResponse({
        error: `Cannot delete category "${category.name}" because ${prodCount.cnt} products are currently assigned to it. Please reassign products first or mark the category inactive.`
      }, 409);
    }

    await db.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
    return jsonResponse({ success: true, message: "Category deleted successfully" });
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
