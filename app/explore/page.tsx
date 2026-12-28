import { supabaseServer } from "@/lib/supabase/server";
import { getEthUsd } from "@/lib/eth-price";
import ExploreGrid from "@/components/ExploreGrid";
import type { Collection, Nft } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = supabaseServer();
  const [{ data: nfts }, { data: collections }, { data: profiles }, { data: views }, ethUsd] =
    await Promise.all([
      supabase.from("nfts").select("*").order("created_at", { ascending: false }),
      supabase.from("collections").select("*"),
      supabase.from("profiles").select("id, username, blue_tick"),
      supabase.from("nft_views").select("nft_id"),
      getEthUsd(),
    ]);

  const viewCounts: Record<string, number> = {};
  for (const v of views ?? []) {
    viewCounts[v.nft_id] = (viewCounts[v.nft_id] ?? 0) + 1;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="mb-8">
        <h1 className="title-3d text-3xl font-extrabold sm:text-4xl">Explore NFTs</h1>
        <p className="mt-1 text-muted">
          Search, filter and discover artwork from creators on the marketplace.
        </p>
      </div>
      <ExploreGrid
        key={q ?? ""}
        initialQuery={q ?? ""}
        nfts={(nfts ?? []) as Nft[]}
        collections={(collections ?? []) as Collection[]}
        owners={profiles ?? []}
        viewCounts={viewCounts}
        ethUsd={ethUsd}
      />
    </div>
  );
}
