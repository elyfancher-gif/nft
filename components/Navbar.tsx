"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";
import { BRAND } from "@/lib/config";

const NAV_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/create", label: "Create" },
  { href: "/community", label: "Community" },
  { href: "/about", label: "About" },
] as const;

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export default function Navbar() {
  const { profile, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    setMenuOpen(false);
    router.push(`/explore${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
  }

  const linkClass = (href: string) =>
    `relative rounded-xl px-3 py-2 text-sm transition duration-300 hover:-translate-y-0.5 hover:bg-fg/5 hover:text-fg ${
      pathname === href
        ? "bg-fg/5 font-semibold text-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_16px_-12px_rgba(23,42,65,0.6)]"
        : "text-muted"
    }`;

  const searchInput =
    "w-full rounded-full border border-line bg-navy/70 py-2 pl-9 pr-4 text-sm text-fg placeholder:text-muted shadow-inner outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/30";

  return (
    <header className="nav-3d sticky top-0 z-50 border-b border-line/70">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3">
        <Link href="/" onClick={() => setMenuOpen(false)} className="group flex shrink-0 items-baseline gap-1.5">
          <span className="bg-gradient-to-r from-fg via-accent to-muted bg-clip-text text-xl font-extrabold tracking-tight text-transparent">
            {BRAND}
          </span>
          <span className="icon-3d rounded-md bg-gradient-to-br from-amber-300 via-accent to-amber-700 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white transition duration-300 group-hover:-translate-y-0.5">
            NFT
          </span>
        </Link>

        <form onSubmit={submitSearch} className="relative hidden min-w-0 max-w-xs flex-1 lg:block" suppressHydrationWarning>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search art or creator..."
            className={searchInput}
            suppressHydrationWarning
          />
        </form>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={linkClass(l.href)}>
                {l.label}
              </Link>
            ))}
          </div>

          <ThemeToggle />

          {!loading &&
            (profile ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <NotificationBell />
                <UserMenu />
              </div>
            ) : (
              <Link
                href="/auth"
                className="hidden rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:bg-accent-hover sm:inline-block"
              >
                Sign In
              </Link>
            ))}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="rounded-lg border border-line bg-card p-2 text-muted transition hover:border-accent/50 hover:text-fg lg:hidden"
          >
            {menuOpen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 6h16" />
                <path d="M4 12h16" />
                <path d="M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div id="mobile-menu" className="border-t border-line/70 bg-card/95 shadow-[0_24px_40px_-24px_rgba(23,42,65,0.55)] backdrop-blur-xl lg:hidden">
          <div className="mx-auto max-w-6xl space-y-3 px-4 py-4">
            <form onSubmit={submitSearch} className="relative" suppressHydrationWarning>
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search art or creator..."
                className={searchInput}
                suppressHydrationWarning
              />
            </form>

            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((l) => {
                const active = pathname === l.href;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                      active
                        ? "border-accent/50 bg-accent/10 text-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                        : "border-line bg-navy/50 text-muted hover:border-accent/40 hover:text-fg"
                    }`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </div>

            {!loading &&
              (profile ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="btn-3d rounded-xl border border-line bg-navy/60 px-4 py-3 text-center text-sm font-semibold text-fg"
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/wallet"
                    onClick={() => setMenuOpen(false)}
                    className="btn-3d rounded-xl border border-line bg-navy/60 px-4 py-3 text-center text-sm font-semibold text-fg"
                  >
                    Wallet
                  </Link>
                </div>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setMenuOpen(false)}
                  className="btn-3d block rounded-xl bg-accent px-4 py-3 text-center text-sm font-semibold text-white hover:bg-accent-hover"
                >
                  Sign In or Create Account
                </Link>
              ))}
          </div>
        </div>
      )}
    </header>
  );
}
