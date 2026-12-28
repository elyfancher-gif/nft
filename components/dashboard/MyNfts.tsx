"use client";

import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eth } from "@/lib/format";
import type { Nft } from "@/lib/types";

export default function MyNfts({ nfts, onChanged }: { nfts: Nft[]; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function savePrice(nft: Nft) {
    const value = Number(price);
    if (price.trim() === "" || !Number.isFinite(value) || value < 0) {
      setMsg("Enter a valid price of 0 ETH or more.");
      return;
    }
    const { error } = await supabaseBrowser()
      .from("nfts")
      .update({ price_eth: value })
      .eq("id", nft.id);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg(null);
    setEditing(null);
    await onChanged();
  }

  async function toggleStatus(nft: Nft) {
    if (nft.status === "auction") {
      setMsg("This NFT is in an active auction and its sale status is locked.");
      return;
    }
    const nextStatus = nft.status === "listed" ? "unlisted" : "listed";
    const { error } = await supabaseBrowser()
      .from("nfts")
      .update({ status: nextStatus })
      .eq("id", nft.id);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg(null);
    await onChanged();
  }

  if (nfts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-card/40 p-12 text-center text-muted">
        You don&apos;t own any NFTs yet.{" "}
        <Link href="/create" className="text-accent hover:underline">
          Mint your first one
        </Link>
        .
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {msg && <p className="text-sm text-rose-400">{msg}</p>}
      {nfts.map((nft) => (
        <div key={nft.id} className="flex flex-wrap items-center gap-4 panel-3d rounded-2xl p-4">
          {nft.image_url ? (
            <img src={nft.image_url} alt={nft.title} className="h-16 w-16 rounded-xl object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-sky-400 text-xl font-black uppercase text-white/80">
              {nft.title.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Link href={`/nft/${nft.id}`} className="truncate font-semibold text-fg hover:text-accent">
              {nft.title}
            </Link>
            <p className="text-xs text-muted">
              {nft.rarity} · {nft.category} · {nft.status}
            </p>
          </div>
          {editing === nft.id ? (
            <div className="flex items-center gap-2">
              <input suppressHydrationWarning
                type="number"
                min="0"
                step="0.0001"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-28 rounded-lg border border-line bg-navy px-3 py-1.5 text-sm text-fg outline-none focus:border-accent"
              />
              <button onClick={() => savePrice(nft)} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">
                Save
              </button>
              <button onClick={() => setEditing(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted">
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold">{eth(nft.price_eth)} ETH</span>
              {nft.status === "auction" ? (
                <span className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-500">
                  In auction
                </span>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setEditing(nft.id);
                      setPrice(String(nft.price_eth));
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
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
