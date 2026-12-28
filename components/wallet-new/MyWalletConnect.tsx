"use client";

import { useState } from "react";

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

export default function MyWalletConnect() {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    setError(null);
    const provider = window.ethereum;
    if (!provider) {
      setError("No wallet extension found in this browser.");
      return;
    }
    try {
      const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
      setAddress(accounts[0] ?? null);
      setChainId((await provider.request({ method: "eth_chainId" })) as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="panel-3d rounded-3xl p-6">
      <p className="font-semibold text-fg">Wallet connection</p>
      {address ? (
        <p className="mt-2 font-mono text-sm text-muted">
          {address.slice(0, 6)}...{address.slice(-4)} on chain{" "}
          {chainId ? parseInt(chainId, 16) : "?"}
        </p>
      ) : (
        <button
          onClick={connect}
          className="mt-3 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover"
        >
          Connect
        </button>
      )}
      {error && <p className="mt-2 text-sm text-rose-400">{error}</p>}
    </div>
  );
}
