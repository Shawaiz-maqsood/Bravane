// Cloudflare Pages Function: /api/products/[id]
// GET, PUT (Update), DELETE a single product with full gallery & image sync

export async function onRequestGet(context) {
  const { params, env } = context;
  const idOrSlug = params.id;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    let product;
    const clean = decodeURIComponent(String(idOrSlug)).toLowerCase().trim();
    const num = /^\d+$/.test(clean) ? Number(clean) : -1;
    product = await db.prepare('SELECT * FROM products WHERE LOWER(slug) = ? OR id = ? LIMIT 1').bind(clean,num).first();

    if (!product || (!context.data?.user && !product.is_active)) {
      return jsonResponse({ error: "Product not found" }, 404);
    }

    // Query product_images table if exists
    let images = [];
    try {
      const imgRes = await db
        .prepare("SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC")
        .bind(product.id)
        .all();
      if (imgRes && imgRes.results && imgRes.results.length > 0) {
        images = imgRes.results.map((img) => ({
          id: img.id,
          url: img.image_url,
          alt_text: img.alt_text || "",
          sort_order: img.sort_order || 0,
          is_primary: Boolean(img.is_primary),
        }));
      }
    } catch (_) {}

    // Fallback if product_images was empty
    if (!images.length) {
      const rawGallery = safeParseJSON(product.gallery_json, []);
      if (Array.isArray(rawGallery) && rawGallery.length > 0) {
        images = rawGallery.map((item, idx) => {
          if (typeof item === "string") {
            return { id: idx + 1, url: item, alt_text: `${product.name} - View ${idx + 1}`, sort_order: idx, is_primary: idx === 0 };
          }
          return {
            id: item.id || idx + 1,
            url: item.url || item.image_url || "",
            alt_text: item.alt_text || `${product.name} - View ${idx + 1}`,
            sort_order: item.sort_order ?? idx,
            is_primary: Boolean(item.is_primary ?? (idx === 0)),
          };
        });
      } else if (product.image_url) {
        images = [{ id: 1, url: product.image_url, alt_text: `${product.name} - Primary View`, sort_order: 0, is_primary: true }];
      }
    }

    const primaryImg = images.find((i) => i.is_primary) || images[0];
    const primaryUrl = primaryImg?.url || product.image_url || "assets/Streetwear/Hoodies/hoodie.jpg";

    return jsonResponse({
      success: true,
      data: {
        ...product,
        image_url: primaryUrl,
        specs: safeParseJSON(product.specs_json, {}),
        gallery: images.map((i) => i.url),
        images: images,
        image_count: images.length,
        is_featured: Boolean(product.is_featured),
        is_active: Boolean(product.is_active),
      },
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { params, request, env, data } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  // RBAC Authorization check
  const userRole = data?.user?.role;
  if (userRole && !["admin", "superadmin", "content_manager", "editor"].includes(userRole)) {
    return jsonResponse({ error: "Forbidden: You do not have permissions to edit products." }, 403);
  }

  try {
    const body = await request.json();
    const {
      name,
      category,
      slug,
      short_desc,
      description,
      specs,
      moq,
      lead_time,
      price_tier,
      image_url,
      gallery,
      images,
      is_featured,
      is_active,
    } = body;

    if (slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return jsonResponse({error:'Invalid slug'},400);
    const existing = await db.prepare("SELECT * FROM products WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Product not found" }, 404);
    }

    let finalPrimaryUrl = image_url;
    let galleryUrls = null;

    // Synchronize gallery and product_images table
    const incomingImages = Array.isArray(images) && images.length > 0
      ? images
      : (Array.isArray(gallery) ? gallery : null);

    if (incomingImages !== null) {
      const normalizedImages = incomingImages.map((img, idx) => {
        if (typeof img === "string") {
          return {
            url: img,
            alt_text: `${name || existing.name} - View ${idx + 1}`,
            sort_order: idx,
            is_primary: idx === 0,
          };
        }
        return {
          url: img.url || img.image_url || "",
          alt_text: img.alt_text || `${name || existing.name} - View ${idx + 1}`,
          sort_order: img.sort_order ?? idx,
          is_primary: Boolean(img.is_primary ?? (idx === 0)),
        };
      }).filter(img => Boolean(img.url));

      if (normalizedImages.length > 0 && !normalizedImages.some(img => img.is_primary)) {
        normalizedImages[0].is_primary = true;
      }

      const primary = normalizedImages.find(img => img.is_primary) || normalizedImages[0];
      finalPrimaryUrl = primary?.url || finalPrimaryUrl || existing.image_url;
      galleryUrls = normalizedImages.map(img => img.url);

      try {
        await db.prepare("DELETE FROM product_images WHERE product_id = ?").bind(id).run();
        if (normalizedImages.length > 0) {
          const stmt = db.prepare(
            "INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)"
          );
          const batch = normalizedImages.map((img, idx) =>
            stmt.bind(id, img.url, img.alt_text || "", img.sort_order ?? idx, img.is_primary ? 1 : 0)
          );
          await db.batch(batch);
        }
      } catch (imgErr) {
        console.warn("Could not sync product_images table:", imgErr);
      }
    }

    if (slug !== undefined && slug && slug !== existing.slug) {
      await db.prepare("INSERT OR REPLACE INTO content_tombstones (kind, slug) VALUES ('products', ?)").bind(existing.slug).run().catch(()=>{});
    }

    await db
      .prepare(
        `UPDATE products SET
          name = COALESCE(?, name),
          category = COALESCE(?, category),
          slug = COALESCE(?, slug),
          short_desc = COALESCE(?, short_desc),
          description = COALESCE(?, description),
          specs_json = COALESCE(?, specs_json),
          size_chart_json = COALESCE(?, size_chart_json),
          faqs_json = COALESCE(?, faqs_json),
          moq = COALESCE(?, moq),
          lead_time = COALESCE(?, lead_time),
          price_tier = COALESCE(?, price_tier),
          image_url = COALESCE(?, image_url),
          gallery_json = COALESCE(?, gallery_json),
          is_featured = COALESCE(?, is_featured),
          is_active = COALESCE(?, is_active),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`
      )
      .bind(
        name ?? null,
        category ?? null,
        slug ?? null,
        short_desc ?? null,
        description ?? null,
        specs !== undefined ? JSON.stringify(specs) : null,
        body.size_chart !== undefined ? JSON.stringify(body.size_chart) : null,
        body.faqs !== undefined ? JSON.stringify(body.faqs) : null,
        moq ?? null,
        lead_time ?? null,
        price_tier ?? null,
        finalPrimaryUrl ?? null,
        galleryUrls !== null ? JSON.stringify(galleryUrls) : null,
        is_featured !== undefined ? (is_featured ? 1 : 0) : null,
        is_active !== undefined ? (is_active ? 1 : 0) : null,
        id
      )
      .run();

    return jsonResponse({
      success: true,
      message: "Product updated successfully with gallery",
      primary_image: finalPrimaryUrl,
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestDelete(context) {
  const { params, env, data } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  // RBAC Authorization check
  const userRole = data?.user?.role;
  if (userRole && !["admin", "superadmin", "content_manager", "editor"].includes(userRole)) {
    return jsonResponse({ error: "Forbidden: You do not have permissions to delete products." }, 403);
  }

  try {
    const existing = await db.prepare("SELECT slug FROM products WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Product not found" }, 404);
    }
    await db.prepare("INSERT OR REPLACE INTO content_tombstones (kind, slug) VALUES ('products', ?)").bind(existing.slug).run().catch(()=>{});

    try {
      await db.prepare("DELETE FROM product_images WHERE product_id = ?").bind(id).run();
    } catch (_) {}

    const result = await db.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
    if (result.meta?.changes === 0) {
      return jsonResponse({ error: "Product not found" }, 404);
    }
    return jsonResponse({ success: true, message: "Product deleted successfully" });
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
