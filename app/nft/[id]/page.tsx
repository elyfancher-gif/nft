import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { getEthUsd } from "@/lib/eth-price";
import BuyButton from "@/components/BuyButton";
import OfferPanel from "@/components/OfferPanel";
import ViewTracker from "@/components/ViewTracker";
import FavoriteButton from "@/components/FavoriteButton";
import AuctionPanel from "@/components/AuctionPanel";
import NftCard, { rarityStyles } from "@/components/NftCard";
import BlueTickBadge from "@/components/BlueTickBadge";
import { eth, ethToUsd, timeAgo } from "@/lib/format";
import type { Nft, Offer, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { data } = await supabaseServer()
    .from("nfts")
    .select("title, description")
    .eq("id", id)
    .single();
  return data
    ? { title: `${data.title} | Nova NFT`, description: data.description ?? undefined }
    : { title: "NFT | Nova NFT" };
}

export default async function NftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = supabaseServer();
  const { data: nft } = await supabase.from("nfts").select("*").eq("id", id).single();
  if (!nft) notFound();

  const [{ data: owner }, { data: creator }, { data: collection }, { data: offers }, { count: viewCount }, { count: favCount }, ethUsd] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", nft.owner_id).single(),
      supabase.from("profiles").select("*").eq("id", nft.creator_id).single(),
      nft.collection_id
        ? supabase.from("collections").select("*").eq("id", nft.collection_id).single()
        : Promise.resolve({ data: null }),
      supabase
        .from("offers")
        .select("*")
        .eq("nft_id", id)
        .order("amount_eth", { ascending: false }),
      supabase
        .from("nft_views")
        .select("*", { count: "exact", head: true })
        .eq("nft_id", id),
      supabase
        .from("favorites")
        .select("*", { count: "exact", head: true })
        .eq("nft_id", id),
      getEthUsd(),
    ]);

  const offerList = (offers ?? []) as Offer[];
  const buyerIds = [...new Set(offerList.map((o) => o.buyer_id))];
  const { data: buyers } =
    buyerIds.length > 0
      ? await supabase.from("profiles").select("id, username, blue_tick").in("id", buyerIds)
      : { data: [] };
  const buyerNames: Record<string, string> = Object.fromEntries(
    (buyers ?? []).map((b: { id: string; username: string }) => [b.id, b.username])
  );
  const buyerVerified: Record<string, boolean> = Object.fromEntries(
    (buyers ?? []).map((b: { id: string; blue_tick?: boolean }) => [b.id, Boolean(b.blue_tick)])
  );

  const relatedQuery = supabase.from("nfts").select("*").neq("id", nft.id).limit(4);
  const { data: related } = await (nft.collection_id
    ? relatedQuery.eq("collection_id", nft.collection_id)
    : relatedQuery.eq("category", nft.category));

  const ownerProfile = owner as Profile | null;
  const creatorProfile = creator as Profile | null;
  const prevPrice = nft.prev_price_eth == null ? null : Number(nft.prev_price_eth);
  const priceDir =
    prevPrice == null || Number(nft.price_eth) === prevPrice
      ? null
      : Number(nft.price_eth) > prevPrice
        ? "up"
        : "down";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <ViewTracker nftId={nft.id} />
      <Link href="/explore" className="mb-6 inline-block text-sm text-muted hover:text-accent">
        ← Back to explore
      </Link>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-line bg-card">
          {nft.image_url ? (
            <img src={nft.image_url} alt={nft.title} className="aspect-square w-full object-cover" />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center bg-gradient-to-br from-amber-400 via-amber-300 to-sky-400">
              <span className="text-[10rem] font-black uppercase text-fg/60">
                {nft.title.slice(0, 1)}
              </span>
            </div>
          )}
        </div>

        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${rarityStyles[nft.rarity] ?? rarityStyles.Common}`}>
              {nft.rarity}
            </span>
            <span className="rounded-full border border-line bg-card px-3 py-1 text-xs capitalize text-muted">
              {nft.category}
            </span>
            {nft.status === "sold" && (
              <span className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-300">
                Sold
              </span>
            )}
            {nft.status === "auction" && (
              <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
                Auction
              </span>
            )}
          </div>
          <h1 className="text-4xl font-extrabold">{nft.title}</h1>
          {collection && (
            <p className="mt-1 text-muted">
              Collection: <span className="text-fg">{collection.name}</span>
            </p>
          )}
          <p className="mt-4 leading-relaxed text-muted">
            {nft.description || "No description provided."}
          </p>

          <div className="mt-6 rounded-2xl border border-line bg-card p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs text-muted">Current price</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-3xl font-extrabold text-fg">{eth(nft.price_eth)} ETH</p>
                  {priceDir && (
                    <span
                      title={`${priceDir === "up" ? "Up" : "Down"} from ${eth(prevPrice)} ETH`}
                      aria-label={priceDir === "up" ? "Price increased" : "Price decreased"}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${
                        priceDir === "up"
                          ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-400/30"
                          : "bg-rose-500/15 text-rose-400 ring-1 ring-rose-400/30"
                      }`}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        {priceDir === "up" ? (
                          <path d="M12 19V5M5 12l7-7 7 7" />
                        ) : (
                          <path d="M12 5v14M19 12l-7 7-7-7" />
                        )}
                      </svg>
                      {priceDir === "up" ? "Up" : "Down"} from {eth(prevPrice)} ETH
                    </span>
                  )}
                </div>
                {ethUsd != null && (
                  <p className="text-sm text-muted">{ethToUsd(nft.price_eth, ethUsd)}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <FavoriteButton nftId={nft.id} initialCount={(favCount ?? 0) + (nft.extra_likes ?? 0)} />
                <BuyButton
                  nftId={nft.id}
                  ownerId={nft.owner_id}
                  price={Number(nft.price_eth)}
                  listed={nft.status === "listed"}
                />
              </div>
            </div>
          </div>

          <AuctionPanel nftId={nft.id} ownerId={nft.owner_id} />

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-card p-4">
              <p className="text-xs text-muted">Owner</p>
              <Link
                href={`/profile/${ownerProfile?.username ?? ""}`}
                className="mt-1 flex items-center gap-2 font-semibold text-fg hover:text-accent"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent to-sky-400 text-sm font-bold uppercase">
                  {ownerProfile?.username?.slice(0, 1) ?? "?"}
                </span>
                <span className="flex items-center gap-1">
                  @{ownerProfile?.username ?? "unknown"}
                  {ownerProfile?.blue_tick && <BlueTickBadge size={14} />}
                </span>
              </Link>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4">
              <p className="text-xs text-muted">Creator</p>
              <Link
                href={`/profile/${creatorProfile?.username ?? ""}`}
                className="mt-1 flex items-center gap-2 font-semibold text-fg hover:text-accent"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-300 to-blue-500 text-sm font-bold uppercase">
                  {creatorProfile?.username?.slice(0, 1) ?? "?"}
                </span>
                <span className="flex items-center gap-1">
                  @{creatorProfile?.username ?? "unknown"}
                  {creatorProfile?.blue_tick && <BlueTickBadge size={14} />}
                </span>
              </Link>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Minted {timeAgo(nft.created_at)} · {viewCount ?? 0} views · 20% creator royalty on resale
          </p>

          <OfferPanel
            nftId={nft.id}
            ownerId={nft.owner_id}
            offers={offerList}
            buyerNames={buyerNames}
            buyerVerified={buyerVerified}
            listed={nft.status === "listed"}
          />
        </div>
      </div>

      {related && related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-4 text-xl font-bold">More like this</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {(related as Nft[]).map((r) => (
              <NftCard key={r.id} nft={r} ethUsd={ethUsd} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
