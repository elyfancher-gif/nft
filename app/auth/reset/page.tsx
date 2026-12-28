"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { BRAND } from "@/lib/config";

type Status = "checking" | "ready" | "invalid" | "done";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const supabase = supabaseBrowser();
    let active = true;
    let invalidTimer: ReturnType<typeof setTimeout> | null = null;

    const markReady = () => {
      if (invalidTimer) clearTimeout(invalidTimer);
      if (active) setStatus("ready");
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) {
        markReady();
      } else if (!invalidTimer) {
        invalidTimer = setTimeout(() => {
          if (active) setStatus((s) => (s === "checking" ? "invalid" : s));
        }, 1500);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
        markReady();
      }
    });

    return () => {
      active = false;
      if (invalidTimer) clearTimeout(invalidTimer);
      subscription.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (password.length < 6) {
      setMsg({ ok: false, text: "Password must be at least 6 characters." });
      return;
    }
    if (password !== confirmPassword) {
      setMsg({ ok: false, text: "Passwords do not match." });
      return;
    }
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setStatus("done");
    setPassword("");
    setConfirmPassword("");
    setMsg({ ok: true, text: "Password updated. Taking you to your dashboard..." });
    router.push("/dashboard");
    router.refresh();
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";
  const label = "mb-1.5 block text-xs font-medium text-muted";

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="title-3d text-center text-3xl font-extrabold">Choose a new password</h1>
      <p className="mt-2 text-center text-sm text-muted">
        Set a new password for your {BRAND} account.
      </p>

      <div className="panel-3d mt-8 rounded-3xl p-6 sm:p-8">
        {status === "checking" && (
          <p className="text-center text-sm text-muted">Checking your reset link...</p>
        )}

        {status === "invalid" && (
          <div className="space-y-4 text-center">
            <p className="text-sm text-rose-400">
              This password reset link is invalid or has expired.
            </p>
            <Link
              href="/auth"
              className="inline-block rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover"
            >
              Request a new reset link
            </Link>
          </div>
        )}

        {(status === "ready" || status === "done") && (
          <form suppressHydrationWarning onSubmit={submit} className="space-y-4">
            <div>
              <label className={label}>New password</label>
              <input
                suppressHydrationWarning
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                className={input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                disabled={status === "done" || busy}
              />
            </div>
            <div>
              <label className={label}>Confirm new password</label>
              <input
                suppressHydrationWarning
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                className={input}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                disabled={status === "done" || busy}
              />
            </div>
            <button
              disabled={busy || status === "done"}
              className="w-full rounded-xl bg-accent py-3 font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? "Updating..." : status === "done" ? "Password updated" : "Update password"}
            </button>
            {msg && (
              <p className={`text-center text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
                {msg.text}
              </p>
            )}
            <Link href="/auth" className="block text-center text-sm text-muted transition hover:text-accent">
              Back to sign in
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
