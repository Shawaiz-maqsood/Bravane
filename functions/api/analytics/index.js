// GET /api/analytics - High-level CRM & website metrics from D1 (auth required)

export async function onRequestGet(context) {
    const { env, data } = context;
    const db = env.DB || env.apparel_db;

    if (!data.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    if (!db) {
        return new Response(JSON.stringify({ error: 'D1 database not bound' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    try {
        // 1. Total leads by status
        const statusRows = await db.prepare(`
            SELECT status, COUNT(*) as count 
            FROM inquiries 
            WHERE (is_archived IS NULL OR is_archived = 0) 
            GROUP BY status
        `).all();

        const statusCounts = {
            new: 0,
            reviewed: 0,
            contacted: 0,
            qualified: 0,
            negotiating: 0,
            converted: 0,
            closed: 0
        };
        let totalLeads = 0;
        let convertedLeads = 0;

        (statusRows.results || []).forEach(r => {
            const st = r.status || 'new';
            statusCounts[st] = (statusCounts[st] || 0) + Number(r.count);
            totalLeads += Number(r.count);
            if (st === 'converted') convertedLeads += Number(r.count);
        });

        // 2. Leads by Type (Contact form vs Quote tech-pack request)
        const typeRows = await db.prepare(`
            SELECT lead_type, COUNT(*) as count 
            FROM inquiries 
            WHERE (is_archived IS NULL OR is_archived = 0) 
            GROUP BY lead_type
        `).all();

        const typeCounts = {
            contact: 0,
            quote: 0,
            sample: 0
        };
        (typeRows.results || []).forEach(r => {
            const lt = r.lead_type || 'contact';
            typeCounts[lt] = Number(r.count);
        });

        // 3. Top Countries
        const countryRows = await db.prepare(`
            SELECT country, COUNT(*) as count 
            FROM inquiries 
            WHERE country IS NOT NULL AND country != '' AND (is_archived IS NULL OR is_archived = 0)
            GROUP BY country 
            ORDER BY count DESC 
            LIMIT 7
        `).all();

        // 4. Top Product Interests
        const productInterestRows = await db.prepare(`
            SELECT product_interest, COUNT(*) as count 
            FROM inquiries 
            WHERE product_interest IS NOT NULL AND product_interest != '' AND (is_archived IS NULL OR is_archived = 0)
            GROUP BY product_interest 
            ORDER BY count DESC 
            LIMIT 7
        `).all();

        // 5. Recent 30 days trends (daily counts)
        const dailyTrendsRows = await db.prepare(`
            SELECT date(created_at) as day, COUNT(*) as count 
            FROM inquiries 
            WHERE created_at >= date('now', '-30 days')
            GROUP BY date(created_at) 
            ORDER BY day ASC
        `).all();

        // 6. Overdue & Today's Follow-ups
        const followUpRow = await db.prepare(`
            SELECT COUNT(*) as count 
            FROM inquiries 
            WHERE follow_up_date IS NOT NULL 
              AND follow_up_date != '' 
              AND date(follow_up_date) <= date('now')
              AND status NOT IN ('converted', 'closed')
              AND (is_archived IS NULL OR is_archived = 0)
        `).first();

        // 7. Products, Categories, Services counts
        const productCountRow = await db.prepare('SELECT COUNT(*) as count FROM products').first();
        const categoryCountRow = await db.prepare('SELECT COUNT(*) as count FROM categories').first();
        let serviceCountRow = null;
        try {
            serviceCountRow = await db.prepare("SELECT COUNT(*) as count FROM services WHERE status = 'active' OR is_active = 1").first();
        } catch (_) {
            try { serviceCountRow = await db.prepare('SELECT COUNT(*) as count FROM services').first(); } catch (_) {}
        }

        const conversionRate = totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) : 0;

        return new Response(JSON.stringify({
            summary: {
                total_leads: totalLeads,
                converted_leads: convertedLeads,
                conversion_rate: conversionRate,
                pending_followups: followUpRow ? Number(followUpRow.count) : 0,
                total_products: productCountRow ? Number(productCountRow.count) : 0,
                total_categories: categoryCountRow ? Number(categoryCountRow.count) : 0,
                total_services: serviceCountRow ? Number(serviceCountRow.count) : 0
            },
            by_status: statusCounts,
            by_type: typeCounts,
            by_country: countryRows.results || [],
            by_product: productInterestRows.results || [],
            daily_trends: dailyTrendsRows.results || []
        }), {
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (error) {
        console.error('Analytics aggregation error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
