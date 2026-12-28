import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { getEthUsd } from "@/lib/eth-price";
import NftCard from "@/components/NftCard";
import BlueTickBadge from "@/components/BlueTickBadge";
import type { Collection, Nft, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const { data } = await supabaseServer()
    .from("profiles")
    .select("display_name, bio")
    .eq("username", username)
    .single();
  return data
    ? {
        title: `${data.display_name ?? username} (@${username}) | Nova NFT`,
        description: data.bio ?? `NFT collection of @${username}`,
      }
    : { title: `@${username} | Nova NFT` };
}

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const supabase = supabaseServer();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username)
    .single();
  if (!profile) notFound();
  const p = profile as Profile;

  const [{ data: nfts }, { data: collections }, { count: createdCount }, ethUsd] = await Promise.all([
    supabase
      .from("nfts")
      .select("*")
      .eq("owner_id", p.id)
      .order("created_at", { ascending: false }),
    supabase.from("collections").select("*").eq("owner_id", p.id),
    supabase.from("nfts").select("*", { count: "exact", head: true }).eq("creator_id", p.id),
    getEthUsd(),
  ]);

  const collectionMap = new Map(
    ((collections ?? []) as Collection[]).map((c) => [c.id, c.name])
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-card">
        <div className="h-32 bg-gradient-to-r from-accent/60 via-amber-400/40 to-sky-400/40" />
        <div className="px-6 pb-6">
          <div className="-mt-10 mb-4 flex items-end gap-4">
            {p.avatar_url ? (
              <img
                src={p.avatar_url}
                alt={p.username}
                className="h-20 w-20 rounded-2xl border-4 border-card object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-card bg-gradient-to-br from-accent to-sky-400 text-3xl font-black uppercase text-white">
                {p.username.slice(0, 1)}
              </div>
            )}
            <div className="pb-1">
              <h1 className="flex items-center gap-1.5 text-2xl font-extrabold">
                {p.display_name || p.username}
                {p.blue_tick && <BlueTickBadge size={20} />}
              </h1>
              <p className="flex items-center gap-1 text-sm text-muted">
                @{p.username}
                {p.blue_tick && <BlueTickBadge size={14} />}
              </p>
            </div>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            {p.bio || "No bio yet."}
          </p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm">
            <span>
              <span className="font-bold text-fg">{(nfts ?? []).length}</span>{" "}
              <span className="text-muted">owned</span>
            </span>
            <span>
              <span className="font-bold text-fg">{createdCount ?? 0}</span>{" "}
              <span className="text-muted">created</span>
            </span>
            <span>
              <span className="font-bold text-fg">{collectionMap.size}</span>{" "}
              <span className="text-muted">collections</span>
            </span>
            <span className="text-muted">
              Joined {p.created_at.slice(0, 10)}
            </span>
          </div>
        </div>
      </div>

      <h2 className="mb-4 mt-10 text-xl font-bold">Collection</h2>
      {(nfts ?? []).length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/40 p-12 text-center text-muted">
          This creator has no NFTs yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {((nfts ?? []) as Nft[]).map((nft) => (
            <NftCard
              key={nft.id}
              nft={nft}
              collectionName={
                nft.collection_id ? collectionMap.get(nft.collection_id) : null
              }
              ownerName={p.username}
              ownerVerified={p.blue_tick}
              ethUsd={ethUsd}
            />
          ))}
        </div>
      )}
    </div>
  );
}
