"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CATEGORIES, RARITIES } from "@/lib/config";
import { eth, slugify } from "@/lib/format";
import type { Collection, Nft } from "@/lib/types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export default function NftManager() {
  const { profile } = useAuth();
  const [nfts, setNfts] = useState<Nft[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [viewRows, setViewRows] = useState<{ id: string; nft_id: string }[]>([]);
  const [favRows, setFavRows] = useState<{ nft_id: string }[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<string>("art");
  const [rarity, setRarity] = useState<string>("Common");
  const [collectionId, setCollectionId] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [editing, setEditing] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    const supabase = supabaseBrowser();
    const [{ data: n }, { data: c }, { data: v }, { data: f }] = await Promise.all([
      supabase.from("nfts").select("*").order("created_at", { ascending: false }),
      supabase.from("collections").select("*").order("name"),
      supabase.from("nft_views").select("id, nft_id"),
      supabase.from("favorites").select("nft_id"),
    ]);
    setNfts((n as Nft[]) ?? []);
    setCollections((c as Collection[]) ?? []);
    setViewRows((v as { id: string; nft_id: string }[]) ?? []);
    setFavRows((f as { nft_id: string }[]) ?? []);
  }, []);

  useEffect(() => {
    const supabase = supabaseBrowser();
    Promise.all([
      supabase.from("nfts").select("*").order("created_at", { ascending: false }),
      supabase.from("collections").select("*").order("name"),
    ]).then(([{ data: n }, { data: c }]) => {
      setNfts((n as Nft[]) ?? []);
      setCollections((c as Collection[]) ?? []);
    });
  }, []);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    setMsg(null);
    const supabase = supabaseBrowser();
    const priceValue = Number(price);
    try {
      if (price.trim() === "" || !Number.isFinite(priceValue) || priceValue < 0) {
        throw new Error("Enter a valid price of 0 ETH or more.");
      }
      if (file) {
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
          throw new Error("Use a PNG, JPG, WEBP, GIF or AVIF image.");
        }
        if (file.size > MAX_IMAGE_BYTES) {
          throw new Error("Image must be 5 MB or smaller.");
        }
      }
      let imageUrl: string | null = null;
      if (file) {
        const path = `admin/${Date.now()}-${slugify(file.name)}`;
        const { error: upErr } = await supabase.storage.from("nft-images").upload(path, file);
        if (upErr) throw upErr;
        imageUrl = supabase.storage.from("nft-images").getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from("nfts").insert({
        owner_id: profile.id,
        creator_id: profile.id,
        collection_id: collectionId || null,
        title: title.trim(),
        description: description.trim() || null,
        image_url: imageUrl,
        category,
        rarity,
        price_eth: priceValue,
        status: "listed",
      });
      if (error) throw error;
      setMsg({ ok: true, text: "NFT uploaded and listed" });
      setTitle("");
      setPrice("");
      setDescription("");
      setFile(null);
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function savePrice(id: string) {
    const value = Number(editPrice);
    if (editPrice.trim() === "" || !Number.isFinite(value) || value < 0) {
      setMsg({ ok: false, text: "Enter a valid price of 0 ETH or more." });
      return;
    }
    const { error } = await supabaseBrowser()
      .from("nfts")
      .update({ price_eth: value })
      .eq("id", id);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setEditing(null);
    setMsg({ ok: true, text: "Price updated" });
    await load();
  }

  async function toggleStatus(nft: Nft) {
    if (nft.status === "auction") {
      setMsg({ ok: false, text: "Sale status is locked while this NFT is in an active auction." });
      return;
    }
    const { error } = await supabaseBrowser()
      .from("nfts")
      .update({ status: nft.status === "listed" ? "unlisted" : "listed" })
      .eq("id", nft.id);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    await load();
  }

  async function setViews(nftId: string, target: number) {
    if (target < 0 || Number.isNaN(target)) return;
    const supabase = supabaseBrowser();
    const current = viewRows.filter((v) => v.nft_id === nftId);
    const diff = Math.round(target) - current.length;
    if (diff > 0) {
      await supabase
        .from("nft_views")
        .insert(Array.from({ length: diff }, () => ({ nft_id: nftId, viewer_id: null })));
    } else if (diff < 0) {
      const ids = current.slice(0, -diff).map((v) => v.id);
      await supabase.from("nft_views").delete().in("id", ids);
    }
    await load();
  }

  async function setLikes(nft: Nft, target: number) {
    if (target < 0 || Number.isNaN(target)) return;
    const real = favRows.filter((f) => f.nft_id === nft.id).length;
    const extra = Math.max(0, Math.round(target) - real);
    await supabaseBrowser().from("nfts").update({ extra_likes: extra }).eq("id", nft.id);
    await load();
  }

  async function remove(nft: Nft) {
    if (nft.status === "auction") {
      setMsg({ ok: false, text: "Stop the active auction before deleting this NFT." });
      return;
    }
    if (!confirm(`Delete "${nft.title}"? This cannot be undone.`)) return;
    const { error } = await supabaseBrowser().from("nfts").delete().eq("id", nft.id);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: "NFT deleted" });
    await load();
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-2.5 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";
  const label = "mb-1.5 block text-xs font-medium text-muted";

  return (
    <div className="space-y-8">
      <form suppressHydrationWarning onSubmit={upload} className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-4 font-bold">Upload a new NFT</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={label}>Image</label>
            <input suppressHydrationWarning
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full min-w-0 max-w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white sm:px-4 sm:text-sm"
            />
          </div>
          <div>
            <label className={label}>Title *</label>
            <input suppressHydrationWarning required className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className={label}>Price (ETH) *</label>
            <input suppressHydrationWarning required type="number" min="0" step="0.0001" className={input} value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div>
            <label className={label}>Category</label>
            <select suppressHydrationWarning className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Rarity</label>
            <select suppressHydrationWarning className={input} value={rarity} onChange={(e) => setRarity(e.target.value)}>
              {RARITIES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Collection</label>
            <select suppressHydrationWarning className={input} value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
              <option value="">No collection</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Description</label>
            <textarea suppressHydrationWarning rows={2} className={input} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <button disabled={busy} className="mt-4 w-full rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 sm:w-auto">
          {busy ? "Uploading..." : "Upload NFT"}
        </button>
        {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
      </form>

      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">All NFTs ({nfts.length})</h2>
          <input suppressHydrationWarning
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search NFTs..."
            className="w-full rounded-xl border border-line bg-navy px-4 py-2 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent sm:w-56"
          />
        </div>
        <div className="space-y-2">
          {nfts
            .filter((nft) => nft.title.toLowerCase().includes(search.trim().toLowerCase()))
            .map((nft) => (
            <div key={nft.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3">
              {nft.image_url ? (
                <img src={nft.image_url} alt={nft.title} loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-sky-400 font-black uppercase text-white/80">
                  {nft.title.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{nft.title}</p>
                <p className="text-xs text-muted">
                  {nft.rarity} · {nft.category} · {nft.status}
                </p>
              </div>
              {editing === nft.id ? (
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <input suppressHydrationWarning
                    type="number"
                    min="0"
                    step="0.0001"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-28 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-1.5 text-sm text-fg outline-none focus:border-accent sm:flex-none"
                  />
                  <button onClick={() => savePrice(nft.id)} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">
                    Save
                  </button>
                  <button onClick={() => setEditing(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted">
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <CountEditor
                    key={`v-${nft.id}-${viewRows.filter((v) => v.nft_id === nft.id).length}`}
                    label="Views"
                    value={viewRows.filter((v) => v.nft_id === nft.id).length}
                    onSet={(n) => setViews(nft.id, n)}
                  />
                  <CountEditor
                    key={`l-${nft.id}-${favRows.filter((f) => f.nft_id === nft.id).length + (nft.extra_likes ?? 0)}`}
                    label="Likes"
                    value={favRows.filter((f) => f.nft_id === nft.id).length + (nft.extra_likes ?? 0)}
                    onSet={(n) => setLikes(nft, n)}
                  />
                  <span className="text-sm font-bold">{eth(nft.price_eth)} ETH</span>
                  {nft.status !== "auction" && (
                    <>
                      <button
                        onClick={() => {
                          setEditing(nft.id);
                          setEditPrice(String(nft.price_eth));
                        }}
                        className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent/50"
                      >
                        Edit price
                      </button>
                      <button onClick={() => toggleStatus(nft)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent/50">
                        {nft.status === "listed" ? "Unlist" : "List"}
                      </button>
                    </>
                  )}
                  <button onClick={() => remove(nft)} className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10">
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
          {nfts.length === 0 && <p className="text-sm text-muted">No NFTs yet.</p>}
        </div>
      </div>
    </div>
  );
}

function CountEditor({
  label,
  value,
  onSet,
}: {
  label: string;
  value: number;
  onSet: (n: number) => Promise<void>;
}) {
  const [text, setText] = useState(String(value));
  const [busy, setBusy] = useState(false);
  return (
    <span className="flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-muted">
      {label}
      <input suppressHydrationWarning
        type="number"
        min="0"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-14 rounded bg-card px-1 py-0.5 text-center text-xs text-fg outline-none focus:ring-1 focus:ring-accent"
      />
      <button
        disabled={busy || text === ""}
        onClick={async () => {
          setBusy(true);
          await onSet(Number(text));
          setBusy(false);
        }}
        className="rounded px-1 font-bold text-accent hover:bg-accent/10 disabled:opacity-50"
      >
        ok
      </button>
    </span>
  );
}
