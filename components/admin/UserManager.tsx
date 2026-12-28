"use client";

import { useCallback, useEffect, useState } from "react";
import { createPublicClient, formatEther, http } from "viem";
import { mainnet } from "viem/chains";
import { useAuth } from "@/components/AuthProvider";
import BlueTickBadge from "@/components/BlueTickBadge";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eth } from "@/lib/format";
import type { Profile } from "@/lib/types";

const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://ethereum-rpc.publicnode.com";
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

type WalletBalance = { loading: boolean; eth?: string; error?: string };

export default function UserManager() {
  const { profile: me } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [walletBalances, setWalletBalances] = useState<Record<string, WalletBalance>>({});
  const [balancesRefreshing, setBalancesRefreshing] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [creditFor, setCreditFor] = useState<string | null>(null);
  const [creditMode, setCreditMode] = useState<"add" | "set">("add");
  const [creditAmount, setCreditAmount] = useState("");

  const loadWalletBalances = useCallback(async (list: Profile[]) => {
    const withWallet = list.filter((u) => ADDRESS_RE.test((u.wallet_address ?? "").trim()));
    if (withWallet.length === 0) {
      setWalletBalances({});
      return;
    }
    setBalancesRefreshing(true);
    setWalletBalances(Object.fromEntries(withWallet.map((u) => [u.id, { loading: true }])));
    const client = createPublicClient({ chain: mainnet, transport: http(RPC_URL) });
    const results = await Promise.all(
      withWallet.map(async (u) => {
        try {
          const wei = await client.getBalance({
            address: (u.wallet_address ?? "").trim() as `0x${string}`,
          });
          return [u.id, { loading: false, eth: formatEther(wei) }] as const;
        } catch (err) {
          return [
            u.id,
            { loading: false, error: err instanceof Error ? err.message : "Unavailable" },
          ] as const;
        }
      })
    );
    setWalletBalances(Object.fromEntries(results));
    setBalancesRefreshing(false);
  }, []);

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().from("profiles").select("*").order("created_at");
    const list = (data as Profile[]) ?? [];
    setUsers(list);
    await loadWalletBalances(list);
  }, [loadWalletBalances]);

  useEffect(() => {
    supabaseBrowser()
      .from("profiles")
      .select("*")
      .order("created_at")
      .then(({ data }) => {
        const list = (data as Profile[]) ?? [];
        setUsers(list);
        void loadWalletBalances(list);
      });
  }, [loadWalletBalances]);

  async function toggleAdmin(u: Profile) {
    const { error } = await supabaseBrowser()
      .from("profiles")
      .update({ is_admin: !u.is_admin })
      .eq("id", u.id);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    await load();
  }

  async function saveBalance(u: Profile) {
    const amount = Number(creditAmount);
    if (creditAmount.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setMsg({ ok: false, text: "Enter a valid amount of 0 ETH or more." });
      return;
    }
    if (creditMode === "set") {
      const { error } = await supabaseBrowser().rpc("admin_set_balance", {
        p_user_id: u.id,
        p_amount: amount,
      });
      if (error) {
        setMsg({ ok: false, text: error.message });
        return;
      }
      setMsg({ ok: true, text: `Set @${u.username} balance to ${amount} ETH` });
    } else {
      if (amount <= 0) {
        setMsg({ ok: false, text: "Enter an amount greater than 0" });
        return;
      }
      const { error } = await supabaseBrowser().rpc("admin_credit_user", {
        p_user_id: u.id,
        p_amount: amount,
      });
      if (error) {
        setMsg({ ok: false, text: error.message });
        return;
      }
      setMsg({ ok: true, text: `Added ${amount} ETH to @${u.username}` });
    }
    setCreditFor(null);
    setCreditAmount("");
    await load();
  }

  return (
    <div className="space-y-4 panel-3d rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">On-chain wallet balances are read live from Ethereum Mainnet.</p>
        <button
          onClick={() => loadWalletBalances(users)}
          disabled={balancesRefreshing}
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:border-accent/50 disabled:opacity-50"
        >
          {balancesRefreshing ? "Refreshing..." : "Refresh balances"}
        </button>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
      {users.map((u) => (
        <div key={u.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-sky-400 font-bold uppercase text-white">
            {u.username.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-fg">
              @{u.username} {u.blue_tick && <BlueTickBadge size={14} className="align-[-0.15em]" />} {u.is_admin && <span className="ml-1 rounded bg-accent/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-accent">Admin</span>}
              {u.id === me?.id && <span className="ml-1 text-[10px] text-slate-500">(you)</span>}
            </p>
            <p className="text-xs text-muted">
              {u.display_name ?? "No name"} · Platform balance: {eth(u.balance_eth)} ETH
            </p>
            {u.wallet_address ? (
              <p className="mt-0.5 text-xs text-muted">
                <span className="break-all font-mono">{u.wallet_address}</span>
                <span className="mx-1">·</span>
                {walletBalances[u.id]?.loading ? (
                  <span>Wallet balance: loading...</span>
                ) : walletBalances[u.id]?.error ? (
                  <span className="text-rose-400">Wallet balance unavailable</span>
                ) : walletBalances[u.id]?.eth !== undefined ? (
                  <span>
                    Wallet available:{" "}
                    <span className="font-semibold text-fg">{eth(walletBalances[u.id].eth)} ETH</span>
                  </span>
                ) : (
                  <span>Wallet available: —</span>
                )}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-500">No wallet connected yet</p>
            )}
          </div>
          {creditFor === u.id ? (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="flex overflow-hidden rounded-lg border border-line">
                <button
                  onClick={() => setCreditMode("add")}
                  className={`px-2.5 py-1.5 text-xs font-semibold transition ${
                    creditMode === "add" ? "bg-accent text-white" : "text-muted hover:text-fg"
                  }`}
                >
                  Add
                </button>
                <button
                  onClick={() => {
                    setCreditMode("set");
                    setCreditAmount(String(u.balance_eth));
                  }}
                  className={`px-2.5 py-1.5 text-xs font-semibold transition ${
                    creditMode === "set" ? "bg-accent text-white" : "text-muted hover:text-fg"
                  }`}
                >
                  Set total
                </button>
              </div>
              <input suppressHydrationWarning
                type="number"
                step="0.0001"
                min="0"
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                placeholder={creditMode === "set" ? "New balance" : "ETH"}
                inputMode="decimal"
                className="w-24 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-1.5 text-sm text-fg outline-none focus:border-accent sm:w-28 sm:flex-none"
              />
              <button onClick={() => saveBalance(u)} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">
                {creditMode === "set" ? "Save" : "Add"}
              </button>
              <button onClick={() => setCreditFor(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted">Cancel</button>
            </div>
          ) : (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <button
                onClick={() => {
                  setCreditFor(u.id);
                  setCreditMode("set");
                  setCreditAmount(String(u.balance_eth));
                }}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent/50"
              >
                Edit balance
              </button>
              <button
                onClick={() => {
                  setCreditFor(u.id);
                  setCreditMode("add");
                  setCreditAmount("");
                }}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent/50"
              >
                Add ETH
              </button>
              {u.id !== me?.id && (
                <button
                  onClick={() => toggleAdmin(u)}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent/50"
                >
                  {u.is_admin ? "Remove admin" : "Make admin"}
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
