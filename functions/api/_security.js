// Centralized Backend Security Engine for Bravane Industry
// Cryptographic Password Hashing (PBKDF2-HMAC-SHA256), Rate Limiting, CORS & Input Sanitization

'use strict';

// ── 1. Cryptographic Password Hashing (PBKDF2-HMAC-SHA256) ──
const PBKDF2_ITERATIONS = 100000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/**
 * Generate a cryptographically secure salted PBKDF2-HMAC-SHA256 hash.
 * Output format: pbkdf2:100000:<salt_hex>:<hash_hex>
 */
export async function hashPassword(password) {
  if (!password || typeof password !== 'string') {
    throw new Error('Password must be a non-empty string');
  }

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    KEY_BYTES * 8
  );

  const saltHex = bufferToHex(salt);
  const hashHex = bufferToHex(new Uint8Array(derivedBits));

  return `pbkdf2:${PBKDF2_ITERATIONS}:${saltHex}:${hashHex}`;
}

/**
 * Verify a password against a stored hash.
 * Supports both new PBKDF2 hashes and legacy unsalted SHA-256 hashes for seamless migration.
 * Returns { valid: boolean, needsUpgrade: boolean }
 */
export async function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof password !== 'string' || typeof storedHash !== 'string') {
    return { valid: false, needsUpgrade: false };
  }

  // A. PBKDF2 format: pbkdf2:iterations:saltHex:hashHex
  if (storedHash.startsWith('pbkdf2:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 4) return { valid: false, needsUpgrade: false };

    const iterations = parseInt(parts[1], 10);
    const salt = hexToBuffer(parts[2]);
    const expectedHashHex = parts[3];

    if (!salt || isNaN(iterations) || !expectedHashHex) {
      return { valid: false, needsUpgrade: false };
    }

    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );

    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: iterations,
        hash: 'SHA-256',
      },
      baseKey,
      KEY_BYTES * 8
    );

    const actualHashHex = bufferToHex(new Uint8Array(derivedBits));
    const valid = timingSafeEqual(actualHashHex, expectedHashHex);
    return { valid, needsUpgrade: false };
  }

  // B. Legacy Unsalted SHA-256 hash (64 hex characters)
  if (storedHash.length === 64 && /^[0-9a-fA-F]{64}$/.test(storedHash)) {
    const enc = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', enc.encode(password));
    const actualHashHex = bufferToHex(new Uint8Array(hashBuffer));
    const valid = timingSafeEqual(actualHashHex.toLowerCase(), storedHash.toLowerCase());
    return { valid, needsUpgrade: valid }; // If valid legacy hash, mark for automatic upgrade to PBKDF2
  }

  return { valid: false, needsUpgrade: false };
}

/**
 * Constant-time comparison to prevent timing attacks
 */
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function bufferToHex(uint8Array) {
  return Array.from(uint8Array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBuffer(hexString) {
  if (!hexString || hexString.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hexString.length / 2);
  for (let i = 0; i < hexString.length; i += 2) {
    bytes[i / 2] = parseInt(hexString.substr(i, 2), 16);
  }
  return bytes;
}

// ── 2. In-Memory Sliding Window Rate Limiting ──
// Stores IP hit counters in Cloudflare Worker memory
const rateLimitMap = new Map();

/**
 * Rate limit checker for sensitive endpoints.
 * Returns true if allowed, false if limit exceeded.
 */
export function checkRateLimit(ip, endpoint, maxHits, windowMs) {
  if (!ip) return true; // Fallback if IP cannot be determined
  const key = `${endpoint}:${ip}`;
  const now = Date.now();
  const entry = rateLimitMap.get(key) || { count: 0, resetAt: now + windowMs };

  // Reset window if expired
  if (now > entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + windowMs;
    rateLimitMap.set(key, entry);
    // Cleanup old map entries periodically
    if (rateLimitMap.size > 2000) {
      for (const [k, v] of rateLimitMap.entries()) {
        if (now > v.resetAt) rateLimitMap.delete(k);
      }
    }
    return true;
  }

  entry.count += 1;
  rateLimitMap.set(key, entry);

  return entry.count <= maxHits;
}

/**
 * Extract Client IP from Cloudflare request headers
 */
export function getClientIp(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

// ── 3. Strict CORS & Origin Verification ──
const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(www\.)?bravaneindustry\.com$/,
  /^https:\/\/[a-z0-9-]+\.pages\.dev$/,
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
];

export function isAllowedOrigin(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin));
}

export function getCorsHeaders(request, isPublicRead = false) {
  const origin = request.headers.get('Origin');
  if (origin && isAllowedOrigin(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Allow-Credentials': 'true',
      'Vary': 'Origin',
    };
  }

  if (isPublicRead) {
    return {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
  }

  return {};
}

// ── 4. Input Sanitization & Validation ──
export function sanitizeString(val, maxLength = 1000) {
  if (val == null) return '';
  const str = String(val).trim();
  return str.slice(0, maxLength);
}

export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const re = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return re.test(email.trim()) && email.length <= 254;
}

export function sanitizeUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return '';
  const trimmed = urlStr.trim();

  // Allow safe binary / image Data URLs
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:application/')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx !== -1) {
      const header = trimmed.slice(0, commaIdx);
      if (/^data:(image\/(jpeg|jpg|png|webp|gif|svg\+xml|avif)|application\/(pdf|zip|x-zip-compressed|illustrator|postscript|octet-stream|vnd\.adobe\.photoshop))(;charset=[^;]+)?(;base64)?$/i.test(header)) {
        return trimmed;
      }
    }
    return ''; // Block dangerous data:text/html or unauthorized MIME types
  }

  // Allow safe relative paths
  if (trimmed.startsWith('assets/') || trimmed.startsWith('/') || trimmed.startsWith('./')) {
    return trimmed.replace(/\.\.\//g, ''); // Block path traversal
  }

  // Allow http/https only
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch (_) {}
  return '';
}

// ── 5. Standardized Safe JSON Responses ──
export function safeJsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      ...extraHeaders,
    },
  });
}

export function safeErrorResponse(userMessage, status = 500, extraHeaders = {}) {
  return safeJsonResponse({ error: userMessage }, status, extraHeaders);
}
