"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eth, timeAgo } from "@/lib/format";
import type { Auction, AuctionBid } from "@/lib/types";

function formatRemaining(ms: number): string {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export default function AuctionPanel({ nftId, ownerId }: { nftId: string; ownerId: string }) {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();
  const [auction, setAuction] = useState<Auction | null>(null);
  const [bids, setBids] = useState<AuctionBid[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [startPrice, setStartPrice] = useState("");
  const [duration, setDuration] = useState("24");
  const [bidAmount, setBidAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const supabase = supabaseBrowser();
    const { data } = await supabase
      .from("auctions")
      .select("*")
      .eq("nft_id", nftId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const a = (data as Auction) ?? null;
    setAuction(a);
    if (a) {
      const { data: b } = await supabase
        .from("auction_bids")
        .select("*")
        .eq("auction_id", a.id)
        .order("created_at", { ascending: false })
        .limit(10);
      setBids((b as AuctionBid[]) ?? []);
    } else {
      setBids([]);
    }
    setLoaded(true);
  }, [nftId]);

  useEffect(() => {
    const supabase = supabaseBrowser();
    let active = true;
    supabase
      .from("auctions")
      .select("*")
      .eq("nft_id", nftId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const a = (data as Auction) ?? null;
        setAuction(a);
        setLoaded(true);
        if (a) {
          supabase
            .from("auction_bids")
            .select("*")
            .eq("auction_id", a.id)
            .order("created_at", { ascending: false })
            .limit(10)
            .then(({ data: b }) => {
              if (active) setBids((b as AuctionBid[]) ?? []);
            });
        }
      });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const kick = setTimeout(() => setNow(Date.now()), 0);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(kick);
    };
  }, [nftId]);

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>, success: string) {
    setBusy(true);
    setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: success });
    await refreshProfile();
    await load();
    router.refresh();
  }

  const isOwner = profile?.id === ownerId;
  const active = auction?.status === "active";
  const ended = !!auction && active && now > 0 && new Date(auction.ends_at).getTime() <= now;
  const remaining = auction ? Math.max(0, new Date(auction.ends_at).getTime() - now) : 0;
  const input =
    "flex-1 rounded-xl border border-line bg-navy px-4 py-2.5 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";

  if (!loaded) return null;

  return (
    <div className="panel-3d mt-6 rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Auction</h2>
        {active && (
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              ended ? "bg-slate-500/20 text-muted" : "bg-emerald-500/15 text-emerald-400"
            }`}
          >
            {ended ? "Ended" : "Live"}
          </span>
        )}
      </div>

      {active && auction ? (
        <>
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-line bg-navy p-4 text-center">
            <div>
              <p className="text-[11px] text-muted">Current bid</p>
              <p className="font-bold text-fg">
                {eth(auction.highest_bid_eth ?? auction.start_price_eth)} ETH
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted">Bids</p>
              <p className="font-bold text-fg">{bids.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted">{ended ? "Closed" : "Ends in"}</p>
              <p className="font-mono text-sm font-bold text-fg">
                {now === 0 ? "..." : ended ? timeAgo(auction.ends_at) : formatRemaining(remaining)}
              </p>
            </div>
          </div>

          {!ended && !isOwner && (
            <div className="mt-3 flex gap-2">
              {profile ? (
                <>
                  <input suppressHydrationWarning
                    type="number"
                    min="0"
                    step="0.0001"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    placeholder={`Min ${eth(Math.max(auction.start_price_eth, auction.highest_bid_eth ?? 0))} ETH`}
                    className={input}
                  />
                  <button
                    disabled={busy || !bidAmount}
                    onClick={() =>
                      run(
                        () =>
                          supabaseBrowser().rpc("place_bid", {
                            p_auction_id: auction.id,
                            p_amount: Number(bidAmount),
                          }),
                        "Bid placed!"
                      ).then(() => setBidAmount(""))
                    }
                    className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                  >
                    Place bid
                  </button>
                </>
              ) : (
                <Link href="/auth" className="text-sm text-accent hover:underline">
                  Sign in to bid
                </Link>
              )}
            </div>
          )}

          {isOwner && !ended && (
            <button
              disabled={busy}
              onClick={() => run(() => supabaseBrowser().rpc("cancel_auction", { p_auction_id: auction.id }), "Auction stopped")}
              className="mt-3 w-full rounded-xl border border-rose-500/40 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50"
            >
              Stop auction{auction.highest_bidder_id ? " (highest bid will be refunded)" : ""}
            </button>
          )}

          {ended && profile && (
            <button
              disabled={busy}
              onClick={() => run(() => supabaseBrowser().rpc("settle_auction", { p_auction_id: auction.id }), "Auction finalized")}
              className="mt-3 w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {auction.highest_bidder_id ? "Finalize and transfer to winner" : "Close auction (no bids)"}
            </button>
          )}
          {ended && !profile && (
            <Link href="/auth" className="mt-3 block text-center text-sm text-accent hover:underline">
              Sign in to finalize this auction
            </Link>
          )}

          {bids.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {bids.map((b) => (
                <li key={b.id} className="flex items-center justify-between rounded-lg bg-navy px-3 py-1.5 text-xs">
                  <span className="font-semibold text-fg">{eth(b.amount_eth)} ETH</span>
                  <span className="text-muted">{timeAgo(b.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : isOwner ? (
        <div className="mt-3">
          <p className="text-xs text-muted">
            List this NFT for auction. Bidders compete, and the highest bid wins when the timer ends.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input suppressHydrationWarning
              type="number"
              min="0"
              step="0.0001"
              value={startPrice}
              onChange={(e) => setStartPrice(e.target.value)}
              placeholder="Starting price ETH"
              className={input}
            />
            <select suppressHydrationWarning
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
            >
              <option value="1">1 hour</option>
              <option value="6">6 hours</option>
              <option value="24">24 hours</option>
              <option value="72">3 days</option>
              <option value="168">7 days</option>
            </select>
            <button
              disabled={busy || !startPrice}
              onClick={() =>
                run(
                  () =>
                    supabaseBrowser().rpc("create_auction", {
                      p_nft_id: nftId,
                      p_start_price: Number(startPrice),
                      p_duration_hours: Number(duration),
                    }),
                  "Auction started!"
                ).then(() => setStartPrice(""))
              }
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
            >
              Start auction
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">No auction for this NFT.</p>
      )}

      {msg && (
        <p className={`mt-3 text-xs ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>
      )}
    </div>
  );
}
