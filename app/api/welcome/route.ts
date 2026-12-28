import { NextResponse } from "next/server";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    if (hits.size > 500) {
      for (const [k, v] of hits) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = (forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "unknown").trim();
  if (isRateLimited(ip)) {
    return NextResponse.json({ sent: false, reason: "too many requests" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { email?: unknown; username?: unknown }
    | null;
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ sent: false, reason: "invalid email" }, { status: 400 });
  }

  const rawName = typeof body?.username === "string" ? body.username.trim() : "";
  const safeName = escapeHtml(rawName.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32) || "collector");

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return NextResponse.json({ sent: false, reason: "email not configured" });
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "Nova NFT <onboarding@resend.dev>",
        to: [email],
        subject: "Welcome to Nova NFT!",
        html: `<div style="font-family:sans-serif;max-width:520px;margin:auto">
          <h2>Welcome, ${safeName}!</h2>
          <p>Thank you for joining <b>Nova NFT</b>, the marketplace where you can mint, trade and collect digital art.</p>
          <p>Start by exploring the marketplace or minting your first NFT. Your wallet, offers and notifications are all in your dashboard.</p>
          <p>If you ever need help, the support chat on the site can reach a human in seconds.</p>
          <p style="color:#888;font-size:12px">You received this email because you signed up at Nova NFT.</p>
        </div>`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return NextResponse.json({ sent: res.ok });
  } catch {
    return NextResponse.json({ sent: false, reason: "email service unavailable" });
  }
}
