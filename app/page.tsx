import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { getEthUsd } from "@/lib/eth-price";
import NftCard from "@/components/NftCard";
import CountUp from "@/components/CountUp";
import { eth } from "@/lib/format";
import { CATEGORIES } from "@/lib/config";
import type { Auction, Collection, Nft } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = supabaseServer();
  const [{ data: nfts }, { data: collections }, { data: profiles }, { data: auctions }, ethUsd] =
    await Promise.all([
      supabase
        .from("nfts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(8),
      supabase.from("collections").select("*"),
      supabase.from("profiles").select("id, username, blue_tick"),
      supabase.from("auctions").select("*").eq("status", "active").order("ends_at").limit(4),
      getEthUsd(),
    ]);

  const nftList = (nfts ?? []) as Nft[];
  const collectionList = (collections ?? []) as Collection[];
  const profileMap = new Map(
    (profiles ?? []).map((p: { id: string; username: string; blue_tick?: boolean }) => [p.id, p])
  );
  const collectionMap = new Map(collectionList.map((c) => [c.id, c.name]));

  const liveAuctions = (auctions ?? []) as Auction[];
  const auctionNftMap = new Map(nftList.map((n) => [n.id, n]));

  const collectionStats = collectionList
    .map((c) => {
      const items = nftList.filter((n) => n.collection_id === c.id);
      const floor =
        items.length > 0 ? Math.min(...items.map((n) => Number(n.price_eth))) : 0;
      return { ...c, items: items.length, floor };
    })
    .sort((a, b) => b.items - a.items)
    .slice(0, 4);

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="glow-gold pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full" />
        <div className="glow-amber pointer-events-none absolute -right-40 top-40 h-[300px] w-[300px] rounded-full" />
        <div className="glow-sky pointer-events-none absolute -left-32 top-64 h-[260px] w-[260px] rounded-full" />

        <div className="animate-float-3d hero-card-3d pointer-events-none absolute left-6 top-28 hidden w-36 rounded-2xl p-3 [--rx:7deg] [--ry:18deg] [--rz:-6deg] lg:block">
          <div className="aspect-square rounded-xl bg-gradient-to-br from-amber-400 via-amber-200 to-sky-300 shadow-[inset_0_2px_8px_rgba(255,255,255,0.5)]" />
          <div className="mt-3 h-2 w-3/4 rounded bg-line/80" />
          <div className="mt-1.5 h-2 w-1/2 rounded bg-line/60" />
        </div>
        <div className="animate-float-3d hero-card-3d pointer-events-none absolute right-8 top-30 hidden w-40 rounded-2xl p-3 [--rx:6deg] [--ry:-20deg] [--rz:5deg] [animation-delay:2s] lg:block">
          <div className="aspect-square rounded-xl bg-gradient-to-br from-sky-300 via-sky-400 to-blue-500 shadow-[inset_0_2px_8px_rgba(255,255,255,0.5)]" />
          <div className="mt-3 h-2 w-2/3 rounded bg-line/80" />
          <div className="mt-1.5 h-2 w-1/3 rounded bg-line/60" />
        </div>
        <div className="animate-float-3d hero-card-3d pointer-events-none absolute bottom-14 right-24 hidden w-32 rounded-2xl p-3 [--rx:9deg] [--ry:-12deg] [--rz:-3deg] [animation-delay:4s] xl:block">
          <div className="aspect-square rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 shadow-[inset_0_2px_8px_rgba(255,255,255,0.5)]" />
          <div className="mt-3 h-2 w-3/5 rounded bg-line/80" />
          <div className="mt-1.5 h-2 w-2/5 rounded bg-line/60" />
        </div>
        <div className="animate-float-3d pointer-events-none absolute left-[22%] top-24 hidden h-12 w-12 rounded-full bg-gradient-to-br from-amber-200 via-accent to-amber-800 shadow-[inset_0_2px_6px_rgba(255,255,255,0.85),0_18px_30px_-12px_rgba(120,92,28,0.85)] [--rx:20deg] [--ry:24deg] [animation-delay:6s] xl:block" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[520px] w-[520px] rounded-full border border-accent/25 shadow-[inset_0_0_60px_rgba(198,162,75,0.12)] [mask-image:radial-gradient(closest-side,transparent_58%,black_84%,transparent)] [transform:translate(-50%,-50%)_rotateX(72deg)] lg:block" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[340px] w-[340px] rounded-full border border-sky-400/25 [mask-image:radial-gradient(closest-side,transparent_58%,black_84%,transparent)] [transform:translate(-50%,-50%)_rotateX(70deg)] lg:block" />

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-24 text-center">
          <p className="mx-auto mb-6 flex w-fit items-center gap-2 rounded-full border border-line bg-card/80 px-4 py-1.5 text-xs font-medium text-muted shadow-[0_10px_24px_-14px_rgba(23,42,65,0.45)] backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,162,75,0.9)]" />
            The new creative economy. Mint, trade, collect
          </p>
          <h1 className="title-3d mx-auto max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
            Discover, collect & sell{" "}
            <span className="animate-gradient bg-gradient-to-r from-accent via-amber-400 to-sky-400 bg-clip-text text-transparent">
              extraordinary NFTs
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-muted">
            The most outstanding NFT marketplace for digital artists and
            collectors. Create your NFTs, set your price and sell them in
            minutes.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/explore"
              className="btn-3d rounded-xl bg-accent px-7 py-3.5 font-semibold text-white shadow-[0_16px_34px_-14px_rgba(198,162,75,0.85)] hover:bg-accent-hover"
            >
              Explore NFTs
            </Link>
            <Link
              href="/create"
              className="btn-3d rounded-xl border border-line bg-card/80 px-7 py-3.5 font-semibold text-fg backdrop-blur transition hover:border-accent/50"
            >
              Create NFT
            </Link>
          </div>
          <div className="mx-auto mt-14 grid max-w-2xl grid-cols-3 gap-4">
            {[
              { label: "NFTs", value: nftList.length },
              { label: "Collections", value: collectionList.length },
              { label: "Creators", value: profileMap.size },
            ].map((s) => (
              <div key={s.label} className="panel-3d lift-3d rounded-2xl p-4">
                <p className="text-2xl font-extrabold tabular-nums text-fg sm:text-3xl">
                  <CountUp value={s.value} />
                </p>
                <p className="text-xs font-medium text-muted">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="relative overflow-hidden border-y border-line bg-card/50 py-3">
        <div className="animate-marquee flex w-max items-center gap-8 whitespace-nowrap">
          {[...CATEGORIES, ...CATEGORIES].map((c, i) => (
            <span
              key={i}
              className="flex items-center gap-8 text-xs font-semibold uppercase tracking-[0.2em] text-muted"
            >
              {c}
              <span className="h-1 w-1 rounded-full bg-accent/70" />
            </span>
          ))}
        </div>
      </div>

      <section className="reveal mx-auto max-w-6xl px-4">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="title-3d text-2xl font-bold sm:text-3xl">Featured NFTs</h2>
            <p className="text-sm text-muted">
              The most trending drops on the marketplace.
            </p>
          </div>
          <Link href="/explore" className="text-sm font-medium text-accent hover:underline">
            View all
          </Link>
        </div>
        {nftList.length === 0 ? (
          <div className="panel-3d rounded-3xl border-dashed p-12 text-center text-muted">
            No NFTs yet. Be the first to{" "}
            <Link href="/create" className="text-accent hover:underline">
              mint one
            </Link>
            .
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {nftList.map((nft) => {
              const owner = profileMap.get(nft.owner_id);
              return (
                <NftCard
                  key={nft.id}
                  nft={nft}
                  collectionName={
                    nft.collection_id ? collectionMap.get(nft.collection_id) : null
                  }
                  ownerName={owner?.username ?? null}
                  ownerVerified={owner?.blue_tick}
                  ethUsd={ethUsd}
                />
              );
            })}
          </div>
        )}
      </section>

      {liveAuctions.length > 0 && (
        <section className="reveal mx-auto mt-16 max-w-6xl px-4">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="title-3d text-2xl font-bold sm:text-3xl">Live auctions</h2>
              <p className="text-sm text-muted">Bid before the timer runs out.</p>
            </div>
            <Link href="/dashboard" className="text-sm font-medium text-accent hover:underline">
              See all
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {liveAuctions.map((a) => (
              <Link
                key={a.id}
                href={`/nft/${a.nft_id}`}
                className="panel-3d lift-3d rounded-2xl p-4 transition hover:border-amber-400/60"
              >
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                  Live auction
                </p>
                <p className="mt-2 truncate font-semibold text-fg">
                  {auctionNftMap.get(a.nft_id)?.title ?? "NFT"}
                </p>
                <p className="mt-1 text-sm font-bold text-fg">
                  {eth(a.highest_bid_eth ?? a.start_price_eth)} ETH
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  Ends {new Date(a.ends_at).toISOString().slice(0, 16).replace("T", " ")} UTC
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {collectionStats.length > 0 && (
        <section className="reveal mx-auto mt-16 max-w-6xl px-4">
          <h2 className="title-3d mb-6 text-2xl font-bold sm:text-3xl">Top collections</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {collectionStats.map((c) => (
              <div
                key={c.id}
                className="card-shine panel-3d lift-3d rounded-2xl p-5"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-sky-400 text-lg font-black text-white">
                  {c.name.slice(0, 1)}
                </div>
                <p className="font-semibold text-fg">{c.name}</p>
                <p className="text-xs text-muted">{c.items} items</p>
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
                  <span className="text-muted">Floor</span>
                  <span className="font-semibold text-fg">{eth(c.floor)} ETH</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="reveal mx-auto mt-20 max-w-6xl px-4">
        <div className="panel-3d panel-3d-glow grid gap-4 rounded-[2rem] p-6 sm:grid-cols-3 sm:p-8">
          {[
            {
              title: "Mint in minutes",
              body: "Upload your artwork, set a price, and publish it to the marketplace instantly.",
            },
            {
              title: "Custodial wallet",
              body: "No crypto setup required. Deposit, withdraw, and send ETH from your dashboard.",
            },
            {
              title: "Creator royalties",
              body: "Earn 20% every time your NFT is resold on the secondary market.",
            },
          ].map((f, i) => (
            <div
              key={f.title}
              className="lift-3d rounded-2xl border border-line/70 bg-navy/50 p-5"
            >
              <span className="icon-3d mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-accent to-amber-700 text-sm font-black text-white">
                0{i + 1}
              </span>
              <h3 className="mb-2 font-semibold text-fg">{f.title}</h3>
              <p className="text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="reveal mx-auto mt-20 max-w-6xl px-4">
        <div className="panel-3d panel-3d-glow relative overflow-hidden rounded-[2rem] p-10 text-center sm:p-14">
          <div className="glow-gold pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full" />
          <div className="glow-sky pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full" />
          <div className="relative">
            <h2 className="title-3d text-3xl font-extrabold sm:text-4xl">
              Ready to join the creative economy?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-muted">
              Mint your first NFT in minutes, or discover artwork from creators around the world.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/create"
                className="btn-3d rounded-xl bg-accent px-7 py-3.5 font-semibold text-white shadow-[0_16px_34px_-14px_rgba(198,162,75,0.85)] hover:bg-accent-hover"
              >
                Start creating
              </Link>
              <Link
                href="/explore"
                className="btn-3d rounded-xl border border-line bg-card/80 px-7 py-3.5 font-semibold text-fg backdrop-blur transition hover:border-accent/50"
              >
                Explore marketplace
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
