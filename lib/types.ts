export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  balance_eth: number;
  is_admin: boolean;
  wallet_address?: string | null;
  blue_tick?: boolean;
  blue_tick_since?: string | null;
  created_at: string;
};

export type BlueTickSettings = {
  id: string;
  price_eth: number;
  updated_at: string;
  updated_by: string | null;
};

export type BlueTickRequest = {
  id: string;
  user_id: string;
  phone_number: string;
  price_eth: number;
  status: "pending" | "approved" | "rejected" | string;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type Collection = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  created_at: string;
};

export type Nft = {
  id: string;
  owner_id: string;
  creator_id: string;
  collection_id: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  category: string;
  rarity: string;
  price_eth: number;
  status: string;
  extra_likes: number;
  prev_price_eth?: number | null;
  price_changed_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type Transaction = {
  id: string;
  user_id: string;
  type: string;
  amount_eth: number;
  counterparty: string | null;
  status: string;
  meta: Record<string, unknown> | null;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id: string | null;
  is_broadcast: boolean;
  title: string;
  message: string | null;
  read: boolean;
  created_at: string;
};

export type Offer = {
  id: string;
  nft_id: string;
  buyer_id: string;
  amount_eth: number;
  status: string;
  created_at: string;
};

export type Auction = {
  id: string;
  nft_id: string;
  seller_id: string;
  start_price_eth: number;
  highest_bid_eth: number | null;
  highest_bidder_id: string | null;
  ends_at: string;
  status: string;
  created_at: string;
};

export type AuctionBid = {
  id: string;
  auction_id: string;
  bidder_id: string;
  amount_eth: number;
  created_at: string;
};
