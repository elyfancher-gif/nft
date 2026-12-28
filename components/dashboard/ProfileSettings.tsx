"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import BlueTickBadge from "@/components/BlueTickBadge";
import { supabaseBrowser } from "@/lib/supabase/client";
import { slugify } from "@/lib/format";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export default function ProfileSettings({ onSaved }: { onSaved: () => Promise<void> }) {
  const { profile, session } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onFile(f: File | null) {
    setMsg(null);
    if (f) {
      if (!ALLOWED_IMAGE_TYPES.includes(f.type)) {
        setMsg({ ok: false, text: "Use a PNG, JPG, WEBP, GIF or AVIF image." });
        return;
      }
      if (f.size > MAX_IMAGE_BYTES) {
        setMsg({ ok: false, text: "Image must be 5 MB or smaller." });
        return;
      }
    }
    setFile(f);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return f ? URL.createObjectURL(f) : null;
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    setMsg(null);
    const supabase = supabaseBrowser();
    let avatarUrl = profile.avatar_url;

    if (file) {
      const path = `avatars/${profile.id}/${Date.now()}-${slugify(file.name) || "avatar"}`;
      const { error: upErr } = await supabase.storage.from("nft-images").upload(path, file);
      if (upErr) {
        setBusy(false);
        setMsg({ ok: false, text: upErr.message });
        return;
      }
      avatarUrl = supabase.storage.from("nft-images").getPublicUrl(path).data.publicUrl;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() || null, bio: bio.trim() || null, avatar_url: avatarUrl })
      .eq("id", profile.id);
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setFile(null);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setMsg({ ok: true, text: "Profile saved" });
    await onSaved();
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";
  const label = "mb-1.5 block text-xs font-medium text-muted";

  return (
    <form suppressHydrationWarning onSubmit={save} className="max-w-xl space-y-4 panel-3d rounded-3xl p-6">
      <div className="flex items-center gap-4">
        {preview ? (
          <img src={preview} alt="avatar" className="h-16 w-16 rounded-2xl object-cover" />
        ) : profile?.avatar_url ? (
          <img src={profile.avatar_url} alt="avatar" className="h-16 w-16 rounded-2xl object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-sky-400 text-2xl font-black uppercase text-white">
            {profile?.username.slice(0, 1)}
          </div>
        )}
        <label className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm text-muted hover:border-accent/50">
          Change avatar
          <input suppressHydrationWarning type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
        </label>
      </div>
      <div>
        <label className={label}>Display name</label>
        <input suppressHydrationWarning maxLength={50} className={input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </div>
      <div>
        <label className={`${label} flex items-center gap-1`}>
          Username (cannot be changed)
          {profile?.blue_tick && <BlueTickBadge size={13} />}
        </label>
        <input suppressHydrationWarning className={`${input} opacity-60`} value={profile?.username ?? ""} disabled />
      </div>
      <div>
        <label className={label}>Email (cannot be changed)</label>
        <input suppressHydrationWarning className={`${input} opacity-60`} value={session?.user.email ?? ""} disabled />
      </div>
      <div>
        <label className={label}>Bio</label>
        <textarea suppressHydrationWarning rows={3} maxLength={300} className={input} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell collectors about yourself..." />
      </div>
      <button disabled={busy} className="rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50">
        {busy ? "Saving..." : "Save changes"}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
    </form>
  );
}
