// Cloudflare Pages Function: /api/products
// GET: List all products (with category filter, search, & gallery count)
// POST: Create a new product with full multi-image gallery support (Protected)

export async function onRequestGet(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  if (!db) {
    return jsonResponse({ error: "D1 database binding not found" }, 500);
  }

  try {
    const url = new URL(request.url);
    const category = url.searchParams.get("category");
    const activeOnly = !(context.data?.user && url.searchParams.get("all") === "true");
    const featured = url.searchParams.get("featured") === "true";
    const search = url.searchParams.get("q");

    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 100);
    const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
    const offset = (page - 1) * limit;

    let countQuery = "SELECT COUNT(*) as total FROM products WHERE 1=1";
    let query = "SELECT id, slug, name, category, short_desc, description, specs_json, size_chart_json, faqs_json, moq, lead_time, price_tier, image_url, gallery_json, is_featured, is_active, created_at, updated_at FROM products WHERE 1=1";
    const params = [];

    if (activeOnly) {
      countQuery += " AND is_active = 1";
      query += " AND is_active = 1";
    }

    if (category) {
      countQuery += " AND LOWER(category) = LOWER(?)";
      query += " AND LOWER(category) = LOWER(?)";
      params.push(category);
    }

    if (featured) {
      countQuery += " AND is_featured = 1";
      query += " AND is_featured = 1";
    }

    if (search) {
      countQuery += " AND (name LIKE ? OR description LIKE ? OR short_desc LIKE ?)";
      query += " AND (name LIKE ? OR description LIKE ? OR short_desc LIKE ?)";
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    query += " ORDER BY is_featured DESC, id DESC LIMIT ? OFFSET ?";
    const dataParams = [...params, limit, offset];

    const totalRes = params.length ? await db.prepare(countQuery).bind(...params).first() : await db.prepare(countQuery).first();
    const total = totalRes?.total || 0;

    const stmt = db.prepare(query).bind(...dataParams);
    const { results } = await stmt.all();

    // Fetch product_images only for the current paginated products to save memory
    let productImagesMap = {};
    const productIds = (results || []).map((p) => p.id).filter(Boolean);

    if (productIds.length > 0) {
      try {
        const placeholders = productIds.map(() => "?").join(",");
        const imgRes = await db
          .prepare(`SELECT id, product_id, image_url, alt_text, sort_order, is_primary FROM product_images WHERE product_id IN (${placeholders}) ORDER BY product_id ASC, sort_order ASC, id ASC`)
          .bind(...productIds)
          .all();

        if (imgRes && imgRes.results) {
          for (const img of imgRes.results) {
            if (!productImagesMap[img.product_id]) productImagesMap[img.product_id] = [];
            productImagesMap[img.product_id].push({
              id: img.id,
              url: img.image_url,
              alt_text: img.alt_text || "",
              sort_order: img.sort_order || 0,
              is_primary: Boolean(img.is_primary),
            });
          }
        }
      } catch (_) {
        // product_images table might not be migrated yet in offline/fresh environments; fallback gracefully
      }
    }

    // Parse JSON fields and normalize gallery
    const parsedProducts = (results || []).map((p) => {
      let gallery = productImagesMap[p.id] || [];
      if (!gallery.length) {
        // Fallback to gallery_json or image_url
        const rawGallery = safeParseJSON(p.gallery_json, []);
        if (Array.isArray(rawGallery) && rawGallery.length > 0) {
          gallery = rawGallery.map((item, idx) => {
            if (typeof item === "string") {
              return { id: idx + 1, url: item, alt_text: `${p.name} - View ${idx + 1}`, sort_order: idx, is_primary: idx === 0 };
            }
            return {
              id: item.id || idx + 1,
              url: item.url || item.image_url || "",
              alt_text: item.alt_text || `${p.name} - View ${idx + 1}`,
              sort_order: item.sort_order ?? idx,
              is_primary: Boolean(item.is_primary ?? (idx === 0)),
            };
          });
        } else if (p.image_url) {
          gallery = [{ id: 1, url: p.image_url, alt_text: `${p.name} - Primary View`, sort_order: 0, is_primary: true }];
        }
      }

      // Determine primary image
      const primaryItem = gallery.find((g) => g.is_primary) || gallery[0];
      const primaryUrl = primaryItem?.url || p.image_url || "assets/Streetwear/Hoodies/hoodie.jpg";

      return {
        ...p,
        image_url: primaryUrl,
        specs: safeParseJSON(p.specs_json, {}),
        gallery: gallery.map((g) => g.url || g),
        images: gallery,
        image_count: gallery.length,
        is_featured: Boolean(p.is_featured),
        is_active: Boolean(p.is_active),
      };
    });

    return jsonResponse({ success: true, total, page, limit, count: parsedProducts.length, data: parsedProducts });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env, data } = context;
  const db = env.DB || env.apparel_db;

  if (!db) {
    return jsonResponse({ error: "D1 database binding not found" }, 500);
  }

  // RBAC Authorization check
  const userRole = data?.user?.role;
  if (userRole && !["admin", "superadmin", "content_manager", "editor"].includes(userRole)) {
    return jsonResponse({ error: "Forbidden: You do not have permissions to create products." }, 403);
  }

  try {
    const body = await request.json();
    const {
      name,
      category,
      slug,
      short_desc = "",
      description = "",
      specs = {},
      moq = "Starts from 25 pcs",
      lead_time = "Schedule confirmed after sample approval",
      price_tier = "Contact for Quote",
      image_url = "",
      gallery = [],
      images = [],
      is_featured = false,
      is_active = true,
    } = body;

    if (!name || !category) {
      return jsonResponse({ error: "Product name and category are required" }, 400);
    }

    // Normalize image list
    const incomingImages = Array.isArray(images) && images.length > 0
      ? images
      : (Array.isArray(gallery) ? gallery : []);

    const normalizedImages = incomingImages.map((img, idx) => {
      if (typeof img === "string") {
        return {
          url: img,
          alt_text: `${name} - View ${idx + 1}`,
          sort_order: idx,
          is_primary: idx === 0,
        };
      }
      return {
        url: img.url || img.image_url || "",
        alt_text: img.alt_text || `${name} - View ${idx + 1}`,
        sort_order: img.sort_order ?? idx,
        is_primary: Boolean(img.is_primary ?? (idx === 0)),
      };
    }).filter(img => Boolean(img.url));

    // Ensure exactly 1 primary image
    if (normalizedImages.length > 0 && !normalizedImages.some(img => img.is_primary)) {
      normalizedImages[0].is_primary = true;
    }

    const primaryImg = normalizedImages.find(img => img.is_primary) || normalizedImages[0];
    const finalPrimaryUrl = primaryImg?.url || image_url || "assets/Streetwear/Hoodies/hoodie.jpg";
    const galleryUrls = normalizedImages.map(img => img.url);

    const finalSlug = (slug || name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!finalSlug) return jsonResponse({error:"Valid slug required"},400);
    const result = await db
      .prepare(
        `INSERT INTO products (slug, name, category, short_desc, description, specs_json, moq, lead_time, price_tier, image_url, gallery_json, is_featured, is_active, updated_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
      )
      .bind(
        finalSlug,
        name,
        category,
        short_desc,
        description,
        JSON.stringify(specs),
        moq,
        lead_time,
        price_tier,
        finalPrimaryUrl,
        JSON.stringify(galleryUrls),
        is_featured ? 1 : 0,
        is_active ? 1 : 0
      )
      .run();

    const newProductId = result.meta?.last_row_id;

    // Insert records into product_images if table exists
    if (newProductId && normalizedImages.length > 0) {
      try {
        const stmt = db.prepare(
          "INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)"
        );
        const batch = normalizedImages.map((img, idx) =>
          stmt.bind(newProductId, img.url, img.alt_text || "", img.sort_order ?? idx, img.is_primary ? 1 : 0)
        );
        await db.batch(batch);
      } catch (imgErr) {
        console.warn("Could not insert into product_images table:", imgErr);
      }
    }

    return jsonResponse({
      success: true,
      message: "Product created successfully with gallery",
      id: newProductId,
      slug: finalSlug,
      primary_image: finalPrimaryUrl,
      image_count: normalizedImages.length,
    }, 201);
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
