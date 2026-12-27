// Cloudflare Pages Function: /api/inquiries/[id]
// GET: Fetch individual inquiry with full CRM metadata & email status
// PUT: Update inquiry status, notes, assignment, follow-up date, or trigger resend_email
// DELETE: Delete an inquiry

import { sendInquiryNotification } from "../_email.js";

export async function onRequestGet(context) {
  const { request, params, env } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const url = new URL(request.url);
    const includeFile = url.searchParams.get("include_file") === "true";
    const includeHistory = url.searchParams.get("include_history") === "true";

    // Single-row metadata. has_file is derived from a short value once files are moved;
    // file_url is never returned to the browser - attachments go through /api/inquiries/attachment.
    const inquiry = await db.prepare(`
      SELECT 
        id, full_name, company_name, email, phone, whatsapp, country, category,
        product_interest, lead_type, quantity, moq, message, notes, assigned_user,
        follow_up_date, status, email_status, email_error, email_sent_at,
        customer_email_status, source, landing_page, utm_source, utm_medium, utm_campaign,
        is_important, is_archived, is_deleted,
        CASE WHEN file_url IS NULL OR file_url = '' THEN 0 ELSE 1 END AS has_file,
        created_at, updated_at
      FROM inquiries 
      WHERE id = ?
    `).bind(id).first();

    if (!inquiry) return jsonResponse({ error: "Inquiry not found" }, 404);

    const {results:files}=await db.prepare('SELECT id,file_name,file_size,mime_type FROM inquiry_files WHERE inquiry_id = ? ORDER BY id').bind(id).all();
    let file_url = '';
    let history = [];

    if (includeHistory) {
      const extra = await db.prepare(`SELECT history_json FROM inquiries WHERE id = ?`).bind(id).first();
      if (extra) history = safeParseJSON(extra.history_json, []);
    }
    void includeFile; // file contents are served only by the authenticated attachment endpoint

    return jsonResponse({
      success: true,
      data: {
        ...inquiry,
        file_url,
        files,
        history,
        is_important: Boolean(inquiry.is_important),
        is_archived: Boolean(inquiry.is_archived),
        has_file: Boolean(inquiry.has_file),
        has_file_data: Boolean(inquiry.has_file),
        email_status: inquiry.email_status || 'pending',
        email_error: inquiry.email_error || '',
        email_sent_at: inquiry.email_sent_at || null,
        customer_email_status: inquiry.customer_email_status || 'none',
      }
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { params, request, env, data } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;
  const currentUser = data?.user || { name: "Administrator", email: "admin@example.com" };

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const existing = await db.prepare("SELECT id, full_name, company_name, email, phone, whatsapp, country, category, product_interest, lead_type, quantity, moq, message, status, email_status, history_json FROM inquiries WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Inquiry not found" }, 404);
    }

    const body = await request.json();
    const {
      action,
      status,
      notes,
      assigned_user,
      follow_up_date,
      follow_up_notes,
      is_important,
      is_archived,
      history_entry,
    } = body;

    let history = safeParseJSON(existing.history_json, []);

    // ── Special Action: Resend Email Notification ──────────────
    if (action === "resend_email") {
      const emailResult = await sendInquiryNotification(env, existing);
      const isSuccess = emailResult.success;
      const statusText = emailResult.adminResult?.simulated ? 'simulated' : (isSuccess ? 'sent' : 'failed');
      const errText = emailResult.error || '';

      history.unshift({
        timestamp: new Date().toISOString(),
        user: currentUser.name || currentUser.email,
        action: "EMAIL_RESENT",
        note: isSuccess ? `Notification email resent (${statusText})` : `Resend failed: ${errText}`
      });

      await db
        .prepare(
          `UPDATE inquiries SET
            email_status = ?,
            email_error = ?,
            email_sent_at = CASE WHEN ? = 'sent' OR ? = 'simulated' THEN CURRENT_TIMESTAMP ELSE email_sent_at END,
            history_json = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?`
        )
        .bind(statusText, errText, statusText, statusText, JSON.stringify(history.slice(0, 50)), id)
        .run();

      return jsonResponse({
        success: isSuccess,
        message: isSuccess ? "Notification email resent successfully" : `Failed to resend email: ${errText}`,
        email_status: statusText,
        email_error: errText,
        history
      });
    }

    // ── Special Action: Restore from Trash ─────────────────────
    if (action === "restore" || body.is_deleted === false || body.is_deleted === 0) {
      history.unshift({
        timestamp: new Date().toISOString(),
        user: currentUser.name || currentUser.email,
        action: "RESTORED",
        note: "Inquiry restored from trash"
      });

      await db
        .prepare(
          `UPDATE inquiries SET
            is_deleted = 0,
            history_json = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?`
        )
        .bind(JSON.stringify(history.slice(0, 50)), id)
        .run();

      try {
        await db
          .prepare("INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(
            currentUser.name || currentUser.email,
            currentUser.email || "admin@example.com",
            "RESTORE",
            "inquiry",
            String(id),
            `Restored lead #${id} (${existing.full_name}) from trash`
          )
          .run();
      } catch (_) {}

      return jsonResponse({
        success: true,
        message: "Inquiry restored from trash successfully",
        history
      });
    }

    if (history_entry) {
      history.unshift({
        timestamp: new Date().toISOString(),
        user: currentUser.name || currentUser.email,
        action: "NOTE", note: String(history_entry.note || "").slice(0,2000)
      });
    } else if (status && status !== existing.status) {
      history.unshift({
        timestamp: new Date().toISOString(),
        user: currentUser.name || currentUser.email,
        action: "STATUS_CHANGED",
        from: existing.status,
        to: status,
        note: `Status updated to "${status.replace(/_/g, ' ').toUpperCase()}"`
      });
    }

    if (assigned_user !== undefined && assigned_user !== existing.assigned_user) {
      history.unshift({
        timestamp: new Date().toISOString(),
        user: currentUser.name || currentUser.email,
        action: "ASSIGNED",
        to: assigned_user || "Unassigned",
        note: `Assigned to ${assigned_user || 'Unassigned'}`
      });
    }

    await db
      .prepare(
        `UPDATE inquiries SET
          status = COALESCE(?, status),
          notes = COALESCE(?, notes),
          assigned_user = COALESCE(?, assigned_user),
          follow_up_date = COALESCE(?, follow_up_date),
          follow_up_notes = COALESCE(?, follow_up_notes),
          is_important = COALESCE(?, is_important),
          is_archived = COALESCE(?, is_archived),
          history_json = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`
      )
      .bind(
        status !== undefined ? status : null,
        notes !== undefined ? notes : null,
        assigned_user !== undefined ? assigned_user : null,
        follow_up_date !== undefined ? follow_up_date : null,
        follow_up_notes !== undefined ? follow_up_notes : null,
        is_important !== undefined ? (is_important ? 1 : 0) : null,
        is_archived !== undefined ? (is_archived ? 1 : 0) : null,
        JSON.stringify(history.slice(0, 50)),
        id
      )
      .run();

    // Log Activity
    try {
      await db
        .prepare("INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(
          currentUser.name || currentUser.email,
          currentUser.email || "admin@example.com",
          "LEAD_UPDATED",
          "inquiry",
          String(id),
          `Updated lead #${id} (${existing.full_name}): ${status ? 'Status: ' + status : 'Notes/Follow-up updated'}`
        )
        .run();
    } catch (_) {}

    return jsonResponse({
      success: true,
      message: "Inquiry record updated successfully",
      history
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, params, env, data } = context;
  const id = Number(params.id);
  const db = env.DB || env.apparel_db;
  const currentUser = data?.user || { name: "Administrator", email: "admin@example.com" };

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const url = new URL(request.url);
    const permanent = url.searchParams.get("permanent") === "true";
    if (permanent) return jsonResponse({error:"Permanent deletion is disabled; use trash and restore."},403);

    const existing = await db.prepare("SELECT full_name, email, is_deleted FROM inquiries WHERE id = ?").bind(id).first();
    if (!existing) {
      return jsonResponse({ error: "Inquiry not found" }, 404);
    }

    if (permanent) {
      // Hard delete only when explicitly requested
      const result = await db.prepare("DELETE FROM inquiries WHERE id = ?").bind(id).run();
      if (result.meta?.changes === 0) {
        return jsonResponse({ error: "Inquiry not found" }, 404);
      }

      try {
        await db.prepare("DELETE FROM inquiry_attachments WHERE inquiry_id = ?").bind(id).run();
        await db.prepare("DELETE FROM inquiry_files WHERE inquiry_id = ?").bind(id).run();
      } catch (attErr) {
        console.error(`Inquiry #${id} deleted but attachment cleanup had error:`, attErr);
      }

      try {
        await db
          .prepare("INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(
            currentUser.name || currentUser.email,
            currentUser.email || "admin@example.com",
            "PERMANENT_DELETE",
            "inquiry",
            String(id),
            `Permanently deleted inquiry #${id} (${existing?.full_name || 'Client'})`
          )
          .run();
      } catch (_) {}

      return jsonResponse({ success: true, message: "Inquiry permanently deleted" });
    } else {
      // Soft delete (reversible trash) by default
      await db.prepare("UPDATE inquiries SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id).run();

      try {
        await db
          .prepare("INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(
            currentUser.name || currentUser.email,
            currentUser.email || "admin@example.com",
            "TRASH",
            "inquiry",
            String(id),
            `Moved inquiry #${id} (${existing?.full_name || 'Client'}) to trash`
          )
          .run();
      } catch (_) {}

      return jsonResponse({ success: true, message: "Inquiry moved to trash successfully" });
    }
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
