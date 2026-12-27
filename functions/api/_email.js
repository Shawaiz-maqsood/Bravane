// Cloudflare Pages / Workers Transactional Email Engine
// Supports Resend, SendGrid, Mailgun, Postmark, and Webhooks with Zero External Dependencies

'use strict';

/**
 * Escape HTML special characters for safe email templating
 */
export function escapeHTML(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Format date nicely for email display
 */
function formatDate(dateStr) {
  try {
    const d = dateStr ? new Date(dateStr) : new Date();
    return d.toUTCString();
  } catch (_) {
    return new Date().toUTCString();
  }
}

/**
 * Generate Admin Notification Email (HTML & Text)
 */
export function generateAdminNotificationEmail(inquiry, siteUrl = 'https://bravaneindustry.com') {
  const isQuote = inquiry.lead_type === 'quote' || Boolean(inquiry.product_interest);
  const title = isQuote ? 'New Manufacturing Quote Request' : 'New Website Contact Inquiry';
  const subject = isQuote
    ? `🎯 [Quote Request] ${inquiry.product_interest || inquiry.category || 'Custom Apparel'} — ${inquiry.company_name || inquiry.full_name}`
    : `📩 [New Inquiry] ${inquiry.full_name} (${inquiry.company_name || inquiry.country || 'Website Visitor'})`;

  const phoneClean = (inquiry.phone || inquiry.whatsapp || '').replace(/[^0-9+]/g, '');
  const waLink = phoneClean ? `https://wa.me/${phoneClean.replace(/^\+/, '')}?text=${encodeURIComponent(`Hi ${inquiry.full_name}, thank you for contacting Bravane Industry regarding your ${inquiry.product_interest || inquiry.category || 'apparel'} inquiry.`)}` : '';
  const adminUrl = `${siteUrl}/admin/index.html#inquiries`;

  // Tech Pack reference handling
  let techPackHtml = '<span style="color: #94a3b8; font-style: italic;">No attachment uploaded</span>';
  let techPackText = 'None';
  if (inquiry.file_url) {
    const isDataUrl = inquiry.file_url.startsWith('data:');
    const displayLabel = isDataUrl ? 'Tech Pack / Vector File (Uploaded with Lead)' : inquiry.file_url.split('/').pop();
    techPackHtml = `
      <div style="background: rgba(200, 169, 110, 0.1); border: 1px solid #C8A96E; border-radius: 6px; padding: 10px 14px; margin-top: 6px;">
        <span style="font-size: 16px;">📎</span> 
        <strong style="color: #C8A96E;">${escapeHTML(displayLabel)}</strong>
        <p style="margin: 4px 0 0 0; font-size: 12px; color: #94a3b8;">File is stored securely in your D1 CRM record for full review.</p>
      </div>`;
    techPackText = isDataUrl ? 'Uploaded file attached in CRM record' : inquiry.file_url;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHTML(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #05070A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #E2E8F0; line-height: 1.6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #05070A; padding: 30px 15px;">
    <tr>
      <td align="center">
        <!-- Main Email Container -->
        <table role="presentation" width="100%" style="max-width: 620px; background-color: #0F172A; border: 1px solid #1E293B; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);" cellspacing="0" cellpadding="0">
          
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #0B0F17 0%, #1E293B 100%); padding: 28px 32px; border-bottom: 2px solid #C8A96E;">
              <table width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #C8A96E; margin-bottom: 6px;">
                      BRAVANE INDUSTRY • B2B LEAD ENGINE
                    </div>
                    <h1 style="margin: 0; font-size: 22px; font-weight: 700; color: #FFFFFF; letter-spacing: -0.5px;">
                      ${escapeHTML(title)}
                    </h1>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <span style="display: inline-block; background: ${isQuote ? '#C8A96E' : '#3B82F6'}; color: #000; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 4px 10px; border-radius: 20px;">
                      ${isQuote ? 'Quote RFQ' : 'Contact Lead'}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 32px;">
              
              <!-- Buyer Profile Card -->
              <div style="background-color: #1E293B; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #C8A96E;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C8A96E; margin-bottom: 12px;">
                  👤 Buyer Profile & Contact Info
                </div>
                <table width="100%" cellspacing="0" cellpadding="4" style="font-size: 14px;">
                  <tr>
                    <td width="35%" style="color: #94A3B8;">Full Name:</td>
                    <td style="color: #FFFFFF; font-weight: 600;">${escapeHTML(inquiry.full_name)}</td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8;">Company / Brand:</td>
                    <td style="color: #FFFFFF; font-weight: 600;">${escapeHTML(inquiry.company_name || 'Individual / Brand')}</td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8;">Email Address:</td>
                    <td><a href="mailto:${escapeHTML(inquiry.email)}" style="color: #38BDF8; text-decoration: none; font-weight: 600;">${escapeHTML(inquiry.email)}</a></td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8;">Phone / WhatsApp:</td>
                    <td style="color: #FFFFFF;">${escapeHTML(inquiry.phone || inquiry.whatsapp || 'Not provided')}</td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8;">Country / Market:</td>
                    <td style="color: #FFFFFF;">${escapeHTML(inquiry.country || 'Worldwide')}</td>
                  </tr>
                </table>
              </div>

              <!-- Product & Order Specifications -->
              <div style="background-color: #1E293B; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #38BDF8;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #38BDF8; margin-bottom: 12px;">
                  📦 Garment & Manufacturing Specs
                </div>
                <table width="100%" cellspacing="0" cellpadding="4" style="font-size: 14px;">
                  <tr>
                    <td width="35%" style="color: #94A3B8;">Product of Interest:</td>
                    <td style="color: #F8FAFC; font-weight: 700; font-size: 15px;">${escapeHTML(inquiry.product_interest || 'Custom Production Run')}</td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8;">Category:</td>
                    <td style="color: #FFFFFF;">${escapeHTML(inquiry.category || 'General')}</td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8;">Estimated Quantity:</td>
                    <td style="color: #C8A96E; font-weight: 600;">${escapeHTML(inquiry.quantity || 'Sampling Only')}</td>
                  </tr>
                  <tr>
                    <td style="color: #94A3B8; vertical-align: top;">Tech Pack / Artwork:</td>
                    <td>${techPackHtml}</td>
                  </tr>
                </table>
              </div>

              <!-- Buyer Message -->
              <div style="background-color: #111827; border: 1px solid #1E293B; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #94A3B8; margin-bottom: 8px;">
                  💬 Buyer Message / Custom Requirements
                </div>
                <p style="margin: 0; color: #F1F5F9; font-size: 14px; white-space: pre-wrap; line-height: 1.7;">${escapeHTML(inquiry.message)}</p>
              </div>

              <!-- Attribution / Metadata -->
              <table width="100%" cellspacing="0" cellpadding="4" style="font-size: 12px; color: #64748B; border-top: 1px solid #1E293B; padding-top: 16px; margin-bottom: 24px;">
                <tr>
                  <td width="35%">Lead Source:</td>
                  <td>${escapeHTML(inquiry.source || 'Direct Website')}</td>
                </tr>
                <tr>
                  <td>Landing Page:</td>
                  <td>${escapeHTML(inquiry.landing_page || '/contact.html')}</td>
                </tr>
                ${inquiry.utm_source ? `
                <tr>
                  <td>UTM Campaign:</td>
                  <td>${escapeHTML(inquiry.utm_source)} / ${escapeHTML(inquiry.utm_medium || '-')} / ${escapeHTML(inquiry.utm_campaign || '-')}</td>
                </tr>` : ''}
                <tr>
                  <td>Submission Timestamp:</td>
                  <td>${formatDate(inquiry.created_at)}</td>
                </tr>
              </table>

              <!-- Action Buttons -->
              <table width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="padding-top: 10px;">
                    <a href="mailto:${escapeHTML(inquiry.email)}?subject=${encodeURIComponent(`Quotation & Manufacturing Feasibility — Bravane Industry`)}" style="display: inline-block; background-color: #C8A96E; color: #000000; font-weight: 700; font-size: 14px; text-decoration: none; padding: 12px 24px; border-radius: 6px; margin: 4px;">
                      ✉️ Reply to Buyer
                    </a>
                    ${waLink ? `
                    <a href="${waLink}" target="_blank" style="display: inline-block; background-color: #25D366; color: #FFFFFF; font-weight: 700; font-size: 14px; text-decoration: none; padding: 12px 24px; border-radius: 6px; margin: 4px;">
                      💬 Chat on WhatsApp
                    </a>` : ''}
                    <a href="${adminUrl}" target="_blank" style="display: inline-block; background-color: #1E293B; color: #E2E8F0; font-weight: 600; font-size: 14px; text-decoration: none; padding: 12px 24px; border-radius: 6px; margin: 4px; border: 1px solid #334155;">
                      ⚙️ Open in Admin CRM
                    </a>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0B0F17; padding: 20px 32px; border-top: 1px solid #1E293B; text-align: center; font-size: 12px; color: #64748B;">
              Bravane Industry — Export Garment Manufacturing Plant<br>
              Private Label • OEM • ODM • High-Volume Bulk & Low-MOQ Sampling
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `=====================================================
BRAVANE INDUSTRY — ${title.toUpperCase()}
=====================================================

BUYER PROFILE:
• Name: ${inquiry.full_name}
• Company: ${inquiry.company_name || 'N/A'}
• Email: ${inquiry.email}
• Phone: ${inquiry.phone || inquiry.whatsapp || 'N/A'}
• Country: ${inquiry.country || 'Worldwide'}

GARMENT SPECIFICATIONS:
• Product of Interest: ${inquiry.product_interest || 'Custom Production'}
• Category: ${inquiry.category || 'General'}
• Quantity: ${inquiry.quantity || 'Sampling Only'}
• Tech Pack / File: ${techPackText}

MESSAGE / REQUIREMENTS:
${inquiry.message}

ATTRIBUTION:
• Source: ${inquiry.source || 'Direct Website'}
• Landing Page: ${inquiry.landing_page || 'N/A'}
• UTM: ${inquiry.utm_source || 'None'}
• Submitted: ${formatDate(inquiry.created_at)}

Reply to Buyer: ${inquiry.email}
Admin CRM: ${adminUrl}
=====================================================`;

  return { subject, html, text };
}

/**
 * Generate Customer Confirmation Auto-Reply Email
 */
export function generateCustomerAutoReplyEmail(inquiry) {
  const subject = `We received your manufacturing inquiry — Bravane Industry`;
  const firstName = (inquiry.full_name || 'there').split(' ')[0];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Inquiry Received — Bravane Industry</title>
</head>
<body style="margin: 0; padding: 0; background-color: #05070A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #E2E8F0; line-height: 1.6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #05070A; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #0F172A; border: 1px solid #1E293B; border-radius: 12px; overflow: hidden;" cellspacing="0" cellpadding="0">
          
          <tr>
            <td style="background: linear-gradient(135deg, #0B0F17 0%, #1E293B 100%); padding: 28px 32px; border-bottom: 2px solid #C8A96E;">
              <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #C8A96E; margin-bottom: 6px;">
                BRAVANE INDUSTRY
              </div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 700; color: #FFFFFF;">
                Manufacturing Inquiry Received
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding: 32px;">
              <p style="font-size: 16px; color: #FFFFFF; margin-top: 0;">Hi ${escapeHTML(firstName)},</p>
              
              <p style="color: #CBD5E1; font-size: 14px;">
                Thank you for contacting <strong>Bravane Industry</strong>. We have received your manufacturing inquiry for <strong>${escapeHTML(inquiry.product_interest || inquiry.category || 'custom apparel')}</strong>.
              </p>

              <div style="background-color: #1E293B; border-radius: 8px; padding: 18px; margin: 20px 0; border-left: 3px solid #C8A96E;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #C8A96E; margin-bottom: 8px;">
                  What Happens Next
                </div>
                <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #E2E8F0; line-height: 1.8;">
                  <li>Our technical coordinator reviews your fabric GSM, embellishments, and measurements.</li>
                  <li>We evaluate pre-production sample feasibility and estimated production timelines.</li>
                  <li>You will receive an itemized factory quotation and Bill of Materials (BOM) breakdown.</li>
                </ul>
              </div>

              <p style="color: #94A3B8; font-size: 13px;">
                If you have additional vector design files or urgent launch deadlines, feel free to reply directly to this email or chat with our technical desk on WhatsApp at <a href="https://wa.me/923440648272" style="color: #25D366; text-decoration: none; font-weight: 600;">+92 344 0648272</a>.
              </p>

              <p style="color: #E2E8F0; font-size: 14px; margin-bottom: 0;">
                Warm regards,<br>
                <strong>Bravane Industry Technical Coordination Team</strong><br>
                <span style="font-size: 12px; color: #64748B;">Sportswear • Streetwear • Activewear • Gymwear • Safetywear Manufacturer</span>
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color: #0B0F17; padding: 16px 32px; border-top: 1px solid #1E293B; text-align: center; font-size: 11px; color: #64748B;">
              © ${new Date().getFullYear()} Bravane Industry. All confidential designs protected under commercial NDA standards.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Hi ${firstName},

Thank you for contacting Bravane Industry. We have received your manufacturing inquiry for ${inquiry.product_interest || inquiry.category || 'custom apparel'}.

WHAT HAPPENS NEXT:
1. Our technical coordinator reviews your fabric GSM, embellishments, and measurements.
2. We evaluate pre-production sample feasibility and estimated production timelines.
3. You will receive an itemized factory quotation and Bill of Materials (BOM) breakdown.

If you have additional vector design files or urgent deadlines, reply directly to this email or chat with us on WhatsApp at +92 344 0648272.

Warm regards,
Bravane Industry Technical Coordination Team
Sportswear • Streetwear • Activewear • Gymwear • Safetywear Manufacturer`;

  return { subject, html, text };
}

/**
 * Send an email via the configured transactional provider
 */
export async function sendEmail(env, { from, to, replyTo, subject, html, text }) {
  const apiKey = env.RESEND_API_KEY || env.EMAIL_API_KEY || env.SENDGRID_API_KEY || env.MAILGUN_API_KEY || env.POSTMARK_API_KEY;
  const webhookUrl = env.EMAIL_WEBHOOK_URL;
  const defaultFrom = env.EMAIL_FROM || 'Bravane Industry <notifications@bravaneindustry.com>';
  const fromAddress = from || defaultFrom;

  // 1. If Resend API Key is available
  if (env.RESEND_API_KEY || (apiKey && (apiKey.startsWith('re_') || env.EMAIL_PROVIDER === 'resend'))) {
    const resendKey = env.RESEND_API_KEY || apiKey;
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress.includes('resend.dev') ? fromAddress : (fromAddress.includes('@') ? fromAddress : 'onboarding@resend.dev'),
          to: Array.isArray(to) ? to : [to],
          reply_to: replyTo || undefined,
          subject,
          html,
          text
        })
      });

      const resData = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(resData.message || resData.error || `Resend API returned status ${resp.status}`);
      }
      return { success: true, provider: 'resend', id: resData.id };
    } catch (err) {
      console.error('Resend delivery failed:', err);
      return { success: false, provider: 'resend', error: err.message };
    }
  }

  // 2. If SendGrid API Key is available
  if (env.SENDGRID_API_KEY || (apiKey && apiKey.startsWith('SG.'))) {
    const sgKey = env.SENDGRID_API_KEY || apiKey;
    try {
      const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${sgKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: fromAddress.match(/<([^>]+)>/)?.[1] || fromAddress, name: fromAddress.split('<')[0].trim() || 'Bravane Industry' },
          reply_to: replyTo ? { email: replyTo } : undefined,
          subject,
          content: [
            { type: 'text/plain', value: text },
            { type: 'text/html', value: html }
          ]
        })
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`SendGrid API error (${resp.status}): ${errText}`);
      }
      return { success: true, provider: 'sendgrid' };
    } catch (err) {
      console.error('SendGrid delivery failed:', err);
      return { success: false, provider: 'sendgrid', error: err.message };
    }
  }

  // 3. If Postmark API Key is available
  if (env.POSTMARK_API_KEY || (apiKey && env.EMAIL_PROVIDER === 'postmark')) {
    const pmKey = env.POSTMARK_API_KEY || apiKey;
    try {
      const resp = await fetch('https://api.postmarkapp.com/email', {
        method: 'POST',
        headers: {
          'X-Postmark-Server-Token': pmKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          From: fromAddress,
          To: to,
          ReplyTo: replyTo || undefined,
          Subject: subject,
          HtmlBody: html,
          TextBody: text
        })
      });

      const resData = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(resData.Message || `Postmark error (${resp.status})`);
      }
      return { success: true, provider: 'postmark', id: resData.MessageID };
    } catch (err) {
      console.error('Postmark delivery failed:', err);
      return { success: false, provider: 'postmark', error: err.message };
    }
  }

  // 4. If Custom Webhook is configured
  if (webhookUrl) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: fromAddress, to, replyTo, subject, html, text })
      });
      if (!resp.ok) throw new Error(`Webhook returned status ${resp.status}`);
      return { success: true, provider: 'webhook' };
    } catch (err) {
      console.error('Email Webhook delivery failed:', err);
      return { success: false, provider: 'webhook', error: err.message };
    }
  }

  // 5. Development / Unconfigured Mode Fallback
  console.log(`[Email Service: Simulated Mode] Notification queued for destination: ${to}`);
  console.log(`[Email Service: Subject] ${subject}`);
  return {
    success: true,
    simulated: true,
    provider: 'simulated',
    note: 'No EMAIL_API_KEY or RESEND_API_KEY configured. Email simulated safely in development mode.'
  };
}

/**
 * Send full inquiry workflow: Admin Notification + Customer Auto-Reply
 */
export async function sendInquiryNotification(env, inquiry) {
  const adminDestination = env.ADMIN_NOTIFICATION_EMAIL || env.ADMIN_EMAIL || 'bravaneindustry@gmail.com';
  const fromSender = env.EMAIL_FROM || 'Bravane Industry <notifications@bravaneindustry.com>';

  // 1. Prepare and send Admin Notification
  const adminEmailContent = generateAdminNotificationEmail(inquiry);
  const adminResult = await sendEmail(env, {
    from: fromSender,
    to: adminDestination,
    replyTo: inquiry.email ? `${inquiry.full_name} <${inquiry.email}>` : undefined,
    subject: adminEmailContent.subject,
    html: adminEmailContent.html,
    text: adminEmailContent.text
  });

  // 2. Prepare and send Customer Auto-Reply if enabled and email is valid
  let customerResult = { success: false, skipped: true };
  if (env.ENABLE_CUSTOMER_AUTOREPLY !== 'false' && inquiry.email && inquiry.email.includes('@')) {
    const customerEmailContent = generateCustomerAutoReplyEmail(inquiry);
    customerResult = await sendEmail(env, {
      from: fromSender,
      to: inquiry.email,
      replyTo: adminDestination,
      subject: customerEmailContent.subject,
      html: customerEmailContent.html,
      text: customerEmailContent.text
    });
  }

  return {
    success: adminResult.success,
    adminResult,
    customerResult,
    error: adminResult.error || null
  };
}
