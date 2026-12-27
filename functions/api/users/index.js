import { ROLES } from '../../../lib/auth.js';
import { hashPassword } from '../_security.js';
// Cloudflare Pages Function: /api/users
// List users and create new admin or editor user

export async function onRequestGet(context) {
  const { env, data } = context;
  const db = env.DB || env.apparel_db;

  if (!db) {
    return jsonResponse({ error: "D1 database binding not found" }, 500);
  }

  try {
    const { results } = await db
      .prepare("SELECT id, email, name, role, created_at FROM users ORDER BY id ASC")
      .all();

    return jsonResponse({ success: true, data: results });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env, data } = context;
  const currentUser = data?.user;

  // Only admin role can create new users
  if (currentUser && currentUser.role !== "admin") {
    return jsonResponse({ error: "Forbidden: Only Master Administrators can add users" }, 403);
  }

  const db = env.DB || env.apparel_db;
  if (!db) {
    return jsonResponse({ error: "D1 database binding not found" }, 500);
  }

  try {
    const body = await request.json();
    const { email, name, role, password } = body;

    if (!email || !name || !password) {
      return jsonResponse({ error: "Name, email, and password are required" }, 400);
    }

    if (password.length < 6) {
      return jsonResponse({ error: "Password must be at least 6 characters long" }, 400);
    }

    const cleanEmail = email.toLowerCase().trim();
    if (!ROLES.includes(role)) return jsonResponse({error:'Invalid role'},400);
    const cleanRole = role;

    // Check if email already exists
    const existing = await db
      .prepare("SELECT id FROM users WHERE email = ?")
      .bind(cleanEmail)
      .first();

    if (existing) {
      return jsonResponse({ error: "A user with this email address already exists" }, 409);
    }

    // Hash password with SHA-256
    const passwordHash = await hashPassword(password);

    const result = await db
      .prepare(
        "INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)"
      )
      .bind(cleanEmail, passwordHash, name.trim(), cleanRole)
      .run();

    const newId = result.meta?.last_row_id;

    // Log activity
    try {
      await db
        .prepare(
          "INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)"
        )
        .bind(
          currentUser?.name || "Administrator",
          currentUser?.email || "admin@example.com",
          "CREATE",
          "user",
          String(newId || cleanEmail),
          `Created user "${name.trim()}" (${cleanEmail}) with role "${cleanRole}"`
        )
        .run();
    } catch (e) {}

    return jsonResponse({
      success: true,
      data: {
        id: newId,
        email: cleanEmail,
        name: name.trim(),
        role: cleanRole,
        created_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

async function sha256(str) {
  const msgBuffer = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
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
