"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import BlueTickBadge from "./BlueTickBadge";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eth, timeAgo } from "@/lib/format";
import type { Offer } from "@/lib/types";

export default function OfferPanel({
  nftId,
  ownerId,
  offers,
  buyerNames,
  buyerVerified = {},
  listed,
}: {
  nftId: string;
  ownerId: string;
  offers: Offer[];
  buyerNames: Record<string, string>;
  buyerVerified?: Record<string, boolean>;
  listed: boolean;
}) {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const isOwner = profile?.id === ownerId;
  const pending = offers.filter((o) => o.status === "pending");

  async function run(rpc: string, args: Record<string, unknown>, success: string) {
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc(rpc, args);
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: success });
    setAmount("");
    await refreshProfile();
    router.refresh();
  }

  return (
    <div className="panel-3d mt-6 rounded-3xl p-5">
      <h2 className="mb-3 font-bold">Offers ({pending.length})</h2>

      {pending.length === 0 ? (
        <p className="text-sm text-muted">No offers yet.</p>
      ) : (
        <ul className="mb-4 space-y-2">
          {pending.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-navy px-4 py-2.5">
              <div>
                <p className="text-sm font-semibold text-fg">{eth(o.amount_eth)} ETH</p>
                <p className="flex items-center gap-1 text-xs text-muted">
                  from @{buyerNames[o.buyer_id] ?? "unknown"}
                  {buyerVerified[o.buyer_id] && <BlueTickBadge size={12} />}
                  {" "}· {timeAgo(o.created_at)}
                </p>
              </div>
              {isOwner && listed && (
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => run("accept_offer", { p_offer_id: o.id }, "Offer accepted")}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                  >
                    Accept
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => run("decline_offer", { p_offer_id: o.id }, "Offer declined")}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-rose-500/40 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!isOwner && listed && (
        <div className="flex gap-2">
          {profile ? (
            <>
              <input suppressHydrationWarning
                type="number"
                min="0"
                step="0.0001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Offer amount in ETH"
                className="flex-1 rounded-xl border border-line bg-navy px-4 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
              />
              <button
                disabled={busy || !amount || Number(amount) <= 0}
                onClick={() => run("make_offer", { p_nft_id: nftId, p_amount: Number(amount) }, "Offer submitted")}
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
              >
                Make offer
              </button>
            </>
          ) : (
            <Link href="/auth" className="text-sm text-accent hover:underline">
              Sign in to make an offer
            </Link>
          )}
        </div>
      )}
      {!isOwner && !listed && (
        <p className="text-xs text-muted">
          Offers are closed while this NFT is not listed for direct sale.
        </p>
      )}
      {isOwner && !listed && pending.length > 0 && (
        <p className="mt-1 text-xs text-muted">
          Offers cannot be accepted while this NFT is in an auction or not listed.
        </p>
      )}
      {msg && (
        <p className={`mt-2 text-xs ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>
      )}
    </div>
  );
}
