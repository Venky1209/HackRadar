// Admin auth. One password, kept only in the host's env (ADMIN_PASSWORD), never in the repo.
// The session cookie is "<expiry>.<HMAC of expiry>", signed with a key derived from the password,
// so it cannot be forged by hand and every session dies when the password changes.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "hackradar_admin_session";
export const SESSION_SECONDS = 60 * 60 * 8;
const MIN_PASSWORD_LENGTH = 16;

function adminPassword() {
  const value = process.env.ADMIN_PASSWORD?.trim();
  // A short or missing password disables admin entirely rather than leaving it guessable.
  return value && value.length >= MIN_PASSWORD_LENGTH ? value : null;
}

export function isAdminConfigured() {
  return adminPassword() !== null;
}

function signingKey(password: string) {
  return createHash("sha256").update(`hackradar-admin-session:${password}`).digest();
}

function sign(payload: string, password: string) {
  return createHmac("sha256", signingKey(password)).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  // Hash both sides first so lengths match and timing says nothing about the secret.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function isValidAdminPassword(input: string | null | undefined) {
  const expected = adminPassword();
  if (!expected || !input) return false;
  return safeEqual(input.trim(), expected);
}

export function createSessionValue(now = Date.now()) {
  const password = adminPassword();
  if (!password) throw new Error("Admin is not configured.");
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${sign(expires, password)}`;
}

export function isValidSessionValue(value: string | null | undefined, now = Date.now()) {
  const password = adminPassword();
  if (!password || !value) return false;
  const [expires, signature] = value.split(".");
  if (!expires || !signature || !/^\d+$/.test(expires)) return false;
  if (Number(expires) * 1000 < now) return false;
  return safeEqual(signature, sign(expires, password));
}

function cookieFromHeader(header: string | null, name: string) {
  for (const part of (header ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// Mutations must come from this site's own pages: blocks cross-site form posts on top of SameSite.
function isSameOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host || new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export function isAdminRequest(request: Request) {
  return isSameOrigin(request) && isValidSessionValue(cookieFromHeader(request.headers.get("cookie"), ADMIN_COOKIE));
}

export async function isAdminCookiePresent() {
  const cookieStore = await cookies();
  return isValidSessionValue(cookieStore.get(ADMIN_COOKIE)?.value);
}

// Failed-login throttle. Serverless instances do not share memory, so this only slows a guesser
// down; the real protection is that a 16+ character password cannot be guessed.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

export function loginLockedFor(ip: string, now = Date.now()) {
  const entry = failures.get(ip);
  if (!entry || entry.count < MAX_FAILURES) return 0;
  if (entry.until < now) {
    failures.delete(ip);
    return 0;
  }
  return Math.ceil((entry.until - now) / 1000);
}

export function recordLoginFailure(ip: string, now = Date.now()) {
  const entry = failures.get(ip) ?? { count: 0, until: 0 };
  entry.count += 1;
  entry.until = now + LOCK_MS;
  failures.set(ip, entry);
}

export function clearLoginFailures(ip: string) {
  failures.delete(ip);
}
