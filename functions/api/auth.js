import { signJWT, ROLES } from '../../lib/auth.js';
import { hashPassword, verifyPassword, checkRateLimit, getClientIp } from './_security.js';
// Cloudflare Pages Function: /api/auth
// Login and Session Verification using Web Crypto & D1

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) return jsonResponse({error:'Authentication unavailable'},503);
    if (!checkRateLimit(getClientIp(request),'login',10,60000)) return jsonResponse({error:'Please try again later'},429);
    const { email, password } = await request.json();

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password || password.length > 1024) {
      return jsonResponse({ error: "Email and password are required" }, 400);
    }

    const db = env.DB || env.apparel_db;
    if (!db) {
      return jsonResponse({ error: "Database binding (DB) not configured in Cloudflare environment" }, 500);
    }

    // Hash the input password using SHA-256
    

    // Query user from D1 database
    const user = await db
      .prepare("SELECT id, email, name, role, password_hash, is_active, session_version FROM users WHERE email = ?")
      .bind(email.toLowerCase().trim())
      .first();

    if (!user || user.is_active !== 1 || !ROLES.includes(user.role) || !(await verifyPassword(password,user.password_hash)).valid) {
      return jsonResponse({ error: "Invalid email or password" }, 401);
    }

    // Generate JWT token (valid for 7 days)
    const secret = env.JWT_SECRET;
    const payload = {
      userId: user.id,
      iat: Math.floor(Date.now()/1000),
      version: user.session_version,
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
    };

    const token = await signJWT(payload, secret);

    return jsonResponse({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    return jsonResponse({ error: "Authentication unavailable" }, 500);
  }
}

export async function onRequestGet(context) {
  // Check active session
  const user = context.data?.user;
  if (!user) {
    return jsonResponse({ authenticated: false }, 401);
  }
  return jsonResponse({ authenticated: true, user });
}

export async function onRequestPut(context) {
  // Change password for currently authenticated user
  const { request, env, data } = context;
  const currentUser = data?.user;

  if (!currentUser || !currentUser.userId) {
    return jsonResponse({ error: "Unauthorized: Please log in first" }, 401);
  }

  const db = env.DB || env.apparel_db;
  if (!db) {
    return jsonResponse({ error: "Database binding (DB) not configured in Cloudflare environment" }, 500);
  }

  try {
    const { currentPassword, newPassword } = await request.json();

    if (!newPassword || newPassword.length < 6) {
      return jsonResponse({ error: "New password must be at least 6 characters long" }, 400);
    }

    // Verify current user record
    const user = await db
      .prepare("SELECT id, email, name, role, password_hash, is_active, session_version FROM users WHERE id = ?")
      .bind(currentUser.userId)
      .first();

    if (!user) {
      return jsonResponse({ error: "User account not found" }, 404);
    }

    // Verify current password if provided
    if (!currentPassword) return jsonResponse({error:"Current password is required"},400);
    if (currentPassword) {
      const verified = await verifyPassword(currentPassword,user.password_hash);
      if (!verified.valid) {
        return jsonResponse({ error: "Current password is incorrect" }, 400);
      }
    }

    // Hash and update new password
    const newHash = await hashPassword(newPassword);
    await db
      .prepare("UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?")
      .bind(newHash, currentUser.userId)
      .run();

    // Log activity
    try {
      await db
        .prepare(
          "INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)"
        )
        .bind(
          user.name,
          user.email,
          "UPDATE",
          "user",
          String(user.id),
          `User "${user.name}" changed account password`
        )
        .run();
    } catch (e) {}

    return jsonResponse({ success: true, message: "Password updated successfully" });
  } catch (error) {
    return jsonResponse({ error: error.message || "Failed to update password" }, 500);
  }
}

// SHA-256 hash helper using Web Crypto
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
