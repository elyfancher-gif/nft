import type { Metadata } from "next";
import { BRAND, SUPPORT_TELEGRAM, SUPPORT_WHATSAPP } from "@/lib/config";

export const metadata: Metadata = {
  title: `Community | ${BRAND} NFT Marketplace`,
  description: "Join the private artist guild and collector community for direct support on WhatsApp and Telegram.",
};

export default function CommunityPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <div className="text-center">
        <p className="mx-auto mb-5 w-fit rounded-full border border-line bg-card px-4 py-1.5 text-xs font-medium text-muted">
          Collector & creator network
        </p>
        <h1 className="title-3d text-4xl font-extrabold sm:text-5xl">
          Join the{" "}
          <span className="animate-gradient bg-gradient-to-r from-accent via-amber-400 to-sky-400 bg-clip-text text-transparent">
            {BRAND} community
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-muted">
          Connect with artists, Web3 enthusiasts and collectors from around the world through
          our private channels and direct support.
        </p>
      </div>

      <div className="reveal mt-14 grid gap-4 sm:grid-cols-2">
        <div className="card-shine rounded-2xl border border-emerald-500/30 bg-card p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 21l1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z" />
              </svg>
            </span>
            <h2 className="font-bold">VIP WhatsApp channel</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Our private, invite-only channel: exclusive drop announcements, early-access
            auctions and direct support from the team. Access is approved personally to keep it
            curated.
          </p>
          <a
            href={SUPPORT_WHATSAPP}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
          >
            Request VIP access on WhatsApp
          </a>
        </div>

        <div className="card-shine panel-3d rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500/15 text-sky-400">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            </span>
            <h2 className="font-bold">Direct support</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Deposit stuck? Withdrawal pending? Talk to a real person on WhatsApp or Telegram.
            Fast, private and one-on-one.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={SUPPORT_WHATSAPP}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
            >
              WhatsApp
            </a>
            <a
              href={SUPPORT_TELEGRAM}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-600"
            >
              Telegram
            </a>
          </div>
        </div>
      </div>

      <div className="reveal panel-3d mt-6 rounded-3xl p-6">
        <h2 className="font-bold">Artist Guild</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A collaborator network of verified creators: share works in progress, get feedback,
          co-create drops and grow your collector base together. Guild members are featured on
          the marketplace and get priority support.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { step: "1", text: "Mint at least one artwork on the marketplace." },
            { step: "2", text: "Message us on WhatsApp with your profile link." },
            { step: "3", text: "Get invited to the guild channel and get verified." },
          ].map((s) => (
            <div key={s.step} className="rounded-xl border border-line bg-navy p-4">
              <p className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
                {s.step}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted">{s.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="reveal mt-14 rounded-3xl border border-line bg-gradient-to-r from-accent/15 via-card to-sky-400/10 p-10 text-center">
        <h2 className="text-2xl font-extrabold">Bring a friend, grow the circle</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          The best communities grow by invitation. Share your profile with another artist or
          collector and collect together.
        </p>
      </div>
    </div>
  );
}
