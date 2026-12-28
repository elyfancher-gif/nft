"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import BlueTickBadge from "./BlueTickBadge";
import { eth } from "@/lib/format";

export default function UserMenu() {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  if (!profile) return null;

  const links = [
    { href: "/dashboard", label: "Dashboard" },
    { href: `/profile/${profile.username}`, label: "My profile" },
    { href: "/wallet", label: "Wallet" },
  ];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Account menu"
        className="flex items-center rounded-full border border-line bg-card p-1 transition hover:border-accent/50"
      >
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.username}
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent to-sky-400 text-sm font-bold uppercase text-white">
            {profile.username.slice(0, 1)}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden panel-3d rounded-2xl shadow-2xl shadow-black/40">
            <div className="border-b border-line px-4 py-3">
              <p className="flex items-center gap-1 truncate text-sm font-bold text-fg">
                @{profile.username}
                {profile.blue_tick && <BlueTickBadge size={14} />}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Balance:{" "}
                <span className="font-semibold text-accent">{eth(profile.balance_eth)} ETH</span>
              </p>
            </div>
            <div className="p-1.5">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-fg/5 hover:text-fg"
                >
                  {l.label}
                </Link>
              ))}
              <button
                onClick={() => {
                  setOpen(false);
                  signOut();
                }}
                className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm text-rose-400 transition hover:bg-rose-500/10"
              >
                Sign out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
