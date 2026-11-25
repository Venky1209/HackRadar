import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  SESSION_SECONDS,
  clearLoginFailures,
  createSessionValue,
  isAdminConfigured,
  isValidAdminPassword,
  loginLockedFor,
  recordLoginFailure,
} from "@/lib/admin";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  if (!isAdminConfigured()) {
    return NextResponse.json({ message: "Admin is switched off: ADMIN_PASSWORD (16+ characters) is not set on the server." }, { status: 503 });
  }

  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  const ip = clientIp(request);
  const locked = loginLockedFor(ip);
  if (locked) {
    return NextResponse.json({ message: `Too many wrong tries. Wait ${Math.ceil(locked / 60)} minutes.` }, { status: 429 });
  }

  const body = (await request.json().catch(() => ({}))) as { password?: string };
  if (!isValidAdminPassword(body.password)) {
    recordLoginFailure(ip);
    await sleep(1000);
    return NextResponse.json({ message: "Wrong password." }, { status: 401 });
  }

  clearLoginFailures(ip);
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: createSessionValue(),
    path: "/",
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_SECONDS,
  });
  return response;
}
