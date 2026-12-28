export const BRAND = "Nova";
export const ROYALTY_RATE = 0.2;
export const MINT_FEE_ETH = 0.15;
export const CATEGORIES = [
  "art",
  "music",
  "photography",
  "collectibles",
  "sport",
  "memes",
  "premium",
] as const;
export const RARITIES = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic",
] as const;
export const RARITY_MINT_FEES: Record<string, number> = {
  Common: 0.15,
  Uncommon: 0.17,
  Rare: 0.19,
  Epic: 0.21,
  Legendary: 0.23,
  Mythic: 0.25,
};
export const WITHDRAW_NETWORKS = [
  "Ethereum Mainnet (ERC-20)",
  "Arbitrum One",
  "Polygon POS",
  "Optimism",
  "Base",
] as const;

export const SUPPORT_WHATSAPP = "https://wa.me/10000000000";
export const SUPPORT_TELEGRAM = "https://t.me/yourhandle";
export const SUPPORT_EMAIL = "info@example.com";

export const TREASURY_ADDRESS = "";
