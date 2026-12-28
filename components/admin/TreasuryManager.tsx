"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { RARITIES, RARITY_MINT_FEES, WITHDRAW_NETWORKS } from "@/lib/config";
import { eth, timeAgo, formatEth } from "@/lib/format";
import type { Profile, Transaction } from "@/lib/types";

type TreasuryInfo = {
  configured: boolean;
  address: string | null;
  network: string;
  balanceEth: string | null;
};

export default function TreasuryManager() {
  const { profile: me } = useAuth();
  const [wallet, setWallet] = useState<TreasuryInfo | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [opKind, setOpKind] = useState<"fund" | "send_user" | "withdraw">("fund");
  const [opAmount, setOpAmount] = useState("");
  const [opTarget, setOpTarget] = useState("");
  const [opNetwork, setOpNetwork] = useState<string>(WITHDRAW_NETWORKS[0]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pending, setPending] = useState<Transaction[]>([]);
  const [pendingDeposits, setPendingDeposits] = useState<Transaction[]>([]);
  const [lastTx, setLastTx] = useState<{ hash: string; label: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fees, setFees] = useState<Record<string, number>>(RARITY_MINT_FEES);
  const [savingFee, setSavingFee] = useState(false);

  async function load() {
    const supabase = supabaseBrowser();
    const [{ data: p }, { data: t }, { data: d }, { data: m }, treasuryRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .eq("type", "withdraw")
        .eq("status", "pending")
        .order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .eq("type", "deposit")
        .eq("status", "pending")
        .order("created_at"),
      supabase
        .from("mint_fee_settings")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1),
      fetch("/api/treasury", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => null),
    ]);
    setProfiles((p as Profile[]) ?? []);
    setPending((t as Transaction[]) ?? []);
    setPendingDeposits((d as Transaction[]) ?? []);
    const feeRow = (m as { fees?: Record<string, number> | null }[] | null)?.[0];
    if (feeRow?.fees) setFees({ ...RARITY_MINT_FEES, ...feeRow.fees });
    applyTreasury(treasuryRes);
  }

  function applyTreasury(treasuryRes: unknown) {
    if (treasuryRes && typeof treasuryRes === "object" && "address" in treasuryRes) {
      const info = treasuryRes as unknown as TreasuryInfo;
      setWallet((prev) =>
        prev?.address === info.address && prev?.balanceEth === info.balanceEth ? prev : info
      );
    }
    setWalletLoading(false);
  }

  useEffect(() => {
    let active = true;
    const supabase = supabaseBrowser();
    Promise.all([
      supabase.from("profiles").select("*").order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .eq("type", "withdraw")
        .eq("status", "pending")
        .order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .eq("type", "deposit")
        .eq("status", "pending")
        .order("created_at"),
      supabase
        .from("mint_fee_settings")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1),
      fetch("/api/treasury", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => null),
    ]).then(([{ data: p }, { data: t }, { data: d }, { data: m }, treasuryRes]) => {
      if (!active) return;
      setProfiles((p as Profile[]) ?? []);
      setPending((t as Transaction[]) ?? []);
      setPendingDeposits((d as Transaction[]) ?? []);
      const feeRow = (m as { fees?: Record<string, number> | null }[] | null)?.[0];
      if (feeRow?.fees) setFees({ ...RARITY_MINT_FEES, ...feeRow.fees });
      if (treasuryRes && typeof treasuryRes === "object" && "address" in treasuryRes) {
        setWallet(treasuryRes as unknown as TreasuryInfo);
      }
      setWalletLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  function asAdminPayload<T extends Record<string, unknown>>(payload: T): T & { action: keyof typeof payload | "confirm-deposit" | "send-withdrawal" } {
    return { ...payload, action: payload.action as never };
  }

  async function apiAction<T extends Record<string, unknown>>(payload: T & { action: string }): Promise<T & { ok?: boolean; txHash: string; depositedEth?: string; from?: string; blockNumber?: bigint }> {
    const supa = supabaseBrowser();
    const { data } = await supa.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Sign in again.");
    const res = await fetch("/api/treasury", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(asAdminPayload(payload)),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Request failed.");
    return json;
  }

  async function act(id: string, rpc: string, success: string) {
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc(rpc, { p_tx_id: id });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: success });
    await load();
  }

  async function confirmDeposit(txId: string) {
    setBusy(true);
    setMsg(null);
    setLastTx(null);
    try {
      const json = await apiAction({ action: "confirm-deposit" as const, txId });
      setMsg({ ok: true, text: `Deposit verified on-chain (${json.depositedEth} ETH) and credited.` });
      setLastTx({ hash: json.txHash, label: "Deposit" });
    } catch (err) {
      setMsg({ ok: false, text: formatEthError(err) });
    } finally {
      setBusy(false);
    }
  }

  async function sendWithdrawalOnChain(txId: string) {
    setBusy(true);
    setMsg(null);
    setLastTx(null);
    try {
      const json = await apiAction({ action: "send-withdrawal" as const, txId });
      setMsg({ ok: true, text: `ETH sent on-chain. Tx: ${json.txHash}` });
      setLastTx({ hash: json.txHash, label: "Withdrawal" });
    } catch (err) {
      setMsg({ ok: false, text: formatEthError(err) });
    } finally {
      setBusy(false);
    }
  }

  async function withdrawFromBackendWallet() {
    if (!wallet?.configured || !wallet.address) {
      setMsg({ ok: false, text: "Backend treasury wallet is not configured. Add TREASURY_PRIVATE_KEY to .env.local and restart the server." });
      return;
    }
    setBusy(true);
    setMsg(null);
    setLastTx(null);
    try {
      const json = await apiAction({ action: "withdraw" as const, to: opTarget.trim(), amountEth: opAmount.trim() });
      setMsg({ ok: true, text: `ETH sent on-chain. Tx: ${json.txHash}` });
      setLastTx({ hash: json.txHash, label: "Backend withdrawal" });
      setOpAmount("");
      setOpTarget("");
    } catch (err) {
      setMsg({ ok: false, text: formatEthError(err) });
    } finally {
      setBusy(false);
    }
  }

  function formatEthError(err: unknown): string {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return "Something went wrong.";
  }

  async function runOp() {
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc("admin_treasury_op", {
      p_kind: opKind,
      p_amount: Number(opAmount),
      p_target: opTarget || null,
      p_network: opKind === "withdraw" ? opNetwork : null,
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: "Treasury operation completed" });
    setOpAmount("");
    setOpTarget("");
    await load();
  }

  async function saveMintFees() {
    setSavingFee(true);
    setMsg(null);
    const payload: Record<string, number> = {};
    for (const r of RARITIES) payload[r] = Number(fees[r] ?? 0);
    const { error } = await supabaseBrowser().rpc("set_mint_fees", {
      p_fees: payload,
    });
    setSavingFee(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: "Rarity mint fees updated" });
    await load();
  }

  const total = profiles.reduce((s, p) => s + Number(p.balance_eth), 0);
  const userMap = new Map(profiles.map((p) => [p.id, p.username]));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-gradient-to-br from-card to-navy p-5">
          <p className="text-sm text-muted">Total user ETH held (treasury)</p>
          <p className="mt-1 break-all text-2xl font-extrabold sm:text-3xl">{eth(total)} ETH</p>
        </div>
        <div className="panel-3d rounded-3xl p-5">
          <p className="text-sm text-muted">Users with balance</p>
          <p className="mt-1 text-2xl font-extrabold sm:text-3xl">
            {profiles.filter((p) => Number(p.balance_eth) > 0).length}
          </p>
        </div>
        <div className="panel-3d rounded-3xl p-5">
          <p className="text-sm text-muted">Pending approvals</p>
          <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{pending.length + pendingDeposits.length}</p>
        </div>
      </div>

      {/* Backend treasury wallet card */}
      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-fg">Backend treasury wallet</h2>
            <p className="mt-1 text-sm text-muted">
              This is the app’s inbuilt Ethereum wallet where all deposits land on-chain. The
              private key is stored server-side only.
            </p>
          </div>
          {walletLoading && <p className="text-sm text-accent">Loading…</p>}
          {wallet?.configured && (
            <div className="flex shrink-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold text-emerald-400">
                  Configured
                </span>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-[10px] font-semibold text-amber-400">
                  On-chain ETH
                </span>
              </div>
              <a
                href={`https://etherscan.io/address/${wallet.address}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-accent underline"
              >
                Explorer view
              </a>
            </div>
          )}
          {!wallet?.configured && (
            <div className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/5 px-3 py-2 text-xs text-rose-300">
              Not configured. Add TREASURY_PRIVATE_KEY to .env.local and restart the server.
            </div>
          )}
        </div>

        {wallet?.configured && wallet.address && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-navy p-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] text-muted">Treasury address</p>
                <p className="mt-0.5 break-all font-mono text-[11px] font-semibold text-fg">
                  {wallet.address}
                </p>
              </div>
              <button
                onClick={() => {
                  if (wallet.address) navigator.clipboard.writeText(wallet.address);
                }}
                className="shrink-0 text-xs text-accent hover:underline"
              >
                Copy
              </button>
            </div>
            <div className="flex shrink-0 flex-wrap items-start gap-4 sm:flex-col sm:items-end sm:gap-0.5">
              <div className="flex flex-col gap-0.5">
                <p className="text-[10px] text-muted">Network</p>
                <p className="text-xs font-semibold text-fg">{wallet.network}</p>
              </div>
              <div className="flex flex-col gap-0.5">
                <p className="text-[10px] text-muted">On-chain balance</p>
                <p className="text-xs font-semibold text-emerald-400">
                  {wallet.balanceEth ? formatEth(parseFloat(wallet.balanceEth)).trim() : "…"} ETH
                </p>
              </div>
            </div>
          </div>
        )}

        {!wallet?.configured && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
            <p className="break-words text-xs text-amber-300">
              <strong>How to configure the backend wallet:</strong>
              <br />
              1. Generate a private key: <code className="break-all">node -e &quot;import(&apos;viem/accounts&apos;).then(a=&gt;console.log(a.generatePrivateKey()))&quot;</code>
              <br />
              2. Add <code className="break-all">TREASURY_PRIVATE_KEY=0x…</code> (and optionally <code className="break-all">ETH_RPC_URL=…</code>) to <code>.env.local</code>.
              <br />
              3. Restart the dev server. The wallet address will appear above.
            </p>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-line bg-navy/70 p-4">
          <h3 className="mb-2 text-sm font-semibold text-fg">Sending ETH into the backend wallet</h3>
          <p className="text-xs text-muted">
            Simply send ETH on Ethereum Mainnet from any wallet to the displayed address. The
            on-chain balance updates automatically.
          </p>
        </div>
      </div>

      {/* Admin ledger operations (internal balances) */}
      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Ledger operations (internal balances)</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          These operations adjust virtual balances only. Use the Backend treasury wallet panel
          above for real ETH in/out.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Operation</label>
            <select suppressHydrationWarning
              value={opKind}
              onChange={(e) => setOpKind(e.target.value as typeof opKind)}
              className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
            >
              <option value="fund">Fund ledger balance (credit my virtual balance)</option>
              <option value="send_user">Send ledger balance to a user</option>
              <option value="withdraw">Debit ledger balance (record a payout)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Amount (ETH)</label>
            <input suppressHydrationWarning
              type="number"
              min="0"
              step="0.0001"
              value={opAmount}
              onChange={(e) => setOpAmount(e.target.value)}
              className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
              placeholder="0.50"
            />
          </div>
          {opKind !== "fund" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                {opKind === "send_user" ? "User (username)" : "Destination address"}
              </label>
              <input suppressHydrationWarning
                value={opTarget}
                onChange={(e) => setOpTarget(e.target.value)}
                className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
                placeholder={opKind === "send_user" ? "@username" : "0x..."}
              />
            </div>
          )}
          {opKind === "withdraw" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Network</label>
              <select suppressHydrationWarning
                value={opNetwork}
                onChange={(e) => setOpNetwork(e.target.value)}
                className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
              >
                {WITHDRAW_NETWORKS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-end">
            <button
              onClick={runOp}
              disabled={busy || !opAmount || (opKind !== "fund" && !opTarget)}
              className="w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              Execute
            </button>
          </div>
        </div>
      </div>

      {/* Pending deposit requests */}
      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Pending deposit requests</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          Users submitted these after sending ETH to the backend wallet address. Verify the
          transaction on-chain, then confirm to credit their balance.
        </p>
        {pendingDeposits.length === 0 ? (
          <p className="text-sm text-muted">No pending deposits.</p>
        ) : (
          <div className="space-y-2">
            {pendingDeposits.map((t) => {
              const user = userMap.get(t.user_id) ?? "unknown";
              const submitter = t.counterparty || "unknown";
              const txHash = typeof t.meta?.tx_hash === "string" ? t.meta.tx_hash : null;
              return (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3"
                >
                  <div className="min-w-0 flex-1 basis-full sm:basis-0">
                    <p className="text-sm font-semibold text-fg">
                      @{user} · {formatEth(t.amount_eth)} ETH
                    </p>
                    <p className="truncate font-mono text-xs text-muted">
                      Tx: {submitter} · {timeAgo(t.created_at)}
                    </p>
                    {txHash && (
                      <a
                        href={`https://etherscan.io/tx/${txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-accent underline"
                      >
                        Etherscan {txHash.slice(0, 8)}...
                      </a>
                    )}
                  </div>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <button
                      onClick={() => confirmDeposit(t.id)}
                      disabled={busy}
                      className="flex-1 rounded-lg bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 sm:flex-none"
                    >
                      Verify &amp; confirm
                    </button>
                    <button
                      onClick={() => act(t.id, "reject_deposit", "Deposit declined")}
                      disabled={busy}
                      className="flex-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 sm:flex-none"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending withdrawal requests */}
      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Pending withdrawal requests</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          The user&apos;s balance was already deducted when they requested. Send the ETH from
          the backend wallet, then mark it sent here. Or decline to refund their balance.
        </p>
        {msg && (
          <p className={`mb-3 text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
            {msg.text}
          </p>
        )}
        {pending.length === 0 ? (
          <p className="text-sm text-muted">No pending requests.</p>
        ) : (
          <div className="space-y-2">
            {pending.map((t) => {
              const user = userMap.get(t.user_id) ?? "unknown";
              const networks =
                typeof t.meta?.network === "string" ? t.meta.network : WITHDRAW_NETWORKS[0];
              return (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3"
                >
                  <div className="min-w-0 flex-1 basis-full sm:basis-0">
                    <p className="text-sm font-semibold text-fg">
                      @{user} · {formatEth(t.amount_eth)} ETH
                    </p>
                    <p className="truncate font-mono text-xs text-muted">
                      To: {t.counterparty ?? "-"} · {networks} · {timeAgo(t.created_at)}
                    </p>
                  </div>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <button
                      onClick={() => sendWithdrawalOnChain(t.id)}
                      disabled={busy}
                      className="rounded-lg bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      Send on-chain
                    </button>
                    <button
                      onClick={() => act(t.id, "approve_withdrawal", "Withdrawal approved")}
                      disabled={busy}
                      className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:border-accent disabled:opacity-50"
                    >
                      Mark as sent
                    </button>
                    <button
                      onClick={() => act(t.id, "reject_withdrawal", "Withdrawal declined and refunded")}
                      disabled={busy}
                      className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                    >
                      Decline &amp; refund
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin blockchain withdrawals */}
      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Send ETH from backend wallet</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          Transfer real ETH from the backend treasury wallet to an external address on Ethereum
          Mainnet. Network gas fees are paid from the backend wallet.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Destination address</label>
            <input suppressHydrationWarning
              type="text"
              value={opTarget}
              onChange={(e) => setOpTarget(e.target.value)}
              className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
              placeholder="0x..."
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Amount (ETH)</label>
            <input suppressHydrationWarning
              type="number"
              min="0"
              step="0.0001"
              value={opAmount}
              onChange={(e) => setOpAmount(e.target.value)}
              className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
              placeholder="0.50"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={withdrawFromBackendWallet}
              disabled={busy || !wallet?.configured || !wallet.address || !opTarget || !opAmount}
              className="w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              Send on-chain
            </button>
          </div>
        </div>
        {lastTx && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
            <p className="text-xs text-amber-300">Last blockchain transaction:</p>
            <a
              href={`https://etherscan.io/tx/${lastTx.hash}`}
              target="_blank"
              rel="noreferrer"
              className="break-all text-xs text-accent underline"
            >
              {lastTx.label}: {lastTx.hash.slice(0, 12)}...
            </a>
          </div>
        )}
      </div>

      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Mint fee by rarity</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          Each rarity has its own fee, deducted from the creator&apos;s balance to mint and upload an
          NFT. Higher rarities cost more. Saving here updates the Creators page instantly.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RARITIES.map((r) => (
            <div key={r}>
              <label className="mb-1.5 block text-xs font-medium text-muted">{r} fee (ETH)</label>
              <input suppressHydrationWarning
                type="number"
                min="0"
                step="0.01"
                value={fees[r] ?? 0}
                onChange={(e) => setFees({ ...fees, [r]: Number(e.target.value) })}
                className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
              />
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={saveMintFees}
            disabled={savingFee || RARITIES.some((r) => Number(fees[r] ?? 0) < 0)}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
          >
            {savingFee ? "Saving..." : "Save mint fees"}
          </button>
          <button
            onClick={() => setFees(RARITY_MINT_FEES)}
            className="rounded-xl border border-line px-4 py-2.5 text-sm text-muted transition hover:text-fg"
          >
            Reset to defaults
          </button>
        </div>
      </div>

      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Pending deposit requests</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          Users submitted these after sending ETH to their deposit address. Verify the transfer
          on-chain, then confirm to credit their balance.
        </p>
        {pendingDeposits.length === 0 ? (
          <p className="text-sm text-muted">No pending deposits.</p>
        ) : (
          <div className="space-y-2">
            {pendingDeposits.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3"
              >
                <div className="min-w-0 flex-1 basis-full sm:basis-0">
                  <p className="text-sm font-semibold text-fg">
                    @{userMap.get(t.user_id) ?? "unknown"} · {eth(t.amount_eth)} ETH
                  </p>
                  <p className="truncate font-mono text-xs text-muted">
                    Tx: {t.counterparty ?? "not provided"} · {timeAgo(t.created_at)}
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <button
                    onClick={() => act(t.id, "approve_deposit", "Deposit confirmed and credited")}
                    disabled={busy}
                    className="flex-1 rounded-lg bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 sm:flex-none"
                  >
                    Confirm deposit
                  </button>
                  <button
                    onClick={() => act(t.id, "reject_deposit", "Deposit declined")}
                    disabled={busy}
                    className="flex-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 sm:flex-none"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Pending withdrawal requests</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          The user&apos;s balance was already deducted when they requested. Send the ETH from your
          treasury wallet, then mark it sent here. Or decline to refund their balance.
        </p>
        {msg && (
          <p className={`mb-3 text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
            {msg.text}
          </p>
        )}
        {pending.length === 0 ? (
          <p className="text-sm text-muted">No pending requests.</p>
        ) : (
          <div className="space-y-2">
            {pending.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-3"
              >
                <div className="min-w-0 flex-1 basis-full sm:basis-0">
                  <p className="text-sm font-semibold text-fg">
                    @{userMap.get(t.user_id) ?? "unknown"} · {eth(t.amount_eth)} ETH
                  </p>
                  <p className="truncate font-mono text-xs text-muted">
                    To: {t.counterparty ?? "-"} ·{" "}
                    {(t.meta as { network?: string } | null)?.network ?? ""} ·{" "}
                    {timeAgo(t.created_at)}
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <button
                    onClick={() => act(t.id, "approve_withdrawal", "Withdrawal approved")}
                    disabled={busy}
                    className="flex-1 rounded-lg bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 sm:flex-none"
                  >
                    Mark as sent
                  </button>
                  <button
                    onClick={() => act(t.id, "reject_withdrawal", "Withdrawal declined and refunded")}
                    disabled={busy}
                    className="flex-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 sm:flex-none"
                  >
                    Decline &amp; refund
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel-3d rounded-3xl p-4 sm:p-6">
        <h2 className="mb-1 font-bold">Treasury operations</h2>
        <p className="mb-4 text-xs leading-relaxed text-muted">
          Your own treasury balance: {eth(profiles.find((p) => p.id === me?.id)?.balance_eth)} ETH.
          Use this to record funds you moved from your external wallet, send ETH to a user, or
          record a payout to an external address.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Operation</label>
            <select suppressHydrationWarning
              value={opKind}
              onChange={(e) => setOpKind(e.target.value as typeof opKind)}
              className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
            >
              <option value="fund">Fund treasury (I sent ETH in)</option>
              <option value="send_user">Send ETH to a user</option>
              <option value="withdraw">Withdraw to external wallet</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Amount (ETH)</label>
            <input suppressHydrationWarning
              type="number"
              min="0"
              step="0.0001"
              value={opAmount}
              onChange={(e) => setOpAmount(e.target.value)}
              className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
              placeholder="0.50"
            />
          </div>
          {opKind !== "fund" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                {opKind === "send_user" ? "User (username, email or NVX ID)" : "Destination address"}
              </label>
              <input suppressHydrationWarning
                value={opTarget}
                onChange={(e) => setOpTarget(e.target.value)}
                className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
                placeholder={opKind === "send_user" ? "@username" : "0x..."}
              />
            </div>
          )}
          {opKind === "withdraw" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Network</label>
              <select suppressHydrationWarning
                value={opNetwork}
                onChange={(e) => setOpNetwork(e.target.value)}
                className="w-full rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
              >
                {WITHDRAW_NETWORKS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-end">
            <button
              onClick={runOp}
              disabled={busy || !opAmount || (opKind !== "fund" && !opTarget)}
              className="w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              Execute
            </button>
          </div>
        </div>
      </div>

      <div className="panel-3d rounded-3xl p-4 sm:p-6 text-sm text-muted">
        <h2 className="mb-2 font-bold text-fg">How the treasury works</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Users deposit ETH and their balance increases (test mode: simulated instantly).</li>
          <li>You adjust any user&apos;s balance in the Users tab.</li>
          <li>
            When a user withdraws, their balance is debited and the request appears here. Send the
            real ETH from your own wallet, then click Mark as sent.
          </li>
          <li>Mint fees are deducted from the creator&apos;s balance and recorded automatically.</li>
          <li>Purchases and offers move ETH between user balances automatically.</li>
        </ul>
      </div>
    </div>
  );
}
