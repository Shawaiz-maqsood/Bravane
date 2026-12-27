// Cloudflare Pages Function: /api/test-email
// Diagnostic endpoint to verify Resend API delivery

import { sendEmail } from "./_email.js";

export async function onRequest(context) {
  const { env, request } = context;

  const url = new URL(request.url);
  const targetEmail = url.searchParams.get("to") || env.ADMIN_NOTIFICATION_EMAIL || "shawaizmaqsood06@gmail.com";
  const apiKey = env.RESEND_API_KEY;

  if (!apiKey || apiKey === "re_xxxxxxxxx") {
    return new Response(JSON.stringify({
      success: false,
      error: "RESEND_API_KEY is not configured yet. Please replace 're_xxxxxxxxx' with your real API key in .dev.vars or Cloudflare Dashboard."
    }, null, 2), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const result = await sendEmail(env, {
    from: "Bravane Industry <onboarding@resend.dev>",
    to: targetEmail,
    subject: "Hello World — Bravane Industry Test Email",
    html: "<p>Congrats on sending your <strong>first email via Resend</strong> with Bravane Industry!</p>",
    text: "Congrats on sending your first email via Resend with Bravane Industry!"
  });

  return new Response(JSON.stringify(result, null, 2), {
    status: result.success ? 200 : 500,
    headers: { "Content-Type": "application/json" }
  });
}
