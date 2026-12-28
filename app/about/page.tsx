import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = {
  title: `About | ${BRAND} NFT Marketplace`,
  description: `Learn about ${BRAND}, the premium marketplace for digital art and collectibles.`,
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <div className="text-center">
        <p className="mx-auto mb-5 w-fit rounded-full border border-line bg-card px-4 py-1.5 text-xs font-medium text-muted">
          Our story
        </p>
        <h1 className="title-3d text-4xl font-extrabold sm:text-5xl">
          About{" "}
          <span className="animate-gradient bg-gradient-to-r from-accent via-amber-400 to-sky-400 bg-clip-text text-transparent">
            {BRAND}
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-muted">
          Empowering the future of digital ownership, where artists and collectors meet through
          trust, transparency and effortless technology.
        </p>
      </div>

      <div className="reveal panel-3d mt-14 space-y-5 rounded-3xl p-8">
        <h2 className="text-2xl font-bold">Who we are</h2>
        <p className="leading-relaxed text-muted">
          {BRAND} is a premium NFT marketplace built to bridge the simplicity of everyday apps
          with the ownership of Web3. We handle the technical complexity of wallets, custody,
          and settlements so creators can focus on what matters: their art.
        </p>
        <p className="leading-relaxed text-muted">
          Every profile, artwork and transaction on our platform is handled with care:
          transparent pricing, creator royalties on every resale, and a support team that
          answers like humans, because they are.
        </p>
      </div>

      <div className="reveal mt-6 grid gap-4 sm:grid-cols-2">
        {[
          {
            title: "Creator first",
            body: "Artists earn a 20% royalty every time their work is resold. Your art. Your income. Forever.",
          },
          {
            title: "Custodial simplicity",
            body: "No seed phrases, no gas fees for trading. Deposit, collect and withdraw with the ease of a normal app.",
          },
          {
            title: "Verified community",
            body: "A private, curated circle of creators and collectors with direct human support on WhatsApp and Telegram.",
          },
          {
            title: "Security by design",
            body: "Strict database rules, treasury-controlled payouts and admin-confirmed deposits protect every balance.",
          },
        ].map((c) => (
          <div
            key={c.title}
            className="card-shine panel-3d lift-3d rounded-2xl p-6"
          >
            <h3 className="font-bold">{c.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{c.body}</p>
          </div>
        ))}
      </div>

      <div className="reveal mt-14 rounded-3xl border border-line bg-gradient-to-r from-accent/15 via-card to-sky-400/10 p-10 text-center">
        <h2 className="text-2xl font-extrabold">A reputation built on trust</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          Every listing verified, every payout reviewed, every question answered. We would rather
          grow slowly and honestly than fast and carelessly.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/explore"
            className="rounded-xl bg-accent px-6 py-3 font-semibold text-white transition hover:bg-accent-hover"
          >
            Explore the marketplace
          </Link>
          <Link
            href="/community"
            className="rounded-xl border border-line bg-card px-6 py-3 font-semibold text-fg transition hover:border-accent/50"
          >
            Meet the community
          </Link>
        </div>
      </div>
    </div>
  );
}
