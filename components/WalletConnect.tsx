"use client";

import { useEffect, useState } from "react";
import {
  EMBEDDED_WALLET_EVENT,
  getEmbeddedAddress,
  getEmbeddedBalance,
  isEmbeddedUnlocked,
} from "@/lib/embeddedWallet";
import { syncWalletAddress } from "@/lib/walletProfile";

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

const CHAIN_NAMES: Record<string, string> = {
  "0x1": "Ethereum Mainnet",
  "0xaa36a7": "Sepolia Testnet",
  "0x89": "Polygon",
  "0xa4b1": "Arbitrum One",
  "0xa": "Optimism",
  "0x2105": "Base",
  "0x38": "BNB Chain",
};

type Wallet = {
  name: string;
  desc: string;
  tags: string[];
  color: string;
  mark: string;
  icon?: string;
};

const WALLETS: Wallet[] = [
  { icon: "/wallets/metamask.ico", name: "MetaMask", desc: "The leading browser wallet for Ethereum and EVM chains.", tags: ["Popular"], color: "from-orange-400 to-amber-600", mark: "M" },
  { icon: "/wallets/coinbase.ico", name: "Coinbase Wallet", desc: "Your passport to the decentralized web and NFT collections.", tags: ["Popular", "Mobile"], color: "from-blue-500 to-blue-700", mark: "C" },
  { icon: "/wallets/trust.ico", name: "Trust Wallet", desc: "Multi-chain wallet trusted by 70M+ users.", tags: ["Popular", "Mobile"], color: "from-sky-500 to-blue-700", mark: "T" },
  { icon: "/wallets/phantom.svg", name: "Phantom", desc: "The friendly wallet for Solana, Ethereum and Polygon.", tags: ["Popular", "Multi-Chain"], color: "from-purple-500 to-violet-700", mark: "P" },
  { icon: "/wallets/rainbow.ico", name: "Rainbow", desc: "Fun, simple and secure Ethereum wallet for collectors.", tags: ["Mobile"], color: "from-rose-400 via-amber-400 to-indigo-500", mark: "R" },
  { icon: "/wallets/brave.ico", name: "Brave Wallet", desc: "Built into the Brave browser. No extension needed.", tags: ["Popular"], color: "from-orange-500 to-red-600", mark: "B" },
  { icon: "/wallets/ledger.ico", name: "Ledger", desc: "Industry-standard hardware security for cold storage.", tags: ["Hardware"], color: "from-slate-500 to-slate-800", mark: "L" },
  { icon: "/wallets/trezor.ico", name: "Trezor", desc: "The original cryptocurrency hardware wallet.", tags: ["Hardware"], color: "from-emerald-500 to-teal-700", mark: "T" },
  { icon: "/wallets/safepal.ico", name: "SafePal", desc: "Hardware, software and browser extension in one.", tags: ["Hardware", "Mobile"], color: "from-cyan-500 to-blue-700", mark: "S" },
  { icon: "/wallets/exodus.ico", name: "Exodus", desc: "Beautiful multi-asset wallet with built-in exchange.", tags: ["DeFi"], color: "from-indigo-500 to-purple-700", mark: "E" },
  { icon: "/wallets/okx.ico", name: "OKX Wallet", desc: "Universal Web3 portal with DEX and NFT tools.", tags: ["DeFi", "Multi-Chain"], color: "from-slate-600 to-slate-900", mark: "O" },
  { icon: "/wallets/zerion.ico", name: "Zerion", desc: "Smart, human-readable wallet for DeFi portfolios.", tags: ["DeFi"], color: "from-blue-400 to-indigo-700", mark: "Z" },
];

const FILTERS = ["All", "Popular", "Multi-Chain", "Hardware", "Mobile", "DeFi"];

function shortAddr(a: string) {
  return `${a.slice(0, 6)}...${a.slice(-4)}`;
}

type ProviderLike = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

async function loadInfo(
  address: string,
  provider?: ProviderLike
): Promise<{ balance: string; chainId: string }> {
  const eth = provider ?? window.ethereum;
  if (!eth) throw new Error("Wallet not available");
  const [hexBalance, chainId] = await Promise.all([
    eth.request({ method: "eth_getBalance", params: [address, "latest"] }) as Promise<string>,
    eth.request({ method: "eth_chainId" }) as Promise<string>,
  ]);
  const wei = BigInt(hexBalance);
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n) / 10n ** 14n;
  return { balance: `${whole}.${frac.toString().padStart(4, "0")}`, chainId };
}

export default function WalletConnect() {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [filter, setFilter] = useState("All");
  const [walletQuery, setWalletQuery] = useState("");

  useEffect(() => {
    const eth = window.ethereum;
    let active = true;
    const applyInfo = (acc: string) => {
      setAddress(acc);
      void syncWalletAddress(acc);
      if (isEmbeddedUnlocked() && getEmbeddedAddress()?.toLowerCase() === acc.toLowerCase()) {
        getEmbeddedBalance(acc as `0x${string}`)
          .then((value) => {
            if (!active) return;
            setBalance(value);
            setChainId("0x1");
          })
          .catch(() => {});
        return;
      }
      if (eth) {
        loadInfo(acc)
          .then((info) => {
            if (!active) return;
            setBalance(info.balance);
            setChainId(info.chainId);
          })
          .catch(() => {});
      } else {
        setBalance(null);
        setChainId(null);
      }
    };
    const syncSaved = () => {
      const acc = localStorage.getItem("wallet_address");
      if (acc) {
        applyInfo(acc);
      } else {
        setAddress(null);
        setBalance(null);
        setChainId(null);
      }
    };
    const saved = localStorage.getItem("wallet_address");
    if (saved) {
      Promise.resolve().then(() => applyInfo(saved));
    }
    const onAccounts = (...args: unknown[]) => {
      const accounts = (args[0] as string[]) ?? [];
      const acc = accounts[0] ?? null;
      if (acc) {
        localStorage.setItem("wallet_address", acc);
        applyInfo(acc);
      } else {
        localStorage.removeItem("wallet_address");
        setAddress(null);
        setBalance(null);
        setChainId(null);
      }
    };
    eth?.on?.("accountsChanged", onAccounts);
    window.addEventListener(EMBEDDED_WALLET_EVENT, syncSaved);
    return () => {
      active = false;
      eth?.removeListener?.("accountsChanged", onAccounts);
      window.removeEventListener(EMBEDDED_WALLET_EVENT, syncSaved);
    };
  }, []);

  async function connect() {
    setError(null);
    const eth = window.ethereum;
    if (!eth) {
      setError(
        "No wallet extension detected in this browser. Install one of the wallets below, or paste your public address instead."
      );
      return;
    }
    setBusy(true);
    try {
      const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
      const acc = accounts[0];
      if (!acc) throw new Error("No account was returned by the wallet");
      localStorage.setItem("wallet_address", acc);
      void syncWalletAddress(acc);
      const info = await loadInfo(acc);
      setAddress(acc);
      setBalance(info.balance);
      setChainId(info.chainId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function connectWalletConnect() {
    setError(null);
    const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
    if (!projectId) {
      setError("WalletConnect is not configured yet.");
      return;
    }
    setBusy(true);
    try {
      const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
      const provider = await EthereumProvider.init({
        projectId,
        chains: [1],
        optionalChains: [137, 42161, 10, 8453, 11155111],
        showQrModal: true,
        metadata: {
          name: "Nova NFT",
          description: "NFT marketplace",
          url: window.location.origin,
          icons: [`${window.location.origin}/favicon.ico`],
        },
      });
      await provider.connect();
      const acc = provider.accounts?.[0];
      if (!acc) throw new Error("No account returned by the wallet");
      localStorage.setItem("wallet_address", acc);
      void syncWalletAddress(acc);
      setAddress(acc);
      const info = await loadInfo(acc, provider);
      setBalance(info.balance);
      setChainId(info.chainId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    localStorage.removeItem("wallet_address");
    setAddress(null);
    setBalance(null);
    setChainId(null);
    setError(null);
  }

  function saveManualAddress() {
    setError(null);
    const addr = manual.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) {
      setError(
        "That does not look like a wallet address. It should start with 0x followed by 40 characters."
      );
      return;
    }
    localStorage.setItem("wallet_address", addr);
    void syncWalletAddress(addr);
    setAddress(addr);
    setManual("");
    if (window.ethereum) {
      loadInfo(addr)
        .then((info) => {
          setBalance(info.balance);
          setChainId(info.chainId);
        })
        .catch(() => {
          setBalance(null);
          setChainId(null);
        });
    } else {
      setBalance(null);
      setChainId(null);
    }
  }

  const visible = WALLETS.filter(
    (w) =>
      (filter === "All" || w.tags.includes(filter)) &&
      w.name.toLowerCase().includes(walletQuery.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-sm text-muted">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400">
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        Secure connection. External wallets keep their keys on your device. The embedded wallet encrypts keys locally in your browser and never sends them to our servers.
      </div>

      <div className="panel-3d rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-fg">Your connected wallet</p>
            <p className="mt-1 text-sm text-muted">
              {address ? "Connected on this device" : "No wallet connected yet"}
            </p>
          </div>
          {address ? (
            <button
              onClick={disconnect}
              className="rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-fg transition hover:border-rose-500/40"
            >
              Disconnect
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={connect}
                disabled={busy}
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
              >
                {busy ? "Connecting..." : "Connect Wallet"}
              </button>
              <button
                onClick={connectWalletConnect}
                disabled={busy}
                className="flex items-center gap-2 rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-fg transition hover:border-accent/50 disabled:opacity-50"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="5" height="5" x="3" y="3" rx="1" />
                  <rect width="5" height="5" x="16" y="3" rx="1" />
                  <rect width="5" height="5" x="3" y="16" rx="1" />
                  <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
                  <path d="M21 21v.01" />
                  <path d="M12 7v3a2 2 0 0 1-2 2H7" />
                  <path d="M3 12h.01" />
                </svg>
                QR code
              </button>
            </div>
          )}
        </div>

        {address && (
          <div className="mt-5 grid gap-3 rounded-xl border border-line bg-navy p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted">Address</p>
              <p className="font-mono text-sm font-semibold text-fg">{shortAddr(address)}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Network</p>
              <p className="text-sm font-semibold text-fg">
                {chainId ? (CHAIN_NAMES[chainId] ?? `Chain ${parseInt(chainId, 16)}`) : "Not available"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">On-chain balance</p>
              <p className="text-sm font-semibold text-fg">{balance ? `${balance} ETH` : "Not available"}</p>
            </div>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-rose-400">{error}</p>}
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input suppressHydrationWarning
            value={walletQuery}
            onChange={(e) => setWalletQuery(e.target.value)}
            placeholder="Search wallets..."
            className="w-full max-w-60 rounded-xl border border-line bg-navy px-4 py-2 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent"
          />
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                filter === f
                  ? "border-accent bg-accent text-white"
                  : "border-line bg-card text-muted hover:border-accent/50 hover:text-fg"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((w) => (
            <div
              key={w.name}
              className="flex flex-col panel-3d rounded-2xl p-4 transition hover:border-accent/40"
            >
              <div className="flex items-center gap-3">
                {w.icon ? (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 ring-1 ring-white/20">
                    <img src={w.icon} alt={w.name} className="h-full w-full object-contain" />
                  </div>
                ) : (
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${w.color} text-lg font-black text-white ring-1 ring-white/20`}
                  >
                    {w.mark}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-fg">{w.name}</p>
                  <p className="text-[11px] text-muted">{w.tags.join(" · ")}</p>
                </div>
              </div>
              <p className="mt-3 flex-1 text-xs leading-relaxed text-muted">{w.desc}</p>
              <button
                onClick={connect}
                className="mt-3 w-full rounded-lg border border-line py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
              >
                Connect
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="panel-3d rounded-3xl p-6">
        <p className="mb-2 text-sm font-medium text-fg">
          No extension? Paste your public wallet address instead:
        </p>
        <div className="flex gap-2">
          <input suppressHydrationWarning
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="0x..."
            className="flex-1 rounded-xl border border-line bg-navy px-4 py-2.5 font-mono text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
          />
          <button
            onClick={saveManualAddress}
            disabled={!manual}
            className="rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-fg hover:border-accent/50 disabled:opacity-50"
          >
            Use address
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
          You can also scan the QR code with a mobile wallet to connect through WalletConnect.
        </p>
      </div>
    </div>
  );
}
