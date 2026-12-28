"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import BlueTickBadge from "@/components/BlueTickBadge";
import { BRAND, SUPPORT_EMAIL, SUPPORT_TELEGRAM, SUPPORT_WHATSAPP } from "@/lib/config";

export default function Footer() {
  const { profile, loading } = useAuth();
  return (
    <footer className="relative mt-16 border-t border-line bg-card/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_-30px_70px_-50px_rgba(23,42,65,0.55)] backdrop-blur-xl">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-extrabold">
            {BRAND}
            <span className="icon-3d ml-1.5 rounded-md bg-gradient-to-br from-amber-300 via-accent to-amber-700 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wider text-white">
              NFT
            </span>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The premium NFT marketplace for digital artists and collectors.
            Mint, trade and collect with ease.
          </p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-fg">Marketplace</p>
          <ul className="space-y-2 text-sm text-muted">
            <li>
              <Link className="transition hover:text-accent" href="/explore">
                Explore Artwork
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-accent" href="/create">
                Mint NFT
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-accent" href="/community">
                Community
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-accent" href="/about">
                About us
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-fg">Account</p>
          <ul className="space-y-2 text-sm text-muted">
            {profile ? (
              <li>
                <Link
                  className="flex items-center gap-1 transition hover:text-accent"
                  href={`/profile/${profile.username}`}
                >
                  @{profile.username}
                  {profile.blue_tick && <BlueTickBadge size={13} />}
                </Link>
              </li>
            ) : !loading ? (
              <li>
                <Link className="transition hover:text-accent" href="/auth">
                  Sign In / Sign Up
                </Link>
              </li>
            ) : null}
            <li>
              <Link className="transition hover:text-accent" href="/dashboard">
                Dashboard & Wallet
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-accent" href="/wallet">
                Connect Wallet
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-fg">Support</p>
          <ul className="space-y-2 text-sm text-muted">
            <li>
              <a
                className="transition hover:text-accent"
                href={SUPPORT_WHATSAPP}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp Support
              </a>
            </li>
            <li>
              <a
                className="transition hover:text-accent"
                href={SUPPORT_TELEGRAM}
                target="_blank"
                rel="noreferrer"
              >
                Telegram Support
              </a>
            </li>
            <li>Email: {SUPPORT_EMAIL}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {BRAND}. All rights reserved. Test build.
        ETH balances are simulated.
      </div>
    </footer>
  );
}
