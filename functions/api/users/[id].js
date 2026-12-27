import { ROLES } from '../../../lib/auth.js';
import { hashPassword } from '../_security.js';
// Cloudflare Pages Function: /api/users/:id
// Manage individual user (Get, Update, Reset Password, Delete)

export async function onRequestGet(context) {
  const { params, env } = context;
  const id = params.id;
  const db = env.DB || env.apparel_db;

  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const user = await db
      .prepare("SELECT id, email, name, role, created_at FROM users WHERE id = ?")
      .bind(id)
      .first();

    if (!user) return jsonResponse({ error: "User not found" }, 404);

    return jsonResponse({ success: true, data: user });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { params, request, env, data } = context;
  const id = params.id;
  const currentUser = data?.user;

  // Only admin or the user themselves can update their profile
  if (currentUser && currentUser.role !== "admin" && String(currentUser.userId) !== String(id)) {
    return jsonResponse({ error: "Forbidden: You do not have permission to modify this user" }, 403);
  }

  const db = env.DB || env.apparel_db;
  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const body = await request.json();
    const { name, email, role, password } = body;

    const existing = await db
      .prepare("SELECT id, email, name, role FROM users WHERE id = ?")
      .bind(id)
      .first();

    if (!existing) return jsonResponse({ error: "User not found" }, 404);

    const updatedName = name !== undefined ? name.trim() : existing.name;
    const updatedEmail = email !== undefined ? email.toLowerCase().trim() : existing.email;
    // Only master admins can change roles
    if (role !== undefined && !ROLES.includes(role)) return jsonResponse({error:'Invalid role'},400);
    const updatedRole = role || existing.role;

    if (password) {
      if (password.length < 6) {
        return jsonResponse({ error: "Password must be at least 6 characters long" }, 400);
      }
      const newHash = await hashPassword(password);
      await db
        .prepare(
          "UPDATE users SET name = ?, email = ?, role = ?, password_hash = ?, session_version = session_version + 1 WHERE id = ?"
        )
        .bind(updatedName, updatedEmail, updatedRole, newHash, id)
        .run();
    } else {
      await db
        .prepare("UPDATE users SET name = ?, email = ?, role = ?, session_version = session_version + 1 WHERE id = ?")
        .bind(updatedName, updatedEmail, updatedRole, id)
        .run();
    }

    if (body.is_active !== undefined) await db.prepare('UPDATE users SET is_active = ?, session_version = session_version + 1 WHERE id = ?').bind(body.is_active ? 1 : 0,id).run();
    // Log activity
    try {
      await db
        .prepare(
          "INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)"
        )
        .bind(
          currentUser?.name || "Administrator",
          currentUser?.email || "admin@example.com",
          "UPDATE",
          "user",
          String(id),
          `Updated user "${updatedName}" (${updatedEmail})${password ? " (Password Reset)" : ""}`
        )
        .run();
    } catch (e) {}

    return jsonResponse({
      success: true,
      data: {
        id: Number(id),
        email: updatedEmail,
        name: updatedName,
        role: updatedRole,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

export async function onRequestDelete(context) {
  const { params, env, data } = context;
  const id = params.id;
  const currentUser = data?.user;

  if (currentUser && currentUser.role !== "admin") {
    return jsonResponse({ error: "Forbidden: Only Master Administrators can delete users" }, 403);
  }

  // Prevent admin from deleting themselves
  if (currentUser && String(currentUser.userId) === String(id)) {
    return jsonResponse({ error: "Cannot delete your own active administrator account" }, 400);
  }

  const db = env.DB || env.apparel_db;
  if (!db) return jsonResponse({ error: "D1 database not bound" }, 500);

  try {
    const existing = await db
      .prepare("SELECT id, name, email FROM users WHERE id = ?")
      .bind(id)
      .first();

    if (!existing) return jsonResponse({ error: "User not found" }, 404);

    await db.prepare("DELETE FROM users WHERE id = ?").bind(id).run();

    // Log activity
    try {
      await db
        .prepare(
          "INSERT INTO activity_logs (user_name, user_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)"
        )
        .bind(
          currentUser?.name || "Administrator",
          currentUser?.email || "admin@example.com",
          "DELETE",
          "user",
          String(id),
          `Deleted user "${existing.name}" (${existing.email})`
        )
        .run();
    } catch (e) {}

    return jsonResponse({ success: true, message: `User ${existing.name} deleted successfully` });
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
