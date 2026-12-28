"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import BlueTickBadge from "@/components/BlueTickBadge";
import { eth, timeAgo } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { BlueTickRequest, BlueTickSettings } from "@/lib/types";

async function fetchBlueTickData(userId: string) {
  const supabase = supabaseBrowser();
  const [{ data: settings }, { data: reqs }] = await Promise.all([
    supabase
      .from("blue_tick_settings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("blue_tick_requests")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  return {
    price: Number((settings as BlueTickSettings | null)?.price_eth ?? 0.1),
    requests: (reqs as BlueTickRequest[]) ?? [],
  };
}

export default function BlueTickPanel() {
  const { profile, session, refreshProfile } = useAuth();
  const profileId = profile?.id;
  const [price, setPrice] = useState(0.1);
  const [requests, setRequests] = useState<BlueTickRequest[]>([]);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }
    const data = await fetchBlueTickData(profileId);
    setPrice(data.price);
    setRequests(data.requests);
    setLoading(false);
  }, [profileId]);

  useEffect(() => {
    let active = true;
    if (!profileId) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    fetchBlueTickData(profileId).then((data) => {
      if (!active) return;
      setPrice(data.price);
      setRequests(data.requests);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [profileId]);

  const email = session?.user.email ?? "";
  const emailVerified = Boolean(session?.user.email_confirmed_at);
  const pending = requests.find((r) => r.status === "pending");
  const latestRejected = requests.find((r) => r.status === "rejected");
  const canAfford = Number(profile?.balance_eth ?? 0) >= price;

  async function resendEmail() {
    if (!email) return;
    setResending(true);
    setMsg(null);
    const { error } = await supabaseBrowser().auth.resend({
      type: "signup",
      email,
    });
    setResending(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({
      ok: true,
      text: "Verification email sent. Check your inbox and spam folder.",
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !emailVerified) return;
    const trimmed = phone.trim();
    if (trimmed === "") {
      setMsg({ ok: false, text: "Enter your phone number with country code." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc("request_blue_tick", {
      p_phone: trimmed,
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setPhone("");
    setMsg({
      ok: true,
      text: "Request submitted. An admin will manually review your phone number.",
    });
    await refreshProfile();
    await load();
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";

  if (loading) {
    return <div className="panel-3d rounded-3xl p-6 text-sm text-muted">Loading blue tick status...</div>;
  }

  if (profile?.blue_tick) {
    return (
      <div className="panel-3d rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold">Blue tick</h2>
          <BlueTickBadge size={22} />
          <span className="rounded-full border border-sky-400/40 bg-sky-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-400">
            Verified
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Your account has a blue tick. The badge now appears next to your username across the marketplace.
        </p>
        {profile.blue_tick_since && (
          <p className="mt-2 text-xs text-slate-500">
            Verified {new Date(profile.blue_tick_since).toLocaleDateString()}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="panel-3d space-y-5 rounded-3xl p-6 sm:p-8">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold">Get a blue tick</h2>
          <span className="rounded-full border border-line bg-navy/70 px-3 py-1 text-xs font-semibold text-muted">
            {eth(price)} ETH
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Blue tick verification confirms your account and adds a blue badge next to your username.
          Requests are reviewed manually by an admin.
        </p>
      </div>

      {pending ? (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
          <p className="text-sm font-semibold text-amber-300">Pending admin review</p>
          <p className="mt-1 text-sm text-muted">
            Your request for <span className="font-mono text-fg">{pending.phone_number}</span> was
            submitted {timeAgo(pending.created_at)}.
          </p>
          <p className="mt-2 text-xs text-muted">
            {Number(pending.price_eth) > 0
              ? `${eth(pending.price_eth)} ETH is held and will be refunded in full if the request is declined.`
              : "No fee was charged for this request."}
          </p>
        </div>
      ) : (
        <>
          {latestRejected && (
            <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4">
              <p className="text-sm font-semibold text-rose-300">Previous request declined</p>
              {latestRejected.admin_note && (
                <p className="mt-1 text-sm text-muted">Admin note: {latestRejected.admin_note}</p>
              )}
              {Number(latestRejected.price_eth) > 0 && (
                <p className="mt-1 text-xs text-muted">
                  The {eth(latestRejected.price_eth)} ETH fee was refunded to your balance.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-navy/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Step 1</p>
              <p className="mt-1 text-sm font-semibold text-fg">Verify email</p>
              <p className="mt-1 text-xs text-muted">
                {emailVerified ? (
                  <span className="text-emerald-400">Verified: {email}</span>
                ) : (
                  <span className="text-amber-400">Not verified</span>
                )}
              </p>
              {!emailVerified && (
                <button
                  type="button"
                  disabled={resending || !email}
                  onClick={resendEmail}
                  className="mt-3 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent/50 disabled:opacity-50"
                >
                  {resending ? "Sending..." : "Resend verification email"}
                </button>
              )}
            </div>
            <div className="rounded-2xl border border-line bg-navy/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Step 2</p>
              <p className="mt-1 text-sm font-semibold text-fg">Submit phone number</p>
              <p className="mt-1 text-xs text-muted">
                Include your country code. An admin reviews the number manually before approving.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-navy/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Step 3</p>
              <p className="mt-1 text-sm font-semibold text-fg">Pay {eth(price)} ETH</p>
              <p className="mt-1 text-xs text-muted">
                Balance: <span className="font-semibold text-fg">{eth(profile?.balance_eth)} ETH</span>
                {!canAfford && price > 0 && (
                  <span className="mt-1 block text-rose-400">Insufficient balance. Deposit ETH first.</span>
                )}
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Phone number (with country code)
              </label>
              <input
                suppressHydrationWarning
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 123 4567"
                autoComplete="tel"
                inputMode="tel"
                maxLength={24}
                className={input}
              />
            </div>
            <p className="text-xs leading-relaxed text-muted">
              The fee is deducted from your platform balance when you submit. If the admin declines
              the request, the full fee is refunded automatically.
            </p>
            <button
              type="submit"
              disabled={busy || !emailVerified || phone.trim() === "" || (price > 0 && !canAfford)}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? "Submitting..." : `Request blue tick (${eth(price)} ETH)`}
            </button>
            {!emailVerified && (
              <p className="text-xs text-amber-400">
                Verify your email before submitting a blue tick request.
              </p>
            )}
          </form>
        </>
      )}

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>
      )}

      {requests.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Recent requests</h3>
          <ul className="space-y-2">
            {requests.slice(0, 5).map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-navy/50 px-3 py-2 text-xs"
              >
                <span className="font-mono text-fg">{r.phone_number}</span>
                <span className="text-muted">
                  {timeAgo(r.created_at)} · {eth(r.price_eth)} ETH
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold capitalize ${
                    r.status === "approved"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : r.status === "rejected"
                        ? "bg-rose-500/15 text-rose-400"
                        : "bg-amber-500/15 text-amber-400"
                  }`}
                >
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
