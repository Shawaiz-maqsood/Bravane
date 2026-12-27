// GET /api/redirects - List all redirects
// POST /api/redirects - Create a new redirect (auth required)

export async function onRequestGet(context) {
    const { env } = context;
    const db = env.DB || env.apparel_db;

    if (!db) return new Response(JSON.stringify({ error: 'D1 database not bound' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

    try {
        const { results } = await db.prepare(`
            SELECT * FROM redirects ORDER BY created_at DESC
        `).all();

        return new Response(JSON.stringify(results || []), {
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (error) {
        console.error('Fetch redirects error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function onRequestPost(context) {
    return Response.json({error:'Redirects are managed in the reviewed _redirects source file. This legacy archive is read-only.'},{status:409});
    const { env, request, data } = context;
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
        let { source_url, target_url, status_code = 301, is_active = 1, notes } = body;

        if (!source_url || !target_url) {
            return new Response(JSON.stringify({ error: 'Source URL and Target URL are required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Clean URLs
        source_url = source_url.trim();
        target_url = target_url.trim();

        // Prevent self redirect loop
        if (source_url === target_url) {
            return new Response(JSON.stringify({ error: 'Source URL cannot be identical to Target URL (infinite loop)' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const result = await db.prepare(`
            INSERT INTO redirects (source_url, target_url, status_code, is_active, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).bind(
            source_url,
            target_url,
            parseInt(status_code, 10) || 301,
            is_active ? 1 : 0,
            notes || ''
        ).run();

        return new Response(JSON.stringify({
            success: true,
            id: result.meta.last_row_id,
            message: 'Redirect created successfully'
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Create redirect error:', error);
        if (error.message.includes('UNIQUE constraint failed')) {
            return new Response(JSON.stringify({ error: 'A redirect rule for this source URL already exists' }), {
                status: 409,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
