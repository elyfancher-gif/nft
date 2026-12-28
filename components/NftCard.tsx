import Link from "next/link";
import BlueTickBadge from "./BlueTickBadge";
import type { Nft } from "@/lib/types";
import { eth, ethToUsd } from "@/lib/format";

const categoryGradients: Record<string, string> = {
  art: "from-amber-400 via-amber-200 to-sky-400",
  music: "from-sky-400 via-sky-300 to-blue-500",
  photography: "from-amber-300 via-yellow-400 to-amber-500",
  collectibles: "from-sky-300 via-sky-400 to-blue-500",
  sport: "from-amber-500 via-orange-400 to-sky-400",
  memes: "from-yellow-300 via-amber-200 to-sky-300",
  premium: "from-amber-400 via-amber-300 to-sky-500",
};

export const rarityStyles: Record<string, string> = {
  Common: "bg-slate-500/20 text-muted border-slate-400/30",
  Uncommon: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  Rare: "bg-blue-500/20 text-blue-300 border-blue-400/30",
  Epic: "bg-purple-500/20 text-purple-300 border-purple-400/30",
  Legendary: "bg-amber-500/20 text-amber-300 border-amber-400/30",
  Mythic: "bg-rose-500/20 text-rose-300 border-rose-400/30",
};

export default function NftCard({
  nft,
  collectionName,
  ownerName,
  ownerVerified,
  views,
  ethUsd,
}: {
  nft: Nft;
  collectionName?: string | null;
  ownerName?: string | null;
  ownerVerified?: boolean;
  views?: number;
  ethUsd?: number | null;
}) {
  const gradient = categoryGradients[nft.category] ?? categoryGradients.art;
  const prevPrice = nft.prev_price_eth == null ? null : Number(nft.prev_price_eth);
  const priceDir =
    prevPrice == null || Number(nft.price_eth) === prevPrice
      ? null
      : Number(nft.price_eth) > prevPrice
        ? "up"
        : "down";
  return (
    <Link href={`/nft/${nft.id}`} className="nft-card-3d group">
      <div className="nft-card-inner card-shine">
        <div className="relative aspect-square overflow-hidden">
          {nft.image_url ? (
            <img
              src={nft.image_url}
              alt={nft.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.07]"
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}`}
            >
              <span className="text-6xl font-black uppercase text-fg/70 drop-shadow-sm">
                {nft.title.slice(0, 1)}
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/10" />
          <span
            className={`icon-3d absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${
              rarityStyles[nft.rarity] ?? rarityStyles.Common
            }`}
          >
            {nft.rarity}
          </span>
          {nft.status === "sold" && (
            <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
              Sold
            </span>
          )}
          {nft.status === "auction" && (
            <span className="icon-3d absolute right-3 top-3 rounded-full bg-amber-500/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
              Auction
            </span>
          )}
          {views != null && views > 0 && (
            <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              {views}
            </span>
          )}
          <span className="pointer-events-none absolute bottom-3 left-3 flex h-8 w-8 translate-y-2 items-center justify-center rounded-full border border-white/30 bg-black/40 text-white opacity-0 backdrop-blur transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 17 17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </span>
        </div>
        <div className="relative space-y-1.5 p-4">
          <p className="flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate">{collectionName ?? "Independent"}</span>
            {ownerName && (
              <span className="flex shrink-0 items-center gap-1">
                @{ownerName}
                {ownerVerified && <BlueTickBadge size={12} />}
              </span>
            )}
          </p>
          <h3 className="truncate text-[15px] font-semibold text-fg">{nft.title}</h3>
          <div className="mt-2 flex items-end justify-between gap-3 border-t border-line/70 pt-2.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Price</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <p className="text-base font-extrabold text-fg">
                  {eth(nft.price_eth)} <span className="text-xs font-semibold text-muted">ETH</span>
                </p>
                {priceDir && (
                  <span
                    title={`${priceDir === "up" ? "Up" : "Down"} from ${eth(prevPrice)} ETH`}
                    aria-label={priceDir === "up" ? "Price increased" : "Price decreased"}
                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      priceDir === "up"
                        ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-400/30"
                        : "bg-rose-500/15 text-rose-400 ring-1 ring-rose-400/30"
                    }`}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      {priceDir === "up" ? (
                        <path d="M12 19V5M5 12l7-7 7 7" />
                      ) : (
                        <path d="M12 5v14M19 12l-7 7-7-7" />
                      )}
                    </svg>
                    {priceDir === "up" ? "Up" : "Down"}
                  </span>
                )}
              </div>
              {ethUsd != null && (
                <p className="text-[11px] text-muted">{ethToUsd(nft.price_eth, ethUsd)}</p>
              )}
            </div>
            <span className="icon-3d flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent/25 to-sky-400/20 text-accent ring-1 ring-accent/30 transition duration-300 group-hover:scale-110">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 17 17 7" />
                <path d="M7 7h10v10" />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
