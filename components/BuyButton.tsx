"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eth } from "@/lib/format";

export default function BuyButton({
  nftId,
  ownerId,
  price,
  listed,
}: {
  nftId: string;
  ownerId: string;
  price: number;
  listed: boolean;
}) {
  const { profile, refreshProfile, loading } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!loading && !profile) {
    return (
      <Link
        href="/auth"
        className="rounded-xl bg-accent px-6 py-3 font-semibold text-white transition hover:bg-accent-hover"
      >
        Sign in to buy
      </Link>
    );
  }

  if (profile && profile.id === ownerId) {
    return (
      <span className="rounded-xl border border-line bg-navy px-6 py-3 font-semibold text-muted">
        You own this NFT
      </span>
    );
  }

  if (!listed) {
    return (
      <span className="rounded-xl border border-line bg-navy px-6 py-3 font-semibold text-muted">
        Not for sale
      </span>
    );
  }

  async function buy() {
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc("buy_nft", { p_nft_id: nftId });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: `Purchased for ${eth(price)} ETH` });
    await refreshProfile();
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        onClick={buy}
        disabled={busy || !profile}
        className="rounded-xl bg-accent px-6 py-3 font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Buying..." : `Buy for ${eth(price)} ETH`}
      </button>
      {msg && (
        <p className={`text-xs ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
