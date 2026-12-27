// GET /api/services - List active/all services
// POST /api/services - Create a new service (auth required)

export async function onRequestGet(context) {
    const { env, request } = context;
    const db = env.DB || env.apparel_db;
    const url = new URL(request.url);
    const showAll = Boolean(context.data?.user) && url.searchParams.get('all') === 'true';

    if (!db) return new Response(JSON.stringify({ error: 'D1 database not bound' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

    try {
        let query = 'SELECT * FROM services';
        if (!showAll) {
            query += " WHERE status = 'active' AND is_active = 1";
        }
        query += ' ORDER BY COALESCE(sort_order, order_index, 0) ASC, created_at DESC';

        const { results } = await db.prepare(query).all();

        const services = (results || []).map(s => {
            let features = [];
            let stats = [];
            try { features = JSON.parse(s.features_json || '[]'); } catch(e) {}
            try { stats = JSON.parse(s.stats_json || '[]'); } catch(e) {}
            const displayName = s.name || s.title || '';
            const displayDesc = s.full_desc || s.description || s.short_desc || '';
            return {
                ...s,
                name: displayName,
                title: displayName,
                full_desc: displayDesc,
                description: displayDesc,
                features,
                stats
            };
        });

        return new Response(JSON.stringify(services), {
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (error) {
        console.error('Fetch services error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function onRequestPost(context) {
    const { env, request, data } = context;
    const db = env.DB || env.apparel_db;

    // RBAC check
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
            status = 'active',
            sort_order = 0,
            order_index = 0
        } = body;

        const serviceName = name || title;
        if (!serviceName) {
            return new Response(JSON.stringify({ error: 'Service name is required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const cleanSlug = (slug || serviceName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
        const featuresJson = JSON.stringify(Array.isArray(features) ? features : []);
        const statsJson = JSON.stringify(Array.isArray(stats) ? stats : []);
        const numOrder = parseInt(sort_order || order_index || 0, 10);
        const isActive = (status === 'active') ? 1 : 0;
        const fullDescription = full_desc || description || short_desc || '';

        const result = await db.prepare(`
            INSERT INTO services (
                name, title, slug, short_desc, description, full_desc, icon, image_url, hero_image,
                features_json, stats_json, meta_title, meta_desc, sort_order, order_index, status, is_active,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).bind(
            serviceName,
            serviceName,
            cleanSlug,
            short_desc || '',
            fullDescription,
            fullDescription,
            icon || 'fas fa-cogs',
            image_url || '',
            hero_image || '',
            featuresJson,
            statsJson,
            meta_title || serviceName,
            meta_desc || short_desc || '',
            numOrder,
            numOrder,
            status,
            isActive
        ).run();

        return new Response(JSON.stringify({
            success: true,
            id: result.meta.last_row_id,
            slug: cleanSlug,
            message: 'Service created successfully'
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Create service error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
