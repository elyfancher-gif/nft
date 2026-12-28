"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import BlueTickBadge from "@/components/BlueTickBadge";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eth } from "@/lib/format";
import type { Auction, Nft } from "@/lib/types";

type Row = Auction & { nft?: Nft | null; seller?: string; sellerVerified?: boolean };

function remaining(endsAt: string, now: number): string {
  if (now === 0) return "...";
  const s = Math.floor(Math.max(0, new Date(endsAt).getTime() - now) / 1000);
  if (s === 0) return "Ended";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export default function AuctionsList() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const supabase = supabaseBrowser();
    let active = true;
    supabase
      .from("auctions")
      .select("*")
      .eq("status", "active")
      .order("ends_at")
      .then(async ({ data }) => {
        if (!active) return;
        const auctions = (data as Auction[]) ?? [];
        const nftIds = auctions.map((a) => a.nft_id);
        const sellerIds = [...new Set(auctions.map((a) => a.seller_id))];
        const [{ data: nfts }, { data: sellers }] = await Promise.all([
          nftIds.length
            ? supabase.from("nfts").select("*").in("id", nftIds)
            : Promise.resolve({ data: [] }),
          sellerIds.length
            ? supabase.from("profiles").select("id, username, blue_tick").in("id", sellerIds)
            : Promise.resolve({ data: [] }),
        ]);
        if (!active) return;
        const nMap = new Map(((nfts ?? []) as Nft[]).map((n) => [n.id, n]));
        const sMap = new Map(
          ((sellers ?? []) as { id: string; username: string; blue_tick?: boolean }[]).map(
            (s) => [s.id, s]
          )
        );
        setRows(
          auctions.map((a) => ({
            ...a,
            nft: nMap.get(a.nft_id) ?? null,
            seller: sMap.get(a.seller_id)?.username,
            sellerVerified: sMap.get(a.seller_id)?.blue_tick,
          }))
        );
        setLoaded(true);
      });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const kick = setTimeout(() => setNow(Date.now()), 0);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(kick);
    };
  }, []);

  if (loaded && rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-card/40 p-12 text-center text-muted">
        No live auctions right now. Start one from any NFT you own.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((r) => {
        const ms = now > 0 ? new Date(r.ends_at).getTime() - now : Infinity;
        const endingSoon = ms < 3600000;
        return (
          <Link
            key={r.id}
            href={`/nft/${r.nft_id}`}
            className="group panel-3d rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-accent/50"
          >
            <div className="flex items-center gap-3">
              {r.nft?.image_url ? (
                <img
                  src={r.nft.image_url}
                  alt={r.nft.title}
                  className="h-12 w-12 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-sky-400 font-black uppercase text-white/80">
                  {(r.nft?.title ?? "?").slice(0, 1)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold text-fg group-hover:text-accent">
                  {r.nft?.title ?? "NFT"}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted">by @{r.seller ?? "unknown"}{r.sellerVerified && <BlueTickBadge size={12} />}</p>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <p className="text-[11px] text-muted">Current bid</p>
                <p className="font-bold text-fg">
                  {eth(r.highest_bid_eth ?? r.start_price_eth)} ETH
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted">
                  {ms <= 0 && now > 0 ? "Awaiting settlement" : "Ends in"}
                </p>
                <p
                  className={`font-mono text-sm font-bold ${
                    endingSoon ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {remaining(r.ends_at, now)}
                </p>
              </div>
            </div>
            <p className="mt-3 border-t border-line pt-2 text-xs text-muted">
              {r.highest_bidder_id ? "Bidders are competing" : "No bids yet. Be the first."}
            </p>
          </Link>
        );
      })}
    </div>
  );
}

