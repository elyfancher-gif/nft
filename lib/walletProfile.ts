"use client";

import { supabaseBrowser } from "@/lib/supabase/client";

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

export async function syncWalletAddress(address: string | null) {
  if (!address || !ADDRESS_RE.test(address.trim())) return;
  try {
    const supabase = supabaseBrowser();
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    await supabase
      .from("profiles")
      .update({ wallet_address: address.trim().toLowerCase() })
      .eq("id", userId);
  } catch {
    return;
  }
}
