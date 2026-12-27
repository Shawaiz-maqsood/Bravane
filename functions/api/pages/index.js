// GET /api/pages - Get page sections by page_slug or all sections
// POST /api/pages - Upsert page section (auth required)

export async function onRequestGet(context) {
    const { env, request } = context;
    const db = env.DB || env.apparel_db;
    const url = new URL(request.url);
    const pageSlug = url.searchParams.get('page');

    if (!db) return new Response(JSON.stringify({ error: 'D1 database not bound' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

    try {
        let query = 'SELECT * FROM page_sections';
        const params = [];

        if (pageSlug) {
            query += ' WHERE page_slug = ?';
            params.push(pageSlug);
        }

        query += ' ORDER BY page_slug ASC, section_key ASC';

        let stmt = db.prepare(query);
        if (params.length > 0) {
            stmt = stmt.bind(...params);
        }

        const { results } = await stmt.all();

        const formatted = (results || []).map(r => {
            let content = {};
            try { content = JSON.parse(r.content_json || '{}'); } catch(e) {}
            return {
                ...r,
                content
            };
        });

        return new Response(JSON.stringify(formatted), {
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (error) {
        console.error('Fetch page sections error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function onRequestPost(context) {
    return Response.json({error:'Page sections are a read-only legacy archive. Public pages are edited in source; use the supported catalog and content modules.'},{status:409});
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
        const { page_slug, section_key, title, content, is_visible = 1 } = body;

        if (!page_slug || !section_key) {
            return new Response(JSON.stringify({ error: 'page_slug and section_key are required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const contentJson = JSON.stringify(typeof content === 'object' ? content : {});

        await db.prepare(`
            INSERT INTO page_sections (page_slug, section_key, title, content_json, is_visible, updated_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(page_slug, section_key) DO UPDATE SET
                title = excluded.title,
                content_json = excluded.content_json,
                is_visible = excluded.is_visible,
                updated_at = datetime('now')
        `).bind(
            page_slug,
            section_key,
            title || '',
            contentJson,
            is_visible ? 1 : 0
        ).run();

        return new Response(JSON.stringify({
            success: true,
            message: 'Page section updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Save page section error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
