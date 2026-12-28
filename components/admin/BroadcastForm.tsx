"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function BroadcastForm() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().from("notifications").insert({
      user_id: null,
      is_broadcast: true,
      title: title.trim(),
      message: message.trim() || null,
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: "Announcement sent to all users" });
    setTitle("");
    setMessage("");
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";

  return (
    <form suppressHydrationWarning onSubmit={send} className="max-w-xl space-y-4 panel-3d rounded-3xl p-4 sm:p-6">
      <h2 className="font-bold">Send an announcement</h2>
      <div>
        <label className="mb-1.5 block text-xs font-medium text-muted">Title *</label>
        <input suppressHydrationWarning required className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. New drop this Friday" />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-medium text-muted">Message</label>
        <textarea suppressHydrationWarning rows={3} className={input} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <button disabled={busy} className="w-full rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 sm:w-auto">
        {busy ? "Sending..." : "Send to all users"}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
    </form>
  );
}
