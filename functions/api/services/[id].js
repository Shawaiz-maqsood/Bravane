// GET /api/services/:id - Get service by ID or slug
// PUT /api/services/:id - Update service (auth required)
// DELETE /api/services/:id - Delete service (auth required)

export async function onRequestGet(context) {
    const { env, params } = context;
    const { id } = params;
    const db = env.DB || env.apparel_db;

    if (!db) return new Response(JSON.stringify({ error: 'D1 database not bound' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

    try {
        const isNumeric = /^\d+$/.test(id);
        const query = isNumeric 
            ? 'SELECT * FROM services WHERE id = ?' 
            : 'SELECT * FROM services WHERE slug = ?';

        const service = await db.prepare(query).bind(id).first();

        if (!service || (!context.data?.user && !service.is_active)) {
            return new Response(JSON.stringify({ error: 'Service not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        let features = [];
        let stats = [];
        try { features = JSON.parse(service.features_json || '[]'); } catch(e) {}
        try { stats = JSON.parse(service.stats_json || '[]'); } catch(e) {}

        return new Response(JSON.stringify({
            ...service,
            features,
            stats
        }), {
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (error) {
        console.error('Fetch service detail error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function onRequestPut(context) {
    const { env, params, request, data } = context;
    const { id } = params;
    const db = env.DB || env.apparel_db;

    if (!data.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    if (!db) return new Response(JSON.stringify({ error: 'D1 database not bound' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

    try {
        const body = await request.json();
        const {
            name,
            title,
            slug,
            short_desc,
            full_desc,
            description,
            icon,
            image_url,
            hero_image,
            features,
            stats,
            meta_title,
            meta_desc,
            status,
            sort_order,
            order_index
        } = body;

        const existing = await db.prepare('SELECT * FROM services WHERE id = ?').bind(id).first();
        if (!existing) {
            return new Response(JSON.stringify({ error: 'Service not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const serviceName = name !== undefined ? name : (title !== undefined ? title : null);
        const serviceDesc = full_desc !== undefined ? full_desc : (description !== undefined ? description : null);
        const cleanSlug = slug || (serviceName ? serviceName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : existing.slug);
        const featuresJson = features !== undefined ? JSON.stringify(Array.isArray(features) ? features : []) : existing.features_json;
        const statsJson = stats !== undefined ? JSON.stringify(Array.isArray(stats) ? stats : []) : existing.stats_json;
        const numOrder = sort_order !== undefined ? parseInt(sort_order, 10) : (order_index !== undefined ? parseInt(order_index, 10) : null);
        const isActive = status !== undefined ? (status === 'active' ? 1 : 0) : null;

        await db.prepare(`
            UPDATE services SET
                name = COALESCE(?, name),
                title = COALESCE(?, title, name),
                slug = ?,
                short_desc = COALESCE(?, short_desc),
                full_desc = COALESCE(?, full_desc, description),
                description = COALESCE(?, description, full_desc),
                icon = COALESCE(?, icon),
                image_url = COALESCE(?, image_url),
                hero_image = COALESCE(?, hero_image),
                features_json = ?,
                stats_json = ?,
                meta_title = COALESCE(?, meta_title),
                meta_desc = COALESCE(?, meta_desc),
                status = COALESCE(?, status),
                is_active = COALESCE(?, is_active),
                sort_order = COALESCE(?, sort_order),
                order_index = COALESCE(?, order_index, sort_order),
                updated_at = datetime('now')
            WHERE id = ?
        `).bind(
            serviceName,
            serviceName,
            cleanSlug,
            short_desc !== undefined ? short_desc : null,
            serviceDesc,
            serviceDesc,
            icon !== undefined ? icon : null,
            image_url !== undefined ? image_url : null,
            hero_image !== undefined ? hero_image : null,
            featuresJson,
            statsJson,
            meta_title !== undefined ? meta_title : null,
            meta_desc !== undefined ? meta_desc : null,
            status !== undefined ? status : null,
            isActive,
            numOrder,
            numOrder,
            id
        ).run();

        return new Response(JSON.stringify({
            success: true,
            message: 'Service updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update service error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function onRequestDelete(context) {
    const { env, params, data } = context;
    const { id } = params;
    const db = env.DB || env.apparel_db;

    if (!data.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    if (!db) return new Response(JSON.stringify({ error: 'D1 database not bound' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

    try {
        const result = await db.prepare('DELETE FROM services WHERE id = ?').bind(id).run();

        if (result.meta.changes === 0) {
            return new Response(JSON.stringify({ error: 'Service not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            success: true,
            message: 'Service deleted successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Delete service error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
