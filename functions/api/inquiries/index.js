import {checkRateLimit,getClientIp} from '../_security.js';
// Cloudflare Pages Function: /api/inquiries
// GET: Admin list of inquiries (with filters, search, pagination, CSV export, email status)
// POST: Public / Quote submission from website + Email Notifications

import { sendInquiryNotification } from "../_email.js";

export async function onRequestGet(context) {
  const { request, env, data } = context;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const leadType = url.searchParams.get("type"); // 'contact' or 'quote'
    const country = url.searchParams.get("country");
    const category = url.searchParams.get("category");
    const assignedUser = url.searchParams.get("assigned");
    const search = url.searchParams.get("q");
    const isImportant = url.searchParams.get("important");
    const isArchived = url.searchParams.get("archived") === "true";
    const emailStatus = url.searchParams.get("email_status");
    const exportCsv = url.searchParams.get("export") === "csv";
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 100);
    const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
    const offset = (page - 1) * limit;
    const cursorParam = url.searchParams.get("cursor");

    const isTrash = url.searchParams.get("trash") === "true";
    let whereClause = isTrash
      ? " WHERE is_deleted = 1"
      : " WHERE COALESCE(is_deleted, 0) = 0" + (isArchived ? " AND is_archived = 1" : " AND is_archived = 0");
    const params = [];

    if (leadType && leadType !== "all") {
      whereClause += " AND (lead_type = ? OR (lead_type IS NULL AND ? = 'contact'))";
      params.push(leadType, leadType);
    }

    if (status && status !== "all") {
      whereClause += " AND status = ?";
      params.push(status);
    }

    if (country && country !== "all") {
      whereClause += " AND LOWER(country) = LOWER(?)";
      params.push(country);
    }

    if (category && category !== "all") {
      whereClause += " AND LOWER(category) = LOWER(?)";
      params.push(category);
    }

    if (assignedUser && assignedUser !== "all") {
      whereClause += " AND assigned_user = ?";
      params.push(assignedUser);
    }

    if (emailStatus && emailStatus !== "all") {
      whereClause += " AND email_status = ?";
      params.push(emailStatus);
    }

    if (isImportant === "true") {
      whereClause += " AND is_important = 1";
    }

    if (search) {
      whereClause += " AND (full_name LIKE ? OR company_name LIKE ? OR email LIKE ? OR phone LIKE ? OR message LIKE ? OR product_interest LIKE ?)";
      const term = `%${search}%`;
      params.push(term, term, term, term, term, term);
    }

    if (cursorParam) {
      try {
        const decoded = JSON.parse(atob(cursorParam));
        if (decoded.id) {
          whereClause += " AND (is_important < ? OR (is_important = ? AND id < ?))";
          params.push(decoded.is_important ? 1 : 0, decoded.is_important ? 1 : 0, Number(decoded.id));
        }
      } catch (_) {}
    }

    const countQuery = `SELECT COUNT(*) as total FROM inquiries${whereClause}`;
    const totalRes = params.length ? await db.prepare(countQuery).bind(...params).first() : await db.prepare(countQuery).first();
    const total = totalRes?.total || 0;

    let query = `SELECT id, full_name, company_name, email, phone, whatsapp, country, category, product_interest, lead_type, quantity, moq, status, email_status, email_error, email_sent_at, customer_email_status, source, utm_source, follow_up_date, is_important, is_archived, COALESCE(is_deleted, 0) AS is_deleted, CASE WHEN file_url IS NULL OR file_url = '' THEN 0 ELSE 1 END AS has_file, created_at FROM inquiries${whereClause} ORDER BY is_important DESC, id DESC`;

    const dataParams = [...params];
    if (!exportCsv) {
      query += cursorParam ? ` LIMIT ?` : ` LIMIT ? OFFSET ?`;
      dataParams.push(limit);
      if (!cursorParam) dataParams.push(offset);
    }

    const stmt = dataParams.length > 0 ? db.prepare(query).bind(...dataParams) : db.prepare(query);
    const { results } = await stmt.all();
    const rows = results || [];

    // If CSV export requested
    if (exportCsv) {
      const headers = ["ID", "Full Name", "Company", "Email", "Phone", "WhatsApp", "Country", "Category", "Product Interest", "Quantity", "MOQ", "Lead Type", "Status", "Email Status", "Source", "UTM Source", "Follow Up Date", "Created At"];
      const csvRows = [headers.join(",")];

      rows.forEach(r => {
        const line = [
          r.id,
          csvEscape(r.full_name),
          csvEscape(r.company_name),
          csvEscape(r.email),
          csvEscape(r.phone),
          csvEscape(r.whatsapp),
          csvEscape(r.country),
          csvEscape(r.category),
          csvEscape(r.product_interest),
          csvEscape(r.quantity),
          csvEscape(r.moq),
          csvEscape(r.lead_type),
          csvEscape(r.status),
          csvEscape(r.email_status || 'none'),
          csvEscape(r.source),
          csvEscape(r.utm_source),
          csvEscape(r.follow_up_date),
          csvEscape(r.created_at)
        ];
        csvRows.push(line.join(","));
      });

      return new Response(csvRows.join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="bravane-leads-${Date.now()}.csv"`,
          "Access-Control-Allow-Origin": "*",
        }
      });
    }

    // Format results
    const parsed = rows.map(r => ({
      ...r,
      is_important: Boolean(r.is_important),
      is_archived: Boolean(r.is_archived),
      is_deleted: Boolean(r.is_deleted),
      has_file: Boolean(r.has_file),
      email_status: r.email_status || 'pending',
      email_error: r.email_error || '',
      email_sent_at: r.email_sent_at || null,
      customer_email_status: r.customer_email_status || 'none',
    }));

    return jsonResponse({
      success: true,
      total,
      page,
      limit,
      count: parsed.length,
      data: parsed
    }, 200, {
      "Cache-Control": "private, no-cache, no-store, must-revalidate"
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.DB || env.apparel_db;

  try {
    if(!checkRateLimit(getClientIp(request),'inquiry',5,60000))return jsonResponse({error:'Too many submissions. Please try again later.'},429);
    const body = await request.json();
    for(const [key,value] of Object.entries(body)) if(key!=='files' && value!=null && typeof value!=='string') return jsonResponse({error:'Invalid form value'},400);
    for(const key of ['full_name','email','company_name','phone','country','category']) if(String(body[key]||'').length>254)return jsonResponse({error:'Form value too long'},400);
    if(String(body.message||'').length>20000)return jsonResponse({error:'Message too long'},400);
    const {
      full_name,
      company_name,
      email,
      phone = "",
      whatsapp = "",
      country = "Worldwide",
      category = "General",
      product_interest = "",
      lead_type = "contact",
      quantity = "Sampling Only",
      moq = "",
      message,
      file_url = "",
      file_name = "",
      files = [],
      source = "Direct Website",
      landing_page = "",
      utm_source = "",
      utm_medium = "",
      utm_campaign = "",
      utm_term = "",
      utm_content = "",
      website_url = "", // Honeypot field
      hp_check = "",   // Alternative honeypot
    } = body;

    // 1. Anti-spam Honeypot Check (Silently drop bots without sending notifications)
    if (website_url || hp_check) {
      console.warn("Spam bot submission blocked via honeypot.");
      return jsonResponse({ success: true, message: "Inquiry received successfully." }, 200);
    }

    // 2. Check Order Intake Paused Status from D1 Settings (FAIL-CLOSED)
    // Production intake MUST fail closed whenever order_intake_paused is missing, malformed, unreadable, or true.
    // ONLY an explicit valid false setting can enable submissions.
    let isExplicitlyUnpaused = false;
    if (db) {
      try {
        const pauseSetting = await db.prepare("SELECT value_json FROM site_settings WHERE key = 'order_intake_paused'").first();
        if (pauseSetting && pauseSetting.value_json != null) {
          let val = pauseSetting.value_json;
          try {
            val = JSON.parse(val);
          } catch (_) {
            // raw string fallback handled below
          }
          if (val === false || (typeof val === "string" && val.trim().toLowerCase() === "false")) {
            isExplicitlyUnpaused = true;
          }
        }
      } catch (checkErr) {
        // Unreadable or database failure -> fail closed
        isExplicitlyUnpaused = false;
      }
    }

    if (!isExplicitlyUnpaused) {
      return jsonResponse({
        error: "Online inquiry submissions are currently paused. Our public catalog and garment specifications remain online.",
        paused: true
      }, 403);
    }

    // 3. Validate essential inputs
    if (!full_name || !email || !message) {
      return jsonResponse({ error: "Full name, email address, and message details are required." }, 400);
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return jsonResponse({ error: "Please enter a valid email address." }, 400);
    }

    // 4. Validate file attachments & combined 25 MB limit
    const uploadFiles = Array.isArray(files) && files.length > 0 
      ? files 
      : (file_url ? [{ file_url, file_name }] : []);

    if(uploadFiles.length>5)return jsonResponse({error:'Maximum five files'},400);
    const r2Available=Boolean(env.ATTACHMENTS||env.MEDIA);
    for(const file of uploadFiles){
      const raw=file.file_url||file.data_url||'';
      if(!/^data:(application\/(pdf|zip|x-zip-compressed|illustrator|postscript|vnd.adobe.photoshop)|image\/(png|jpeg|webp));base64,[a-z0-9+/=]+$/i.test(raw))return jsonResponse({error:'Unsupported attachment type or encoding'},400);
      if(!r2Available&&raw.length>650000)return jsonResponse({error:'Large attachments require object storage. Please attach files smaller than 450 KB or contact us directly.'},400);
    }
    let totalUploadBytes = 0;
    for (const f of uploadFiles) {
      const urlStr = f.file_url || f.data_url || "";
      if (typeof urlStr === "string" && urlStr.startsWith("data:")) {
        const b64 = urlStr.slice(urlStr.indexOf(",") + 1);
        totalUploadBytes += Math.ceil((b64.length * 3) / 4);
      }
    }
    if (totalUploadBytes > 25 * 1024 * 1024) {
      return jsonResponse({ error: "Attached files exceed the 25 MB total limit. Please attach smaller files or contact us directly." }, 400);
    }

    if (!db) {
      console.error("Inquiry POST: D1 binding missing - inquiry NOT saved");
      return jsonResponse({ error: "Our inquiry system is temporarily unavailable. Please email or WhatsApp us directly." }, 503);
    }

    const initialHistory = [{
      timestamp: new Date().toISOString(),
      action: "SUBMITTED",
      user: "Visitor",
      note: `Inquiry submitted via ${source || 'Website'}`
    }];

    // 5. Save Lead into D1 Database (PRIMARY ACTION - Lead is never lost)
    const result = await db
      .prepare(
        `INSERT INTO inquiries (
          full_name, company_name, email, phone, whatsapp, country, category,
          product_interest, lead_type, quantity, moq, message, file_url, source,
          landing_page, utm_source, utm_medium, utm_campaign, utm_term, utm_content,
          status, is_deleted, history_json, email_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 0, ?, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
      )
      .bind(
        full_name.trim(),
        company_name ? company_name.trim() : "",
        email.toLowerCase().trim(),
        phone ? phone.trim() : "",
        whatsapp ? whatsapp.trim() : "",
        country || "Worldwide",
        category || "General",
        product_interest || "",
        lead_type || "contact",
        quantity || "Sampling Only",
        moq || "",
        message.trim(),
        "", // file_url reference populated after files are saved
        source || "Direct Website",
        landing_page || "",
        utm_source || "",
        utm_medium || "",
        utm_campaign || "",
        utm_term || "",
        utm_content || "",
        JSON.stringify(initialHistory)
      )
      .run();

    const newId = result.meta?.last_row_id;

    // All attachment metadata and the lead reference commit together.
    if(newId && uploadFiles.length){
      const r2=env.ATTACHMENTS||env.MEDIA, statements=[],uploaded=[];
      try {
        for(let idx=0;idx<uploadFiles.length;idx++){
          const file=uploadFiles[idx],raw=file.file_url||file.data_url;
          const mime=raw.slice(5,raw.indexOf(';')),name=String(file.file_name||file.name||'tech-pack').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120);
          const bytes=Uint8Array.from(atob(raw.slice(raw.indexOf(',')+1)),c=>c.charCodeAt(0));
          let key=null;
          if(r2){key='tech-packs/'+newId+'/'+crypto.randomUUID()+'-'+name;await r2.put(key,bytes,{httpMetadata:{contentType:mime}});uploaded.push(key);}
          statements.push(db.prepare('INSERT INTO inquiry_files (inquiry_id,file_name,file_url,file_size,mime_type,storage,r2_key,data_url) VALUES (?,?,?,?,?,?,?,?)').bind(newId,name,'',bytes.length,mime,r2?'r2':'d1',key,r2?null:raw));
        }
        statements.push(db.prepare('UPDATE inquiries SET file_url = ? WHERE id = ?').bind('inquiry-files:'+newId,newId));
        await db.batch(statements);
      }catch{
        if(r2)await Promise.all(uploaded.map(key=>r2.delete(key).catch(()=>{})));
        return jsonResponse({success:false,inquiry_saved:true,error:'Your inquiry was saved, but the attachment could not be stored. Please contact us to send the file; do not resubmit the inquiry.'},503);
      }
    }

    // 4. Log Internal Audit Activity
    try {
      await db
        .prepare("INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(
          "Website Lead Engine",
          email.toLowerCase().trim(),
          "LEAD_RECEIVED",
          "inquiry",
          String(newId || "new"),
          `New ${lead_type === 'quote' ? 'Quotation Request' : 'Inquiry'} received from ${full_name} (${company_name || country})`
        )
        .run();
    } catch (_) {}

    // 5. Trigger Email Notification Workflow
    const leadPayload = {
      id: newId,
      full_name: full_name.trim(),
      company_name: company_name ? company_name.trim() : "",
      email: email.toLowerCase().trim(),
      phone: phone ? phone.trim() : "",
      whatsapp: whatsapp ? whatsapp.trim() : "",
      country: country || "Worldwide",
      category: category || "General",
      product_interest: product_interest || "",
      lead_type: lead_type || "contact",
      quantity: quantity || "Sampling Only",
      message: message.trim(),
      file_url: file_url || "",
      source: source || "Direct Website",
      landing_page: landing_page || "",
      utm_source: utm_source || "",
      utm_medium: utm_medium || "",
      utm_campaign: utm_campaign || "",
      created_at: new Date().toISOString()
    };

    let emailStatus = 'pending';
    let emailError = '';
    let customerEmailStatus = 'none';

    try {
      const emailResult = await sendInquiryNotification(env, leadPayload);
      if (emailResult.success) {
        emailStatus = emailResult.adminResult.simulated ? 'simulated' : 'sent';
        customerEmailStatus = emailResult.customerResult?.success ? 'sent' : (emailResult.customerResult?.skipped ? 'skipped' : 'failed');
      } else {
        emailStatus = 'failed';
        emailError = emailResult.error || 'Email dispatch failed';
      }
    } catch (mailErr) {
      console.error("Email notification dispatch error:", mailErr);
      emailStatus = 'failed';
      emailError = mailErr.message || 'Unknown email error';
    }

    // 6. Update Email Status in D1
    if (newId) {
      try {
        await db
          .prepare(
            `UPDATE inquiries SET
              email_status = ?,
              email_error = ?,
              email_sent_at = CASE WHEN ? = 'sent' OR ? = 'simulated' THEN CURRENT_TIMESTAMP ELSE email_sent_at END,
              customer_email_status = ?
            WHERE id = ?`
          )
          .bind(emailStatus, emailError, emailStatus, emailStatus, customerEmailStatus, newId)
          .run();
      } catch (updateErr) {
        console.warn("Failed to update inquiry email status in D1:", updateErr);
      }
    }

    return jsonResponse(
      {
        success: true,
        message: "Manufacturing quote request received. Our technical team has been notified and will review your specifications.",
        id: newId,
        email_status: emailStatus
      },
      201
    );
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

function csvEscape(val) {
  if (val == null) return '""';
  const raw = String(val);
  const str = (/^[=+@\-\t\r]/.test(raw) ? "'" + raw : raw).replace(/"/g, '""');
  return `"${str}"`;
}

function safeParseJSON(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      ...headers
    },
  });
}
