"use client";

import { useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function ViewTracker({ nftId }: { nftId: string }) {
  useEffect(() => {
    supabaseBrowser()
      .rpc("record_view", { p_nft_id: nftId })
      .then(() => {});
  }, [nftId]);
  return null;
}
