"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CATEGORIES, RARITIES, RARITY_MINT_FEES } from "@/lib/config";
import { eth, slugify } from "@/lib/format";
import { rarityStyles } from "@/components/NftCard";
import type { Collection } from "@/lib/types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export default function MintForm() {
  const { profile, loading, refreshProfile } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<string>("art");
  const [rarity, setRarity] = useState<string>("Common");
  const [collectionId, setCollectionId] = useState("");
  const [newCollection, setNewCollection] = useState("");
  const [collections, setCollections] = useState<Collection[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mintedId, setMintedId] = useState<string | null>(null);
  const [feeMap, setFeeMap] = useState<Record<string, number>>(RARITY_MINT_FEES);

  useEffect(() => {
    if (!profile) return;
    supabaseBrowser()
      .from("collections")
      .select("*")
      .eq("owner_id", profile.id)
      .then(({ data }) => setCollections((data as Collection[]) ?? []));
  }, [profile]);

  useEffect(() => {
    supabaseBrowser()
      .from("mint_fee_settings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        const row = (data as { fees?: Record<string, number> | null }[] | null)?.[0];
        if (row?.fees) setFeeMap({ ...RARITY_MINT_FEES, ...row.fees });
      });
  }, []);

  const mintFee = Number(feeMap[rarity] ?? RARITY_MINT_FEES[rarity] ?? 0.15);

  function onFile(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    if (f) {
      if (!ALLOWED_IMAGE_TYPES.includes(f.type)) {
        setFile(null);
        setPreview(null);
        setMsg({ ok: false, text: "Use a PNG, JPG, WEBP, GIF or AVIF image." });
        return;
      }
      if (f.size > MAX_IMAGE_BYTES) {
        setFile(null);
        setPreview(null);
        setMsg({ ok: false, text: "Image must be 5 MB or smaller." });
        return;
      }
    }
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    setMsg(null);
    const supabase = supabaseBrowser();
    const priceValue = Number(price);
    let uploadedPath: string | null = null;

    try {
      if (price.trim() === "" || !Number.isFinite(priceValue) || priceValue < 0) {
        throw new Error("Enter a valid listing price of 0 ETH or more.");
      }
      let imageUrl: string | null = null;
      if (file) {
        const path = `${profile.id}/${Date.now()}-${slugify(file.name) || "artwork"}`;
        const { error: upErr } = await supabase.storage
          .from("nft-images")
          .upload(path, file, { cacheControl: "3600" });
        if (upErr) throw upErr;
        uploadedPath = path;
        imageUrl = supabase.storage.from("nft-images").getPublicUrl(path).data.publicUrl;
      }

      let colId: string | null = collectionId || null;
      if (!colId && newCollection.trim()) {
        const name = newCollection.trim();
        const slug = `${slugify(name)}-${Date.now().toString(36)}`;
        const { data: col, error: colErr } = await supabase
          .from("collections")
          .insert({ owner_id: profile.id, name, slug })
          .select()
          .single();
        if (colErr) throw colErr;
        colId = col.id;
      }

      const { data: nftId, error } = await supabase.rpc("mint_nft", {
        p_title: title.trim(),
        p_description: description.trim(),
        p_image_url: imageUrl,
        p_category: category,
        p_rarity: rarity,
        p_price: priceValue,
        p_collection_id: colId,
      });
      if (error) throw error;
      setMintedId(nftId as string);
      setMsg({
        ok: true,
        text: `NFT minted and listed! A mint fee of ${eth(mintFee)} ETH was deducted from your balance.`,
      });
      await refreshProfile();
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage.from("nft-images").remove([uploadedPath]).catch(() => {});
      }
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";
  const label = "mb-1.5 block text-xs font-medium text-muted";

  if (!loading && !profile) {
    return (
      <div className="panel-3d rounded-3xl p-10 text-center">
        <p className="text-muted">Sign in to mint your NFT.</p>
        <Link href="/auth" className="mt-4 inline-block rounded-xl bg-accent px-6 py-2.5 font-semibold text-white hover:bg-accent-hover">
          Sign In
        </Link>
      </div>
    );
  }

  if (mintedId) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-10 text-center">
        <p className="text-lg font-semibold text-emerald-300">NFT minted successfully!</p>
        <div className="mt-4 flex justify-center gap-3">
          <Link href={`/nft/${mintedId}`} className="rounded-xl bg-accent px-6 py-2.5 font-semibold text-white hover:bg-accent-hover">
            View NFT
          </Link>
          <button
            onClick={() => {
              setMintedId(null);
              setTitle("");
              setDescription("");
              setPrice("");
              onFile(null);
            }}
            className="rounded-xl border border-line px-6 py-2.5 font-semibold text-muted hover:border-accent/50"
          >
            Mint another
          </button>
        </div>
      </div>
    );
  }

  const balance = Number(profile?.balance_eth ?? 0);
  const insufficient = balance < mintFee;

  return (
    <form suppressHydrationWarning onSubmit={submit} className="space-y-5 panel-3d rounded-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-fg">Minting fee</p>
          <p className="text-xs text-muted">
            {rarity} rarity fee. Deducted from your wallet balance when you mint.
          </p>
        </div>
        <p className="text-lg font-extrabold text-accent">{eth(mintFee)} ETH</p>
      </div>

      {insufficient && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          Your balance is {eth(balance)} ETH. Deposit at least {eth(mintFee)} ETH in your wallet
          before minting.
        </p>
      )}

      <div>
        <label className={label}>Upload artwork image</label>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-navy p-8 text-center transition hover:border-accent/60">
          {preview ? (
            <img src={preview} alt="preview" className="max-h-60 rounded-xl object-contain" />
          ) : (
            <>
              <span className="text-3xl">+</span>
              <span className="mt-2 text-sm font-medium text-muted">Drag & drop or click to upload</span>
              <span className="text-xs text-slate-500">PNG, JPG, WEBP or GIF</span>
            </>
          )}
          <input suppressHydrationWarning
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label}>Item title *</label>
          <input suppressHydrationWarning required maxLength={120} className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="My awesome artwork" />
        </div>
        <div>
          <label className={label}>Listing price (ETH) *</label>
          <input suppressHydrationWarning required type="number" min="0" step="0.0001" className={input} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.05" />
        </div>
        <div>
          <label className={label}>Category</label>
          <select suppressHydrationWarning className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c} className="capitalize">
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Rarity grade</label>
          <div className="flex flex-wrap gap-1.5">
            {RARITIES.map((r) => (
              <button
                type="button"
                key={r}
                onClick={() => setRarity(r)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  rarity === r ? rarityStyles[r] : "border-line text-muted hover:text-fg"
                }`}
              >
                {r}
                <span className="ml-1 opacity-70">
                  {eth(Number(feeMap[r] ?? RARITY_MINT_FEES[r] ?? 0))}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Selected rarity fee:{" "}
            <span className="font-semibold text-accent">{eth(mintFee)} ETH</span>. The price updates
            automatically when you change rarity.
          </p>
        </div>
        <div>
          <label className={label}>Collection</label>
          <select suppressHydrationWarning className={input} value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">No collection</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Or create a new collection</label>
          <input suppressHydrationWarning className={input} value={newCollection} onChange={(e) => setNewCollection(e.target.value)} placeholder="New collection name (optional)" />
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Description</label>
          <textarea suppressHydrationWarning rows={4} maxLength={2000} className={input} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tell collectors about this piece..." />
        </div>
      </div>

      <button
        disabled={busy || !profile || insufficient}
        className="w-full rounded-xl bg-accent py-3.5 font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
      >
        {busy ? "Minting..." : `Pay ${eth(mintFee)} ETH mint fee & publish`}
      </button>
      {msg && (
        <p className={`text-center text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
