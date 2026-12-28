"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { BRAND } from "@/lib/config";

type Mode = "signin" | "signup" | "forgot";

export default function AuthPage() {
  const router = useRouter();
  const { profile, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!authLoading && profile) {
      router.replace("/dashboard");
    }
  }, [authLoading, profile, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const supabase = supabaseBrowser();

    if (mode === "forgot") {
      const emailValue = email.trim();
      if (!emailValue) {
        setBusy(false);
        setMsg({ ok: false, text: "Enter the email address for your account." });
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(emailValue, {
        redirectTo: `${window.location.origin}/auth/reset`,
      });
      setBusy(false);
      if (error) {
        setMsg({ ok: false, text: error.message });
        return;
      }
      setMsg({
        ok: true,
        text: "If an account exists for that email, a password reset link is on its way. Check your inbox and spam folder.",
      });
      return;
    }

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username: username || email.split("@")[0], display_name: displayName || username },
        },
      });
      if (!error) {
        fetch("/api/welcome", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, username: username || email.split("@")[0] }),
        }).catch(() => {});
      }
      setBusy(false);
      if (error) {
        setMsg({ ok: false, text: error.message });
        return;
      }
      if (data.session) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setMsg({
          ok: true,
          text: "Account created. Check your email to confirm, then sign in.",
        });
      }
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  if (authLoading || profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="panel-3d rounded-3xl p-10">
          <h1 className="title-3d text-2xl font-extrabold">
            {profile ? "Already signed in" : "Checking account..."}
          </h1>
          {profile && (
            <p className="mt-2 text-sm text-muted">Redirecting you to your dashboard.</p>
          )}
        </div>
      </div>
    );
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";

  return (
    <div className="mx-auto grid max-w-4xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center">
      <div className="hidden md:block">
        <h1 className="title-3d text-4xl font-extrabold leading-tight">
          The marketplace where art becomes an asset.
        </h1>
        <p className="mt-4 leading-relaxed text-muted">
          Mint in minutes, auction your work, and collect from creators around the world,
          all with a wallet built into your account.
        </p>
        <ul className="mt-6 space-y-2 text-sm text-muted">
          <li>20% royalty on every resale</li>
          <li>Custodial wallet with no crypto setup required</li>
          <li>Live auctions and instant offers</li>
        </ul>
      </div>
      <div>
        <h1 className="title-3d text-center text-3xl font-extrabold">
        {mode === "signin" ? "Welcome back" : mode === "signup" ? `Join ${BRAND}` : "Reset your password"}
      </h1>
      <p className="mt-2 text-center text-sm text-muted">
        {mode === "signin"
          ? "Sign in to your account to continue."
          : mode === "signup"
            ? "Create a free account to mint and trade NFTs."
            : "Enter your email and we will send you a link to choose a new password."}
      </p>
      <form suppressHydrationWarning onSubmit={submit} className="panel-3d mt-8 space-y-4 rounded-3xl p-6 sm:p-8">
        {mode === "signup" && (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Username</label>
              <input suppressHydrationWarning className={input} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="yourname" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Display name</label>
              <input suppressHydrationWarning className={input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your Name" />
            </div>
          </>
        )}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">Email</label>
          <input suppressHydrationWarning type="email" autoComplete="email" required className={input} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        {mode !== "forgot" && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-xs font-medium text-muted">Password</label>
              {mode === "signin" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setMsg(null);
                  }}
                  className="text-xs font-medium text-accent transition hover:underline"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input suppressHydrationWarning type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} className={input} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
        )}
        <button
          disabled={busy}
          className="w-full rounded-xl bg-accent py-3 font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
        >
          {busy ? "Please wait..." : mode === "signin" ? "Sign In" : mode === "signup" ? "Create Account" : "Send reset link"}
        </button>
        {msg && (
          <p className={`text-center text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
            {msg.text}
          </p>
        )}
      </form>
      <button
        onClick={() => {
          setMode(mode === "forgot" ? "signin" : mode === "signin" ? "signup" : "signin");
          setMsg(null);
        }}
        className="mt-4 block w-full text-center text-sm text-muted transition hover:text-accent"
      >
        {mode === "forgot"
          ? "Back to sign in"
          : mode === "signin"
            ? "No account? Sign up"
            : "Already have an account? Sign in"}
      </button>
      </div>
    </div>
  );
}
