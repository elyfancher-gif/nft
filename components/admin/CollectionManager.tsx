"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { slugify } from "@/lib/format";
import type { Collection } from "@/lib/types";

export default function CollectionManager() {
  const { profile } = useAuth();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().from("collections").select("*").order("name");
    setCollections((data as Collection[]) ?? []);
  }, []);

  useEffect(() => {
    supabaseBrowser()
      .from("collections")
      .select("*")
      .order("name")
      .then(({ data }) => setCollections((data as Collection[]) ?? []));
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !name.trim()) return;
    const { error } = await supabaseBrowser()
      .from("collections")
      .insert({ owner_id: profile.id, name: name.trim(), slug: `${slugify(name)}-${Date.now().toString(36)}` });
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setName("");
    setMsg({ ok: true, text: "Collection created" });
    await load();
  }

  async function rename(c: Collection) {
    const { error } = await supabaseBrowser().from("collections").update({ name: editName }).eq("id", c.id);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setEditing(null);
    await load();
  }

  async function remove(c: Collection) {
    if (!confirm(`Delete collection "${c.name}"? NFTs in it will become independent.`)) return;
    const { error } = await supabaseBrowser().from("collections").delete().eq("id", c.id);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    await load();
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-2.5 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";

  return (
    <div className="space-y-6 panel-3d rounded-3xl p-4 sm:p-6">
      <form suppressHydrationWarning onSubmit={create} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-auto">
          <label className="mb-1.5 block text-xs font-medium text-muted">New collection name</label>
          <input suppressHydrationWarning className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Digital Dreams" />
        </div>
        <button className="w-full rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover sm:w-auto">
          Create
        </button>
      </form>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}

      <div className="space-y-2">
        {collections.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-sky-400 font-black text-white">
              {c.name.slice(0, 1)}
            </div>
            {editing === c.id ? (
              <>
                <input suppressHydrationWarning className="min-w-0 flex-1 basis-full rounded-lg border border-line bg-card px-3 py-1.5 text-sm text-fg outline-none focus:border-accent sm:basis-0" value={editName} onChange={(e) => setEditName(e.target.value)} />
                <button onClick={() => rename(c)} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">Save</button>
                <button onClick={() => setEditing(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted">Cancel</button>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-fg">{c.name}</p>
                  <p className="truncate text-xs text-muted">{c.slug}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setEditing(c.id);
                      setEditName(c.name);
                    }}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent/50"
                  >
                    Rename
                  </button>
                  <button onClick={() => remove(c)} className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10">
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
        {collections.length === 0 && <p className="text-sm text-muted">No collections yet.</p>}
      </div>
    </div>
  );
}
