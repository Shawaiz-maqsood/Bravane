// Cloudflare Pages Function: /api/testimonials
// GET: List all testimonials (with featured filter)
// POST: Create a new testimonial (Protected)

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database binding not found" }, 500);

  try {
    const url = new URL(request.url);
    const featuredOnly = url.searchParams.get("featured") === "true";

    let query = "SELECT * FROM testimonials WHERE 1=1";
    if (!context.data?.user) query += ' AND is_active = 1';
    if (featuredOnly) {
      query += " AND is_featured = 1";
    }
    query += " ORDER BY order_index ASC, created_at DESC";

    const { results } = await db.prepare(query).all();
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
      client_name,
      brand_name = "",
      country = "",
      product_type = "",
      testimonial_type = "quote",
      quote_text = "",
      video_url = "",
      image_url = "",
      rating = 5,
      is_featured = 0,
      order_index = 0,
    } = body;

    if (!client_name) {
      return jsonResponse({ error: "Client name is required" }, 400);
    }

    const res = await db
      .prepare(
        `INSERT INTO testimonials (client_name, brand_name, country, product_type, testimonial_type, quote_text, video_url, image_url, rating, is_featured, order_index)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        client_name,
        brand_name,
        country,
        product_type,
        testimonial_type,
        quote_text,
        video_url,
        image_url,
        Number(rating) || 5,
        is_featured ? 1 : 0,
        Number(order_index) || 0
      )
      .run();

    return jsonResponse({
      success: true,
      id: res.meta.last_row_id,
      message: "Testimonial created successfully",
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
