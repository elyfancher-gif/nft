"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import {
  activateEmbeddedWallet,
  createEmbeddedWallet,
  EMBEDDED_WALLET_EVENT,
  getEmbeddedAddress,
  getEmbeddedBalance,
  getStoredKeystore,
  importEmbeddedWalletFromMnemonic,
  importEmbeddedWalletFromPrivateKey,
  lockEmbeddedWallet,
  removeEmbeddedWallet,
  unlockEmbeddedWallet,
  type EmbeddedKeystore,
} from "@/lib/embeddedWallet";

type Panel = "none" | "create" | "import" | "backup";
type ImportKind = "phrase" | "key";

function shortAddr(value: string) {
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

export default function EmbeddedWallet() {
  const [keystore, setKeystore] = useState<EmbeddedKeystore | null>(null);
  const [unlockedAddress, setUnlockedAddress] = useState<Address | null>(null);
  const [panel, setPanel] = useState<Panel>("none");
  const [importKind, setImportKind] = useState<ImportKind>("phrase");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [secret, setSecret] = useState("");
  const [mnemonic, setMnemonic] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const sync = () => {
      setKeystore(getStoredKeystore());
      setUnlockedAddress(getEmbeddedAddress());
    };
    Promise.resolve().then(sync);
    window.addEventListener(EMBEDDED_WALLET_EVENT, sync);
    return () => window.removeEventListener(EMBEDDED_WALLET_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!unlockedAddress) return;
    let active = true;
    getEmbeddedBalance(unlockedAddress)
      .then((value) => {
        if (active) setBalance(value);
      })
      .catch(() => {
        if (active) setBalance(null);
      });
    return () => {
      active = false;
    };
  }, [unlockedAddress]);

  const input =
    "w-full rounded-xl border border-line bg-navy px-4 py-3 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";
  const label = "mb-1.5 block text-xs font-medium text-muted";
  const secondaryBtn =
    "rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-fg transition hover:border-accent/50 disabled:opacity-50";

  function cancel() {
    setPanel("none");
    setPassword("");
    setConfirmPassword("");
    setSecret("");
    setMsg(null);
  }

  async function createWallet() {
    setMsg(null);
    if (password !== confirmPassword) {
      setMsg({ ok: false, text: "Passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      const result = await createEmbeddedWallet(password);
      setMnemonic(result.mnemonic);
      setPassword("");
      setConfirmPassword("");
      setPanel("backup");
      setMsg({ ok: true, text: "Wallet created and unlocked. Back up your recovery phrase below." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function importWallet() {
    setMsg(null);
    if (password !== confirmPassword) {
      setMsg({ ok: false, text: "Passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      const address =
        importKind === "phrase"
          ? await importEmbeddedWalletFromMnemonic(secret, password)
          : await importEmbeddedWalletFromPrivateKey(secret, password);
      setPassword("");
      setConfirmPassword("");
      setSecret("");
      setPanel("none");
      setMsg({ ok: true, text: `Wallet ${shortAddr(address)} imported and unlocked.` });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    setMsg(null);
    setBusy(true);
    try {
      await unlockEmbeddedWallet(password);
      setPassword("");
      setMsg({ ok: true, text: "Wallet unlocked for this session." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  function lock() {
    lockEmbeddedWallet();
    setBalance(null);
    setPassword("");
    setMsg({ ok: true, text: "Wallet locked." });
  }

  function forget() {
    if (
      !window.confirm(
        "Remove this embedded wallet from this browser? Make sure you have backed up your recovery phrase first."
      )
    ) {
      return;
    }
    removeEmbeddedWallet();
    setBalance(null);
    setMnemonic(null);
    setPanel("none");
    setPassword("");
    setConfirmPassword("");
    setSecret("");
    setMsg({ ok: true, text: "Embedded wallet removed from this browser." });
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMsg({ ok: true, text: `${label} copied to clipboard.` });
    } catch {
      setMsg({ ok: false, text: "Could not copy automatically. Please copy it manually." });
    }
  }

  function activate() {
    try {
      activateEmbeddedWallet();
      setMsg({ ok: true, text: "Embedded wallet set as your active wallet." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <section className="rounded-2xl border border-accent/35 bg-gradient-to-br from-accent/10 via-card to-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-fg">Embedded wallet</h2>
            <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              Built in
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            Create a new wallet or import an existing one directly in Nova. Your keys are encrypted
            with your password and stored only in this browser. Nothing is sent to our servers.
          </p>
        </div>
        {unlockedAddress && (
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            Unlocked
          </span>
        )}
      </div>

      {msg && (
        <p className={`mt-4 text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>
          {msg.text}
        </p>
      )}

      {panel === "backup" && mnemonic && (
        <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/5 p-5">
          <h3 className="font-bold text-fg">Back up your recovery phrase</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Write these words down in order and store them somewhere safe. Anyone with this phrase
            can access your wallet. Nova will never ask you for it.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-line bg-navy p-3 font-mono text-sm text-fg sm:grid-cols-3 md:grid-cols-4">
            {mnemonic.split(" ").map((word, index) => (
              <span key={`${word}-${index}`} className="flex gap-1.5">
                <span className="text-muted">{index + 1}.</span>
                {word}
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => copyText(mnemonic, "Recovery phrase")}
              className={secondaryBtn}
            >
              Copy phrase
            </button>
            <button
              onClick={() => {
                setMnemonic(null);
                setPanel("none");
              }}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover"
            >
              I have saved it
            </button>
          </div>
        </div>
      )}

      {!mnemonic && keystore && unlockedAddress && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 rounded-xl border border-line bg-navy p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted">Wallet address</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-fg">
                {shortAddr(unlockedAddress)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Network</p>
              <p className="mt-0.5 text-sm font-semibold text-fg">Ethereum Mainnet</p>
            </div>
            <div>
              <p className="text-xs text-muted">On-chain balance</p>
              <p className="mt-0.5 text-sm font-semibold text-fg">
                {balance ? `${balance} ETH` : "Loading..."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => copyText(unlockedAddress, "Wallet address")} className={secondaryBtn}>
              Copy address
            </button>
            <button onClick={activate} className={secondaryBtn}>
              Use as active wallet
            </button>
            <button onClick={lock} className={secondaryBtn}>
              Lock
            </button>
            <button
              onClick={forget}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-muted transition hover:border-rose-500/40 hover:text-rose-400"
            >
              Remove
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            Unlocked for this session only. Refreshing the page or locking the wallet requires your
            password again. On-chain transactions use Ethereum Mainnet and require real ETH for
            network fees.
          </p>
        </div>
      )}

      {!mnemonic && keystore && !unlockedAddress && (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-line bg-navy p-4">
            <p className="text-xs text-muted">Wallet address</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-fg">
              {shortAddr(keystore.address)}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-52 flex-1">
              <label className={label}>Wallet password</label>
              <input suppressHydrationWarning
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void unlock();
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                className={input}
              />
            </div>
            <button
              onClick={unlock}
              disabled={busy || !password}
              className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? "Unlocking..." : "Unlock wallet"}
            </button>
            <button
              onClick={forget}
              className="rounded-xl border border-line px-4 py-3 text-sm text-muted transition hover:border-rose-500/40 hover:text-rose-400"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {!keystore && panel === "none" && (
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={() => {
              setPanel("create");
              setMsg(null);
            }}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover"
          >
            Create new wallet
          </button>
          <button
            onClick={() => {
              setPanel("import");
              setMsg(null);
            }}
            className={secondaryBtn}
          >
            Import existing wallet
          </button>
        </div>
      )}

      {panel === "create" && (
        <div className="mt-5 space-y-4 rounded-xl border border-line bg-navy p-5">
          <div>
            <h3 className="font-semibold text-fg">Create a new wallet</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Choose a password to encrypt your new wallet. You will receive a 12 word recovery
              phrase to back up.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>New wallet password</label>
              <input suppressHydrationWarning
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                className={input}
              />
            </div>
            <div>
              <label className={label}>Confirm password</label>
              <input suppressHydrationWarning
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                autoComplete="new-password"
                className={input}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={createWallet}
              disabled={busy || !password || !confirmPassword}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? "Creating..." : "Create wallet"}
            </button>
            <button onClick={cancel} className={secondaryBtn}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {panel === "import" && (
        <div className="mt-5 space-y-4 rounded-xl border border-line bg-navy p-5">
          <div>
            <h3 className="font-semibold text-fg">Import an existing wallet</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Import with a recovery phrase or private key. The secret is encrypted locally and
              never leaves this browser.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setImportKind("phrase")}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                importKind === "phrase"
                  ? "border-accent bg-accent text-white"
                  : "border-line text-muted hover:text-fg"
              }`}
            >
              Recovery phrase
            </button>
            <button
              onClick={() => setImportKind("key")}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                importKind === "key"
                  ? "border-accent bg-accent text-white"
                  : "border-line text-muted hover:text-fg"
              }`}
            >
              Private key
            </button>
          </div>
          <div>
            <label className={label}>
              {importKind === "phrase" ? "Recovery phrase (12 or 24 words)" : "Private key"}
            </label>
            {importKind === "phrase" ? (
              <textarea suppressHydrationWarning
                rows={3}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="word1 word2 word3 ..."
                autoComplete="off"
                spellCheck={false}
                className={input}
              />
            ) : (
              <input suppressHydrationWarning
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="0x..."
                autoComplete="off"
                spellCheck={false}
                className={`${input} font-mono`}
              />
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>Encryption password</label>
              <input suppressHydrationWarning
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                className={input}
              />
            </div>
            <div>
              <label className={label}>Confirm password</label>
              <input suppressHydrationWarning
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                autoComplete="new-password"
                className={input}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={importWallet}
              disabled={busy || !secret || !password || !confirmPassword}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? "Importing..." : "Import wallet"}
            </button>
            <button onClick={cancel} className={secondaryBtn}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <p className="mt-5 rounded-xl border border-line bg-navy/70 px-4 py-3 text-[11px] leading-relaxed text-muted">
        Security note: never share your recovery phrase or private key with anyone, including Nova
        support. This wallet is stored encrypted in this browser. If you clear browser data or
        forget your password, restore access with your recovery phrase or private key.
      </p>
    </section>
  );
}
