"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function FavoriteButton({
  nftId,
  initialCount,
}: {
  nftId: string;
  initialCount: number;
}) {
  const { profile } = useAuth();
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    if (!profile) return;
    supabaseBrowser()
      .from("favorites")
      .select("nft_id", { count: "exact", head: true })
      .eq("nft_id", nftId)
      .eq("user_id", profile.id)
      .then(({ count: c }) => setLiked((c ?? 0) > 0));
  }, [profile, nftId]);

  async function toggle() {
    if (!profile) return;
    const supabase = supabaseBrowser();
    const wasLiked = liked;
    if (wasLiked) {
      setLiked(false);
      setCount((c) => Math.max(0, c - 1));
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("nft_id", nftId)
        .eq("user_id", profile.id);
      if (error) {
        setLiked(true);
        setCount((c) => c + 1);
      }
      return;
    }
    setLiked(true);
    setCount((c) => c + 1);
    const { error } = await supabase
      .from("favorites")
      .insert({ nft_id: nftId, user_id: profile.id });
    if (error && error.code !== "23505") {
      setLiked(false);
      setCount((c) => Math.max(0, c - 1));
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={!profile}
      aria-label="Like this NFT"
      title={profile ? "Like this NFT" : "Sign in to like"}
      className={`flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
        liked
          ? "border-rose-500/50 bg-rose-500/10 text-rose-400"
          : "border-line text-fg hover:border-rose-500/40 hover:text-rose-400"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
      {count}
    </button>
  );
}
