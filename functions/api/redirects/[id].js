// PUT /api/redirects/:id - Update redirect (auth required)
// DELETE /api/redirects/:id - Delete redirect (auth required)

export async function onRequestPut(context) {
 return Response.json({error:'Redirects are managed in _redirects; this archive is read-only.'},{status:409});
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
        const { source_url, target_url, status_code, is_active, notes } = body;

        const existing = await db.prepare('SELECT * FROM redirects WHERE id = ?').bind(id).first();
        if (!existing) {
            return new Response(JSON.stringify({ error: 'Redirect not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const newSource = source_url !== undefined ? source_url.trim() : existing.source_url;
        const newTarget = target_url !== undefined ? target_url.trim() : existing.target_url;

        if (newSource === newTarget) {
            return new Response(JSON.stringify({ error: 'Source URL cannot be identical to Target URL (infinite loop)' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        await db.prepare(`
            UPDATE redirects SET
                source_url = ?,
                target_url = ?,
                status_code = COALESCE(?, status_code),
                is_active = COALESCE(?, is_active),
                notes = COALESCE(?, notes),
                updated_at = datetime('now')
            WHERE id = ?
        `).bind(
            newSource,
            newTarget,
            status_code !== undefined ? parseInt(status_code, 10) : null,
            is_active !== undefined ? (is_active ? 1 : 0) : null,
            notes !== undefined ? notes : null,
            id
        ).run();

        return new Response(JSON.stringify({
            success: true,
            message: 'Redirect updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update redirect error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function onRequestDelete(context) {
 return Response.json({error:'Redirects are managed in _redirects; this archive is read-only.'},{status:409});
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
        const result = await db.prepare('DELETE FROM redirects WHERE id = ?').bind(id).run();

        if (result.meta.changes === 0) {
            return new Response(JSON.stringify({ error: 'Redirect not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            success: true,
            message: 'Redirect deleted successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Delete redirect error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
