"use client";

import { useState, useEffect } from "react";
import type { Address } from "viem";
import { useAuth } from "@/components/AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { WITHDRAW_NETWORKS } from "@/lib/config";
import { eth, ethToWeiHex } from "@/lib/format";
import { isEmbeddedUnlocked, sendFromEmbeddedWallet } from "@/lib/embeddedWallet";

type InjectedProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

type TreasuryInfo = {
  configured: boolean;
  address: string | null;
  network: string;
  balanceEth: string | null;
};

export default function WalletPanel({ onChanged }: { onChanged: () => Promise<void> }) {
  const { profile } = useAuth();
  const [treasuryInfo, setTreasuryInfo] = useState<TreasuryInfo | null>(null);
  const [treasuryLoading, setTreasuryLoading] = useState(true);
  const [depositAmount, setDepositAmount] = useState("");
  const [txHash, setTxHash] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawAddress, setWithdrawAddress] = useState("");
  const [network, setNetwork] = useState<string>(WITHDRAW_NETWORKS[0]);
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mobileTab, setMobileTab] = useState<"deposit" | "withdraw" | "p2p">("deposit");

  useEffect(() => {
    let active = true;
    fetch("/api/treasury", { cache: "no-store" })
      .then((res) => res.json())
      .then((info: TreasuryInfo) => {
        if (active) setTreasuryInfo(info);
      })
      .catch(() => {
        if (active) setTreasuryInfo(null);
      })
      .finally(() => {
        if (active) setTreasuryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
    await onChanged();
  }

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";
  const label = "mb-1.5 block text-xs font-medium text-muted";

  async function payFromWallet() {
    setMsg(null);
    const amountStr = depositAmount.toString().trim();
    if (!amountStr || !Number.isFinite(Number(amountStr)) || Number(amountStr) <= 0) {
      setMsg({ ok: false, text: "Enter a valid deposit amount." });
      return;
    }
    const address = treasuryInfo?.address;
    if (!address) {
      setMsg({ ok: false, text: "Backend treasury wallet is not configured. Contact support." });
      return;
    }
    const amountWei = BigInt(ethToWeiHex(amountStr));
    setBusy(true);
    try {
      let hash: string;
      if (isEmbeddedUnlocked()) {
        hash = await sendFromEmbeddedWallet(address as Address, amountWei);
      } else {
        const provider = (window as unknown as { ethereum?: InjectedProvider }).ethereum;
        const from = localStorage.getItem("wallet_address");
        if (!provider) {
          setMsg({
            ok: false,
            text: "No wallet extension found in this browser. Unlock the embedded wallet or install a browser wallet first.",
          });
          setBusy(false);
          return;
        }
        if (!from) {
          setMsg({
            ok: false,
            text: "Connect a wallet or unlock your embedded wallet first on the Wallet page.",
          });
          setBusy(false);
          return;
        }
        hash = (await provider.request({
          method: "eth_sendTransaction",
          params: [{ from, to: address as Address, value: amountWei }],
        })) as string;
      }
      await run(
        () => supabaseBrowser().rpc("request_deposit", { p_amount: Number(amountStr), p_tx_hash: hash }),
        "Payment sent. Deposit pending confirmation."
      );
      setDepositAmount("");
      setTxHash("");
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="panel-3d rounded-3xl p-5">
        <p className="text-sm text-muted">Available balance</p>
        <p className="text-3xl font-extrabold">{eth(profile?.balance_eth)} ETH</p>
      </div>

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>
      )}

      <div className="flex gap-2 lg:hidden" role="tablist" aria-label="Wallet actions">
        {([
          ["deposit", "Deposit"],
          ["withdraw", "Withdraw"],
          ["p2p", "Send P2P"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mobileTab === key}
            onClick={() => setMobileTab(key)}
            className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
              mobileTab === key
                ? "border-accent bg-accent text-white"
                : "border-line bg-card text-muted hover:border-accent/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`panel-3d rounded-3xl p-5 ${mobileTab === "deposit" ? "" : "hidden"} lg:block`}>
          <h2 className="mb-1 font-bold">Deposit ETH</h2>
          <p className="mb-4 text-xs text-muted">
            Send ETH to your personal deposit address, then submit it below. Your balance is
            credited once the treasury desk confirms the transfer.
          </p>
          <div className="mb-4 rounded-xl border border-line bg-navy p-3">
            <p className="text-[11px] text-muted">Backend wallet address</p>
            <p className="mt-0.5 break-all font-mono text-xs font-semibold text-fg">
              {treasuryInfo && treasuryInfo.address ? treasuryInfo.address : treasuryLoading ? (
                "Loading…"
              ) : (
                "Not configured"
              )}
            </p>
            <p className="mt-1 text-[11px] text-accent/90">
              This is the platform’s backend wallet. All deposits land here and are credited after on-chain confirmation.
            </p>
            {treasuryInfo?.address && (
              <button
                onClick={() => {
                  if (treasuryInfo.address) navigator.clipboard.writeText(treasuryInfo.address);
                }}
                className="mt-1 text-[11px] text-accent hover:underline"
              >
                Copy address
              </button>
            )}
          </div>
          <label className={label}>Amount sent (ETH)</label>
          <input suppressHydrationWarning type="number" inputMode="decimal" min="0" step="0.01" className={input} value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} placeholder="0.10" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["0.1", "0.5", "1", "2.5"].map((v) => (
              <button key={v} onClick={() => setDepositAmount(v)} className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:border-accent/50">
                {v} ETH
              </button>
            ))}
          </div>
          <label className={`${label} mt-3`}>Transaction hash</label>
          <input suppressHydrationWarning className={input} value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="0x..." />
          <button
            disabled={busy || !depositAmount || !txHash || !/^0x[0-9a-fA-F]{64}$/.test(txHash)}
            onClick={() =>
              run(
                () =>
                  supabaseBrowser().rpc("request_deposit", {
                    p_amount: Number(depositAmount),
                    p_tx_hash: txHash,
                  }),
                "Deposit submitted. Pending confirmation."
              ).then(() => {
                setDepositAmount("");
                setTxHash("");
              })
            }
            className="mt-4 w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
          >
            I have sent it
          </button>
          <div className="mt-3 border-t border-line pt-3">
            <button
              disabled={busy || !depositAmount || !treasuryInfo?.address}
              onClick={payFromWallet}
              className="w-full rounded-xl border border-accent/50 py-2.5 text-sm font-semibold text-accent transition hover:bg-accent/10 disabled:opacity-50"
            >
              Pay from wallet
            </button>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Your connected or embedded wallet authorizes the transfer. The deposit is credited
              after confirmation.
            </p>
          </div>
        </section>

        <section className={`panel-3d rounded-3xl p-5 ${mobileTab === "withdraw" ? "" : "hidden"} lg:block`}>
          <h2 className="mb-1 font-bold">Withdraw ETH</h2>
          <p className="mb-4 text-xs text-muted">
            Requests go to the treasury desk. After your request is approved, the treasury sends
            the ETH from its backend wallet on Ethereum Mainnet.
          </p>
          <label className={label}>Amount (ETH)</label>
          <input suppressHydrationWarning type="number" inputMode="decimal" min="0" step="0.01" className={input} value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} placeholder="0.05" />
          <label className={`${label} mt-3`}>Destination wallet address</label>
          <input suppressHydrationWarning className={input} value={withdrawAddress} onChange={(e) => setWithdrawAddress(e.target.value)} placeholder="0x..." />
          <label className={`${label} mt-3`}>Network</label>
          <select suppressHydrationWarning className={input} value={network} onChange={(e) => setNetwork(e.target.value)}>
            {WITHDRAW_NETWORKS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          {treasuryInfo?.address && network !== treasuryInfo.network && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-amber-400">
              The backend wallet currently pays out on {treasuryInfo.network}. Choose that network
              for automatic on-chain processing.
            </p>
          )}
          <button
            disabled={busy || !withdrawAmount || !withdrawAddress}
            onClick={() =>
              run(
                () =>
                  supabaseBrowser().rpc("withdraw_eth", {
                    p_amount: Number(withdrawAmount),
                    p_address: withdrawAddress,
                    p_network: network,
                  }),
                "Withdrawal request submitted"
              ).then(() => {
                setWithdrawAmount("");
                setWithdrawAddress("");
              })
            }
            className="mt-4 w-full rounded-xl border border-line py-2.5 text-sm font-semibold text-fg hover:border-accent/50 disabled:opacity-50"
          >
            Request Withdrawal
          </button>
        </section>

        <section className={`panel-3d rounded-3xl p-5 ${mobileTab === "p2p" ? "" : "hidden"} lg:block`}>
          <h2 className="mb-1 font-bold">Send P2P</h2>
          <p className="mb-4 text-xs text-muted">
            Transfer ETH instantly to another user with zero gas fees.
          </p>
          <label className={label}>Recipient username or wallet ID</label>
          <input suppressHydrationWarning className={input} autoCapitalize="off" autoCorrect="off" value={sendTo} onChange={(e) => setSendTo(e.target.value)} placeholder="@username or NVX-..." />
          <label className={`${label} mt-3`}>Amount to send (ETH)</label>
          <input suppressHydrationWarning type="number" inputMode="decimal" min="0" step="0.01" className={input} value={sendAmount} onChange={(e) => setSendAmount(e.target.value)} placeholder="0.02" />
          <button
            disabled={busy || !sendTo || !sendAmount}
            onClick={() =>
              run(
                () =>
                  supabaseBrowser().rpc("send_eth", {
                    p_recipient: sendTo,
                    p_amount: Number(sendAmount),
                  }),
                "Sent successfully"
              ).then(() => {
                setSendTo("");
                setSendAmount("");
              })
            }
            className="mt-4 w-full rounded-xl border border-line py-2.5 text-sm font-semibold text-fg hover:border-accent/50 disabled:opacity-50"
          >
            Send
          </button>
        </section>
      </div>
    </div>
  );
}
