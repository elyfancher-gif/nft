"use client";

import { useMemo, useState } from "react";
import NftCard from "./NftCard";
import { CATEGORIES, RARITIES } from "@/lib/config";
import type { Collection, Nft } from "@/lib/types";

type Props = {
  nfts: Nft[];
  collections: Collection[];
  owners: { id: string; username: string; blue_tick?: boolean }[];
  viewCounts: Record<string, number>;
  ethUsd: number | null;
  initialQuery?: string;
};

export default function ExploreGrid({ nfts, collections, owners, viewCounts, ethUsd, initialQuery = "" }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<string>("all");
  const [rarity, setRarity] = useState<string>("all");
  const [creator, setCreator] = useState<string>("all");
  const [sort, setSort] = useState<string>("newest");
  const [onlyListed, setOnlyListed] = useState(true);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const collectionMap = useMemo(
    () => new Map(collections.map((c) => [c.id, c.name])),
    [collections]
  );
  const ownerMap = useMemo(
    () => new Map(owners.map((o) => [o.id, o])),
    [owners]
  );

  const filtered = useMemo(() => {
    let list = [...nfts];
    if (onlyListed) list = list.filter((n) => n.status === "listed");
    if (category !== "all") list = list.filter((n) => n.category === category);
    if (rarity !== "all") list = list.filter((n) => n.rarity === rarity);
    if (creator !== "all") list = list.filter((n) => n.creator_id === creator);
    if (minPrice !== "") list = list.filter((n) => Number(n.price_eth) >= Number(minPrice));
    if (maxPrice !== "") list = list.filter((n) => Number(n.price_eth) <= Number(maxPrice));
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.description ?? "").toLowerCase().includes(q) ||
          (ownerMap.get(n.owner_id)?.username ?? "").toLowerCase().includes(q) ||
          (ownerMap.get(n.creator_id)?.username ?? "").toLowerCase().includes(q)
      );
    }
    if (sort === "price-asc") list.sort((a, b) => Number(a.price_eth) - Number(b.price_eth));
    else if (sort === "price-desc") list.sort((a, b) => Number(b.price_eth) - Number(a.price_eth));
    else if (sort === "most-viewed")
      list.sort((a, b) => (viewCounts[b.id] ?? 0) - (viewCounts[a.id] ?? 0));
    else list.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return list;
  }, [nfts, onlyListed, category, rarity, query, sort, ownerMap, viewCounts, minPrice, maxPrice, creator]);

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm transition ${
      active
        ? "border-accent bg-accent text-white"
        : "border-line bg-card text-muted hover:border-accent/50 hover:text-fg"
    }`;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 panel-3d rounded-2xl p-4 sm:flex-row sm:items-center">
        <input suppressHydrationWarning
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title, description or creator..."
          className="flex-1 rounded-xl border border-line bg-navy px-4 py-2.5 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent"
        />
        <select suppressHydrationWarning
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
        >
          <option value="newest">Newest</option>
          <option value="most-viewed">Most viewed</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
        <select suppressHydrationWarning
          value={rarity}
          onChange={(e) => setRarity(e.target.value)}
          className="rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
        >
          <option value="all">All rarities</option>
          {RARITIES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select suppressHydrationWarning
          value={creator}
          onChange={(e) => setCreator(e.target.value)}
          className="rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg outline-none focus:border-accent"
        >
          <option value="all">All creators</option>
          {owners.map((o) => (
            <option key={o.id} value={o.id}>
              @{o.username}
            </option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-muted">
          <input suppressHydrationWarning
            type="checkbox"
            checked={onlyListed}
            onChange={(e) => setOnlyListed(e.target.checked)}
            className="h-4 w-4 accent-[#0B8DD6]"
          />
          For sale only
        </label>
        <div className="flex items-center gap-1.5">
          <input suppressHydrationWarning
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ETH"
            className="w-24 rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent"
          />
          <span className="text-muted">-</span>
          <input suppressHydrationWarning
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ETH"
            className="w-24 rounded-xl border border-line bg-navy px-3 py-2.5 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent"
          />
        </div>
      </div>

      <div className="mb-8 flex flex-wrap gap-2">
        <button onClick={() => setCategory("all")} className={chip(category === "all")}>
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`${chip(category === c)} capitalize`}
          >
            {c}
          </button>
        ))}
        {(query !== "" ||
          category !== "all" ||
          rarity !== "all" ||
          creator !== "all" ||
          !onlyListed ||
          minPrice !== "" ||
          maxPrice !== "") && (
          <button
            onClick={() => {
              setQuery("");
              setCategory("all");
              setRarity("all");
              setCreator("all");
              setOnlyListed(true);
              setMinPrice("");
              setMaxPrice("");
            }}
            className="rounded-full border border-rose-500/40 px-3.5 py-1.5 text-sm text-rose-300 transition hover:bg-rose-500/10"
          >
            Clear filters
          </button>
        )}
      </div>

      <p className="mb-4 text-sm text-muted">{filtered.length} items</p>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/40 p-16 text-center text-muted">
          Nothing matches your filters.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((nft) => (
            <NftCard
              key={nft.id}
              nft={nft}
              collectionName={
                nft.collection_id ? collectionMap.get(nft.collection_id) : null
              }
              ownerName={ownerMap.get(nft.owner_id)?.username ?? null}
              ownerVerified={ownerMap.get(nft.owner_id)?.blue_tick}
              views={viewCounts[nft.id] ?? 0}
              ethUsd={ethUsd}
            />
          ))}
        </div>
      )}
    </div>
  );
}

