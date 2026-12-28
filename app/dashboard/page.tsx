"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import WalletPanel from "@/components/dashboard/WalletPanel";
import ProfileSettings from "@/components/dashboard/ProfileSettings";
import BlueTickPanel from "@/components/dashboard/BlueTickPanel";
import BlueTickBadge from "@/components/BlueTickBadge";
import MyNfts from "@/components/dashboard/MyNfts";
import TxHistory from "@/components/dashboard/TxHistory";
import NftCard from "@/components/NftCard";
import AuctionsList from "@/components/dashboard/AuctionsList";
import CountUp from "@/components/CountUp";
import { cleanNotification, eth, walletId } from "@/lib/format";
import type { Nft, Notification, Transaction } from "@/lib/types";

type Tab = "Overview" | "Wallet" | "My NFTs" | "Saved" | "Auctions" | "Transactions" | "Blue Tick" | "Settings";

type IconName =
  | "grid"
  | "wallet"
  | "image"
  | "heart"
  | "clock"
  | "arrows"
  | "sliders"
  | "plus"
  | "spark"
  | "compass";

const TABS: { id: Tab; hint: string; icon: IconName }[] = [
  { id: "Overview", hint: "Portfolio at a glance", icon: "grid" },
  { id: "Wallet", hint: "Deposit, withdraw, send", icon: "wallet" },
  { id: "My NFTs", hint: "Your minted artwork", icon: "image" },
  { id: "Saved", hint: "Favourites and wishlist", icon: "heart" },
  { id: "Auctions", hint: "Live bidding rooms", icon: "clock" },
  { id: "Transactions", hint: "History and notifications", icon: "arrows" },
  { id: "Blue Tick", hint: "Verification badge", icon: "spark" },
  { id: "Settings", hint: "Profile and preferences", icon: "sliders" },
];

function Icon({ name, size = 17 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "grid" && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </>
      )}
      {name === "wallet" && (
        <>
          <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
          <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
          <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
        </>
      )}
      {name === "image" && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="9" cy="9" r="1.8" />
          <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
        </>
      )}
      {name === "heart" && (
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      )}
      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
      {name === "arrows" && (
        <>
          <path d="M8 3 4 7l4 4" />
          <path d="M4 7h16" />
          <path d="m16 21 4-4-4-4" />
          <path d="M20 17H4" />
        </>
      )}
      {name === "sliders" && (
        <>
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h16" />
          <circle cx="9" cy="6" r="2" />
          <circle cx="15" cy="12" r="2" />
          <circle cx="8" cy="18" r="2" />
        </>
      )}
      {name === "plus" && (
        <>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </>
      )}
      {name === "spark" && (
        <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z" />
      )}
      {name === "compass" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m15.5 8.5-2 5-5 2 2-5Z" />
        </>
      )}
    </svg>
  );
}

export default function DashboardPage() {
  const { profile, loading, refreshProfile } = useAuth();
  const [tab, setTab] = useState<Tab>("Overview");
  const [nfts, setNfts] = useState<Nft[]>([]);
  const [saved, setSaved] = useState<Nft[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [notifs, setNotifs] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    if (!profile) return;
    const supabase = supabaseBrowser();
    const [{ data: n }, { data: t }, { data: no }] = await Promise.all([
      supabase
        .from("nfts")
        .select("*")
        .eq("owner_id", profile.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("notifications")
        .select("*")
        .or(`user_id.eq.${profile.id},is_broadcast.eq.true`)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    setNfts((n as Nft[]) ?? []);
    setTxs((t as Transaction[]) ?? []);
    setNotifs((no as Notification[]) ?? []);
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    const supabase = supabaseBrowser();
    Promise.all([
      supabase
        .from("nfts")
        .select("*")
        .eq("owner_id", profile.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("notifications")
        .select("*")
        .or(`user_id.eq.${profile.id},is_broadcast.eq.true`)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase.from("favorites").select("nft_id").eq("user_id", profile.id),
    ]).then(([{ data: n }, { data: t }, { data: no }, { data: f }]) => {
      if (!active) return;
      setNfts((n as Nft[]) ?? []);
      setTxs((t as Transaction[]) ?? []);
      setNotifs((no as Notification[]) ?? []);
      const favIds = (f ?? []).map((x: { nft_id: string }) => x.nft_id);
      if (favIds.length === 0) {
        setSaved([]);
        return;
      }
      supabase
        .from("nfts")
        .select("*")
        .in("id", favIds)
        .then(({ data: s }) => {
          if (active) setSaved((s as Nft[]) ?? []);
        });
    });
    return () => {
      active = false;
    };
  }, [profile]);

  async function onWalletChange() {
    await refreshProfile();
    await load();
  }

  if (!loading && !profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="panel-3d panel-3d-glow rounded-3xl p-10">
          <h1 className="title-3d text-2xl font-extrabold">Sign in required</h1>
          <p className="mt-2 text-muted">You need an account to access the dashboard.</p>
          <Link
            href="/auth"
            className="btn-3d mt-6 inline-block rounded-xl bg-accent px-6 py-3 font-semibold text-white hover:bg-accent-hover"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const overviewStats: { label: string; hint: string; value: number; icon: IconName; tab: Tab }[] = [
    { label: "My NFTs", hint: "Artworks owned", value: nfts.length, icon: "image", tab: "My NFTs" },
    { label: "Saved", hint: "Wishlist items", value: saved.length, icon: "heart", tab: "Saved" },
    { label: "Transactions", hint: "Recent activity", value: txs.length, icon: "arrows", tab: "Transactions" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-line bg-card/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_12px_rgba(198,162,75,0.95)]" />
            Workspace
          </p>
          <h1 className="title-3d text-3xl font-extrabold tracking-tight sm:text-4xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Welcome back, <span className="inline-flex items-center gap-1 font-semibold text-fg">@{profile?.username}{profile?.blue_tick && <BlueTickBadge size={15} />}</span>
          </p>
        </div>
        <Link
          href="/create"
          className="btn-3d inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          <Icon name="plus" size={16} />
          Mint Artwork
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
        <aside className="panel-3d rounded-3xl p-3 lg:sticky lg:top-24 lg:p-4">
          <div className="mb-4 hidden items-center gap-3 rounded-2xl border border-line bg-navy/60 p-3 lg:flex">
            <span className="icon-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-accent to-amber-700 text-base font-extrabold uppercase text-white">
              {(profile?.display_name || profile?.username || "N").slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-1 truncate text-sm font-semibold text-fg">
                {profile?.display_name || profile?.username}
                {profile?.blue_tick && <BlueTickBadge size={14} />}
              </p>
              <p className="flex items-center gap-1 truncate text-[11px] text-muted">
                @{profile?.username}
                {profile?.blue_tick && <BlueTickBadge size={12} />}
              </p>
            </div>
          </div>

          <p className="mb-2 hidden px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted lg:block">
            Menu
          </p>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:flex lg:flex-col">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition duration-300 lg:px-3.5 lg:py-3 ${
                    active
                      ? "bg-gradient-to-r from-accent/25 via-accent/10 to-transparent text-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_12px_26px_-16px_rgba(198,162,75,0.8)]"
                      : "text-muted hover:translate-x-0.5 hover:bg-fg/5 hover:text-fg"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition duration-300 ${
                      active
                        ? "icon-3d border-accent/60 bg-gradient-to-br from-amber-300 via-accent to-amber-700 text-white"
                        : "border-line bg-navy/70 text-muted group-hover:border-accent/40 group-hover:text-fg"
                    }`}
                  >
                    <Icon name={t.icon} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{t.id}</span>
                    <span className="hidden truncate text-[11px] opacity-70 lg:block">{t.hint}</span>
                  </span>
                  {active && (
                    <span className="absolute right-2 top-1/2 hidden h-6 w-1 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_12px_rgba(198,162,75,0.9)] lg:block" />
                  )}
                </button>
              );
            })}
          </div>

          <Link
            href="/create"
            className="btn-3d mt-4 hidden items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-accent to-amber-700 px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_-14px_rgba(198,162,75,0.9)] lg:flex"
          >
            Mint new artwork
            <Icon name="plus" size={16} />
          </Link>
        </aside>

        <section key={tab} className="fade-page min-w-0">
          {tab === "Overview" && (
            <div className="space-y-6">
              <div className="grid gap-6 xl:grid-cols-3">
                <div className="panel-3d panel-3d-glow relative overflow-hidden rounded-3xl p-6 sm:p-8 xl:col-span-2">
              <div className="glow-gold pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full" />
              <div className="glow-sky pointer-events-none absolute -bottom-24 right-16 h-48 w-48 rounded-full" />
                  <div className="relative">
                    <div className="flex items-center gap-3">
                      <span className="icon-3d flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-accent to-amber-700 text-white">
                        <Icon name="wallet" size={18} />
                      </span>
                      <p className="text-sm font-medium text-muted">Custodial Ethereum balance</p>
                    </div>
                    <p className="mt-5 text-4xl font-extrabold tracking-tight text-fg sm:text-5xl">
                      {eth(profile?.balance_eth)}{" "}
                      <span className="text-xl font-semibold text-muted sm:text-2xl">ETH</span>
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      Wallet ID:{" "}
                      <span className="break-all font-mono font-semibold text-fg">
                        {profile ? walletId(profile.id) : ""}
                      </span>
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        onClick={() => setTab("Wallet")}
                        className="btn-3d rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
                      >
                        Deposit
                      </button>
                      <button
                        onClick={() => setTab("Wallet")}
                        className="btn-3d rounded-xl border border-line bg-navy/60 px-5 py-2.5 text-sm font-semibold text-fg backdrop-blur transition hover:border-accent/60"
                      >
                        Withdraw
                      </button>
                      <button
                        onClick={() => setTab("Wallet")}
                        className="btn-3d rounded-xl border border-line bg-navy/60 px-5 py-2.5 text-sm font-semibold text-fg backdrop-blur transition hover:border-accent/60"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
                  {overviewStats.map((s) => (
                    <button
                      key={s.label}
                      onClick={() => setTab(s.tab)}
                      className="panel-3d lift-3d group rounded-2xl p-5 text-left"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-muted">{s.label}</p>
                          <p className="mt-1 text-3xl font-extrabold tabular-nums text-fg">
                            <CountUp value={s.value} />
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">{s.hint}</p>
                        </div>
                        <span className="icon-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-navy text-accent transition duration-300 group-hover:scale-110 group-hover:border-accent/50 group-hover:text-accent-hover">
                          <Icon name={s.icon} size={19} />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="panel-3d rounded-3xl p-6 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="title-3d font-bold">Notifications</h2>
                    <span className="rounded-full border border-line bg-navy/70 px-3 py-1 text-[11px] font-semibold text-muted">
                      Latest {Math.min(notifs.length, 5)}
                    </span>
                  </div>
                  {notifs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-line bg-navy/40 p-8 text-center">
                      <span className="icon-3d mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-accent/30 to-sky-400/20 text-accent">
                        <Icon name="spark" size={20} />
                      </span>
                      <p className="mt-3 text-sm text-muted">Nothing yet. Activity will appear here.</p>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {notifs.slice(0, 5).map((n) => (
                        <li
                          key={n.id}
                          className="group rounded-2xl border border-line bg-navy/60 px-4 py-3 text-sm transition duration-300 hover:-translate-y-0.5 hover:border-accent/40"
                        >
                          <span className="flex items-center gap-2 font-semibold text-fg">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                            {n.title}
                          </span>
                          {n.message && (
                            <span className="mt-1 block pl-3.5 text-muted">{cleanNotification(n.message)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="panel-3d rounded-3xl p-6">
                  <h2 className="title-3d font-bold">Quick actions</h2>
                  <div className="mt-4 space-y-2">
                    <Link
                      href="/create"
                      className="btn-3d flex items-center justify-between gap-3 rounded-2xl border border-line bg-navy/60 px-4 py-3 text-sm font-semibold text-fg transition hover:border-accent/50"
                    >
                      Mint new artwork
                      <Icon name="plus" size={16} />
                    </Link>
                    <Link
                      href="/explore"
                      className="btn-3d flex items-center justify-between gap-3 rounded-2xl border border-line bg-navy/60 px-4 py-3 text-sm font-semibold text-fg transition hover:border-accent/50"
                    >
                      Explore marketplace
                      <Icon name="compass" size={16} />
                    </Link>
                    <button
                      onClick={() => setTab("Wallet")}
                      className="btn-3d flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-navy/60 px-4 py-3 text-left text-sm font-semibold text-fg transition hover:border-accent/50"
                    >
                      Manage wallet
                      <Icon name="wallet" size={16} />
                    </button>
                    <button
                      onClick={() => setTab("Blue Tick")}
                      className="btn-3d flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-navy/60 px-4 py-3 text-left text-sm font-semibold text-fg transition hover:border-accent/50"
                    >
                      Blue tick verification
                      <Icon name="spark" size={16} />
                    </button>
                    <button
                      onClick={() => setTab("Settings")}
                      className="btn-3d flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-navy/60 px-4 py-3 text-left text-sm font-semibold text-fg transition hover:border-accent/50"
                    >
                      Profile settings
                      <Icon name="sliders" size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "Wallet" && <WalletPanel onChanged={onWalletChange} />}
          {tab === "My NFTs" && <MyNfts nfts={nfts} onChanged={load} />}
          {tab === "Saved" &&
            (saved.length === 0 ? (
              <div className="panel-3d rounded-3xl p-12 text-center text-muted">
                Nothing saved yet. Tap the heart on any NFT to keep it here.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {saved.map((nft) => (
                  <NftCard key={nft.id} nft={nft} />
                ))}
              </div>
            ))}
          {tab === "Auctions" && <AuctionsList />}
          {tab === "Transactions" && <TxHistory txs={txs} notifs={notifs} onChanged={load} />}
          {tab === "Blue Tick" && <BlueTickPanel />}
          {tab === "Settings" && <ProfileSettings onSaved={refreshProfile} />}
        </section>
      </div>
    </div>
  );
}

