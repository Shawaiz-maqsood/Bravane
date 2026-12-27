// Cloudflare Pages Function: /api/testimonials/[id]
// GET, PUT, DELETE a single testimonial

export async function onRequestGet(context) {
  const { params, env } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const item = await db.prepare("SELECT * FROM testimonials WHERE id = ?").bind(id).first();
    if (!item || (!context.data?.user && !item.is_active)) return jsonResponse({ error: "Testimonial not found" }, 404);
    return jsonResponse({ data: item });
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
      client_name,
      brand_name,
      country,
      product_type,
      testimonial_type,
      quote_text,
      video_url,
      image_url,
      rating,
      is_featured,
      order_index,
    } = body;

    await db
      .prepare(
        `UPDATE testimonials SET
          client_name = COALESCE(?, client_name),
          brand_name = COALESCE(?, brand_name),
          country = COALESCE(?, country),
          product_type = COALESCE(?, product_type),
          testimonial_type = COALESCE(?, testimonial_type),
          quote_text = COALESCE(?, quote_text),
          video_url = COALESCE(?, video_url),
          image_url = COALESCE(?, image_url),
          rating = COALESCE(?, rating),
          is_featured = COALESCE(?, is_featured),
          order_index = COALESCE(?, order_index)
        WHERE id = ?`
      )
      .bind(
        client_name !== undefined ? client_name : null,
        brand_name !== undefined ? brand_name : null,
        country !== undefined ? country : null,
        product_type !== undefined ? product_type : null,
        testimonial_type !== undefined ? testimonial_type : null,
        quote_text !== undefined ? quote_text : null,
        video_url !== undefined ? video_url : null,
        image_url !== undefined ? image_url : null,
        rating !== undefined ? Number(rating) : null,
        is_featured !== undefined ? (is_featured ? 1 : 0) : null,
        order_index !== undefined ? Number(order_index) : null,
        id
      )
      .run();

    return jsonResponse({ success: true, message: "Testimonial updated" });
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
    await db.prepare("DELETE FROM testimonials WHERE id = ?").bind(id).run();
    return jsonResponse({ success: true, message: "Testimonial deleted" });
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
