"use client";

import { useAuth } from "@/components/AuthProvider";
import EmbeddedWallet from "@/components/EmbeddedWallet";
import WalletConnect from "@/components/WalletConnect";
import WalletPanel from "@/components/dashboard/WalletPanel";
import { walletId } from "@/lib/format";

export default function WalletHub() {
  const { profile, refreshProfile } = useAuth();

  return (
    <div className="space-y-12">
      <EmbeddedWallet />
      <WalletConnect />

      {profile ? (
        <section>
          <h2 className="mb-4 text-2xl font-bold">Your funds</h2>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 panel-3d rounded-3xl p-5">
            <div>
              <p className="text-sm text-muted">Your wallet ID</p>
              <p className="font-mono text-xl font-bold text-fg">{walletId(profile.id)}</p>
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-muted">
              Share this ID to receive ETH from other users. It works in the Send form
              in place of a username.
            </p>
          </div>
          <WalletPanel onChanged={async () => { await refreshProfile(); }} />
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed border-line bg-card/40 p-6 text-center text-sm text-muted">
          Sign in to deposit, withdraw and send funds.
        </p>
      )}
    </div>
  );
}
