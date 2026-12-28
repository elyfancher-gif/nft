create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  balance_eth numeric(18, 8) not null default 0,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists wallet_address text;
alter table public.profiles add column if not exists blue_tick boolean not null default false;
alter table public.profiles add column if not exists blue_tick_since timestamptz;

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.nfts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id),
  creator_id uuid not null references public.profiles (id),
  collection_id uuid references public.collections (id) on delete set null,
  title text not null,
  description text,
  image_url text,
  category text not null default 'art',
  rarity text not null default 'Common',
  price_eth numeric(18, 8) not null default 0,
  status text not null default 'listed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.nfts add column if not exists extra_likes int not null default 0;
alter table public.nfts add column if not exists prev_price_eth numeric(18, 8);
alter table public.nfts add column if not exists price_changed_at timestamptz;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  amount_eth numeric(18, 8) not null,
  counterparty text,
  status text not null default 'completed',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  is_broadcast boolean not null default false,
  title text not null,
  message text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  suffix int := 0;
begin
  base_username := coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1));
  base_username := regexp_replace(lower(base_username), '[^a-z0-9_]', '', 'g');
  if base_username = '' then
    base_username := 'user';
  end if;
  final_username := base_username;
  while exists (select 1 from public.profiles where username = final_username) loop
    suffix := suffix + 1;
    final_username := base_username || suffix::text;
  end loop;
  insert into public.profiles (id, username, display_name)
  values (new.id, final_username, coalesce(new.raw_user_meta_data ->> 'display_name', base_username));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('nova.internal', true) = 'on' then
    return new;
  end if;
  if auth.uid() is not null and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    new.is_admin := old.is_admin;
    new.balance_eth := old.balance_eth;
    new.username := old.username;
    new.blue_tick := old.blue_tick;
    new.blue_tick_since := old.blue_tick_since;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

create or replace function public.touch_nft()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if new.price_eth is distinct from old.price_eth then
    new.prev_price_eth := old.price_eth;
    new.price_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists touch_nft on public.nfts;
create trigger touch_nft
  before update on public.nfts
  for each row execute function public.touch_nft();

alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.nfts enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles
  for select using (true);

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "admin update profiles" on public.profiles;
create policy "admin update profiles" on public.profiles
  for update using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "collections are public" on public.collections;
create policy "collections are public" on public.collections
  for select using (true);

drop policy if exists "users create collections" on public.collections;
create policy "users create collections" on public.collections
  for insert to authenticated with check (auth.uid() = owner_id);

drop policy if exists "owner or admin update collections" on public.collections;
create policy "owner or admin update collections" on public.collections
  for update using (auth.uid() = owner_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (auth.uid() = owner_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "owner or admin delete collections" on public.collections;
create policy "owner or admin delete collections" on public.collections
  for delete using (auth.uid() = owner_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "nfts are public" on public.nfts;
create policy "nfts are public" on public.nfts
  for select using (true);

drop policy if exists "users mint nfts" on public.nfts;
drop policy if exists "admin insert nfts" on public.nfts;
create policy "admin insert nfts" on public.nfts
  for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "owner or admin update nfts" on public.nfts;
create policy "owner or admin update nfts" on public.nfts
  for update using (auth.uid() = owner_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (auth.uid() = owner_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create or replace function public.protect_nft_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('nova.internal', true) = 'on' then
    return new;
  end if;
  if auth.uid() is null or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    return new;
  end if;
  new.owner_id := old.owner_id;
  new.creator_id := old.creator_id;
  new.collection_id := old.collection_id;
  new.title := old.title;
  new.description := old.description;
  new.image_url := old.image_url;
  new.category := old.category;
  new.rarity := old.rarity;
  new.extra_likes := old.extra_likes;
  new.created_at := old.created_at;
  new.prev_price_eth := old.prev_price_eth;
  new.price_changed_at := old.price_changed_at;
  if old.status = 'auction' then
    new.status := old.status;
    new.price_eth := old.price_eth;
  else
    if new.status is null or new.status not in ('listed', 'unlisted', 'sold') then
      new.status := old.status;
    end if;
    if new.price_eth is null or new.price_eth < 0 then
      raise exception 'Invalid price';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_nft_fields on public.nfts;
create trigger protect_nft_fields
  before update on public.nfts
  for each row execute function public.protect_nft_fields();

create or replace function public.prevent_nft_delete_in_auction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.auctions where nft_id = old.id and status = 'active') then
    raise exception 'Stop the active auction before deleting this NFT';
  end if;
  return old;
end;
$$;

drop trigger if exists prevent_nft_delete_in_auction on public.nfts;
create trigger prevent_nft_delete_in_auction
  before delete on public.nfts
  for each row execute function public.prevent_nft_delete_in_auction();

drop policy if exists "admin delete nfts" on public.nfts;
create policy "admin delete nfts" on public.nfts
  for delete using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "own transactions" on public.transactions;
drop policy if exists "admin insert transactions" on public.transactions;
create policy "own transactions" on public.transactions
  for select using (auth.uid() = user_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
create policy "admin insert transactions" on public.transactions
  for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications
  for select using (auth.uid() = user_id or is_broadcast);

drop policy if exists "mark own notifications read" on public.notifications;
create policy "mark own notifications read" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.protect_notification_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    return new;
  end if;
  new.user_id := old.user_id;
  new.is_broadcast := old.is_broadcast;
  new.title := old.title;
  new.message := old.message;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_notification_fields on public.notifications;
create trigger protect_notification_fields
  before update on public.notifications
  for each row execute function public.protect_notification_fields();

drop policy if exists "admin insert notifications" on public.notifications;
create policy "admin insert notifications" on public.notifications
  for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create or replace function public.buy_nft(p_nft_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nft public.nfts%rowtype;
  v_buyer public.profiles%rowtype;
  v_royalty numeric(18, 8);
  v_seller_share numeric(18, 8);
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_nft from public.nfts where id = p_nft_id for update;
  if not found then
    raise exception 'NFT not found';
  end if;
  if v_nft.status <> 'listed' then
    raise exception 'This NFT is not for sale';
  end if;
  if exists (select 1 from public.auctions where nft_id = p_nft_id and status = 'active') then
    raise exception 'This NFT is currently in an auction';
  end if;
  if v_nft.owner_id = auth.uid() then
    raise exception 'You already own this NFT';
  end if;
  select * into v_buyer from public.profiles where id = auth.uid() for update;
  if v_buyer.balance_eth < v_nft.price_eth then
    raise exception 'Insufficient balance. Deposit ETH first.';
  end if;
  v_royalty := round(v_nft.price_eth * 0.20, 8);
  v_seller_share := v_nft.price_eth - v_royalty;
  update public.profiles set balance_eth = balance_eth - v_nft.price_eth where id = v_buyer.id;
  update public.profiles set balance_eth = balance_eth + v_seller_share where id = v_nft.owner_id;
  update public.profiles set balance_eth = balance_eth + v_royalty where id = v_nft.creator_id;
  insert into public.transactions (user_id, type, amount_eth, counterparty, meta) values
    (v_buyer.id, 'buy', v_nft.price_eth, v_nft.title, jsonb_build_object('nft_id', v_nft.id)),
    (v_nft.owner_id, 'sale', v_seller_share, v_nft.title, jsonb_build_object('nft_id', v_nft.id)),
    (v_nft.creator_id, 'royalty', v_royalty, v_nft.title, jsonb_build_object('nft_id', v_nft.id));
  perform set_config('nova.internal', 'on', true);
  update public.nfts set owner_id = v_buyer.id, status = 'sold' where id = v_nft.id;
  update public.offers set status = 'declined' where nft_id = v_nft.id and status = 'pending';
  insert into public.notifications (user_id, title, message) values
    (v_buyer.id, 'Purchase complete', 'You bought ' || v_nft.title || ' for ' || v_nft.price_eth || ' ETH'),
    (v_nft.owner_id, 'NFT sold', v_nft.title || ' sold for ' || v_nft.price_eth || ' ETH');
end;
$$;

drop function if exists public.deposit_eth(numeric);

create or replace function public.request_deposit(p_amount numeric, p_tx_hash text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount';
  end if;
  v_hash := lower(trim(coalesce(p_tx_hash, '')));
  if v_hash like '0x%' then
    v_hash := substr(v_hash, 3);
  end if;
  if v_hash = '' then
    v_hash := null;
  elsif v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid transaction hash';
  else
    v_hash := '0x' || v_hash;
  end if;
  insert into public.transactions (user_id, type, amount_eth, counterparty, status, meta)
  values (auth.uid(), 'deposit', p_amount, v_hash, 'pending', jsonb_build_object('tx_hash', v_hash));
  insert into public.notifications (user_id, title, message)
  values (auth.uid(), 'Deposit submitted', p_amount || ' ETH deposit is pending treasury confirmation');
end;
$$;

create or replace function public.withdraw_eth(p_amount numeric, p_address text, p_network text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance numeric(18, 8);
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount';
  end if;
  if p_address is null or length(trim(p_address)) < 10 then
    raise exception 'Invalid wallet address';
  end if;
  select balance_eth into v_balance from public.profiles where id = auth.uid() for update;
  if v_balance < p_amount then
    raise exception 'Insufficient balance';
  end if;
  update public.profiles set balance_eth = balance_eth - p_amount where id = auth.uid();
  insert into public.transactions (user_id, type, amount_eth, counterparty, status, meta)
  values (auth.uid(), 'withdraw', p_amount, p_address, 'pending', jsonb_build_object('network', p_network));
end;
$$;

create or replace function public.send_eth(p_recipient text, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recipient_id uuid;
  v_recipient_name text;
  v_sender_name text;
  v_balance numeric(18, 8);
  v_query text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount';
  end if;
  if p_recipient is null or length(trim(p_recipient)) = 0 then
    raise exception 'Recipient not found';
  end if;
  select id, username into v_recipient_id, v_recipient_name
  from public.profiles where username = lower(trim(p_recipient)) limit 1;
  if v_recipient_id is null then
    v_query := regexp_replace(upper(trim(p_recipient)), '[^A-F0-9]', '', 'g');
    if length(v_query) >= 4 then
      select id, username into v_recipient_id, v_recipient_name from public.profiles
      where upper(replace(id::text, '-', '')) like v_query || '%'
      limit 1;
    end if;
  end if;
  if v_recipient_id is null then
    raise exception 'Recipient not found';
  end if;
  if v_recipient_id = auth.uid() then
    raise exception 'You cannot send to yourself';
  end if;
  select balance_eth into v_balance from public.profiles where id = auth.uid() for update;
  if v_balance < p_amount then
    raise exception 'Insufficient balance';
  end if;
  select username into v_sender_name from public.profiles where id = auth.uid();
  update public.profiles set balance_eth = balance_eth - p_amount where id = auth.uid();
  update public.profiles set balance_eth = balance_eth + p_amount where id = v_recipient_id;
  insert into public.transactions (user_id, type, amount_eth, counterparty) values
    (auth.uid(), 'send', p_amount, v_recipient_name),
    (v_recipient_id, 'receive', p_amount, v_sender_name);
  insert into public.notifications (user_id, title, message)
  values (v_recipient_id, 'ETH received', 'You received ' || p_amount || ' ETH from @' || coalesce(v_sender_name, 'someone'));
end;
$$;

insert into storage.buckets (id, name, public)
values ('nft-images', 'nft-images', true)
on conflict (id) do nothing;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
where id = 'nft-images';

drop policy if exists "public read nft images" on storage.objects;
create policy "public read nft images" on storage.objects
  for select using (bucket_id = 'nft-images');

drop policy if exists "authenticated upload nft images" on storage.objects;
create policy "authenticated upload nft images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'nft-images'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text)
      or (
        (storage.foldername(name))[1] = 'admin'
        and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin)
      )
    )
  );

drop policy if exists "owner delete nft images" on storage.objects;
create policy "owner delete nft images" on storage.objects
  for delete to authenticated using (bucket_id = 'nft-images' and owner = auth.uid());

create table if not exists public.nft_views (
  id uuid primary key default gen_random_uuid(),
  nft_id uuid not null references public.nfts (id) on delete cascade,
  viewer_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  nft_id uuid not null references public.nfts (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  amount_eth numeric(18, 8) not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

delete from public.nft_views a
using public.nft_views b
where a.nft_id = b.nft_id
  and a.viewer_id = b.viewer_id
  and a.viewer_id is not null
  and a.ctid > b.ctid;

create unique index if not exists nft_views_nft_viewer_idx
  on public.nft_views (nft_id, viewer_id)
  where viewer_id is not null;

alter table public.nft_views enable row level security;
alter table public.offers enable row level security;

drop policy if exists "views are public" on public.nft_views;
create policy "views are public" on public.nft_views
  for select using (true);

drop policy if exists "admins add views" on public.nft_views;
create policy "admins add views" on public.nft_views
  for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "admins remove views" on public.nft_views;
create policy "admins remove views" on public.nft_views
  for delete to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "offers are public" on public.offers;
create policy "offers are public" on public.offers
  for select using (true);

create or replace function public.record_view(p_nft_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nft public.nfts%rowtype;
  v_viewer text;
begin
  if auth.uid() is null then
    return;
  end if;
  select * into v_nft from public.nfts where id = p_nft_id;
  if not found then
    return;
  end if;
  if v_nft.owner_id = auth.uid() then
    return;
  end if;
  if exists (select 1 from public.nft_views where nft_id = p_nft_id and viewer_id = auth.uid()) then
    return;
  end if;
  insert into public.nft_views (nft_id, viewer_id) values (p_nft_id, auth.uid());
  select username into v_viewer from public.profiles where id = auth.uid();
  insert into public.notifications (user_id, title, message)
  values (v_nft.owner_id, 'Your NFT was viewed', v_nft.title || ' was viewed by @' || coalesce(v_viewer, 'someone'));
end;
$$;

create or replace function public.notify_nft_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.creator_id is distinct from auth.uid() then
    if new.price_eth <> old.price_eth then
      insert into public.notifications (user_id, title, message)
      values (new.creator_id, 'Price updated', new.title || ' is now listed at ' || new.price_eth || ' ETH');
    end if;
    if new.status = 'listed' and old.status <> 'listed' then
      insert into public.notifications (user_id, title, message)
      values (new.creator_id, 'NFT listed for sale', new.title || ' was listed at ' || new.price_eth || ' ETH');
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists notify_nft_changes on public.nfts;
create trigger notify_nft_changes
  after update on public.nfts
  for each row execute function public.notify_nft_changes();

create or replace function public.make_offer(p_nft_id uuid, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nft public.nfts%rowtype;
  v_balance numeric(18, 8);
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount';
  end if;
  select * into v_nft from public.nfts where id = p_nft_id;
  if not found then
    raise exception 'NFT not found';
  end if;
  if v_nft.owner_id = auth.uid() then
    raise exception 'You already own this NFT';
  end if;
  if v_nft.status <> 'listed' then
    raise exception 'This NFT is not open for offers';
  end if;
  if exists (select 1 from public.auctions where nft_id = p_nft_id and status = 'active') then
    raise exception 'This NFT is currently in an auction';
  end if;
  select balance_eth into v_balance from public.profiles where id = auth.uid();
  if v_balance < p_amount then
    raise exception 'Insufficient balance for this offer';
  end if;
  update public.offers
  set amount_eth = p_amount, created_at = now()
  where nft_id = p_nft_id and buyer_id = auth.uid() and status = 'pending';
  if not found then
    insert into public.offers (nft_id, buyer_id, amount_eth) values (p_nft_id, auth.uid(), p_amount);
  end if;
  insert into public.notifications (user_id, title, message)
  values (v_nft.owner_id, 'New offer received', 'An offer of ' || p_amount || ' ETH was made on ' || v_nft.title);
end;
$$;

create or replace function public.accept_offer(p_offer_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.offers%rowtype;
  v_nft public.nfts%rowtype;
  v_buyer public.profiles%rowtype;
  v_royalty numeric(18, 8);
  v_seller_share numeric(18, 8);
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found or v_offer.status <> 'pending' then
    raise exception 'Offer is not available';
  end if;
  select * into v_nft from public.nfts where id = v_offer.nft_id for update;
  if v_nft.owner_id <> auth.uid() then
    raise exception 'Only the NFT owner can accept offers';
  end if;
  if v_offer.buyer_id = v_nft.owner_id then
    raise exception 'You cannot accept your own offer';
  end if;
  if v_nft.status <> 'listed' then
    raise exception 'This NFT is not listed for direct sale';
  end if;
  if exists (select 1 from public.auctions where nft_id = v_nft.id and status = 'active') then
    raise exception 'This NFT is currently in an auction';
  end if;
  select * into v_buyer from public.profiles where id = v_offer.buyer_id for update;
  if v_buyer.balance_eth < v_offer.amount_eth then
    raise exception 'Buyer has insufficient balance';
  end if;
  v_royalty := round(v_offer.amount_eth * 0.20, 8);
  v_seller_share := v_offer.amount_eth - v_royalty;
  update public.profiles set balance_eth = balance_eth - v_offer.amount_eth where id = v_buyer.id;
  update public.profiles set balance_eth = balance_eth + v_seller_share where id = v_nft.owner_id;
  update public.profiles set balance_eth = balance_eth + v_royalty where id = v_nft.creator_id;
  insert into public.transactions (user_id, type, amount_eth, counterparty, meta) values
    (v_buyer.id, 'buy', v_offer.amount_eth, v_nft.title, jsonb_build_object('nft_id', v_nft.id, 'via', 'offer')),
    (v_nft.owner_id, 'sale', v_seller_share, v_nft.title, jsonb_build_object('nft_id', v_nft.id, 'via', 'offer')),
    (v_nft.creator_id, 'royalty', v_royalty, v_nft.title, jsonb_build_object('nft_id', v_nft.id, 'via', 'offer'));
  update public.offers set status = 'accepted' where id = v_offer.id;
  update public.offers set status = 'declined' where nft_id = v_nft.id and status = 'pending' and id <> v_offer.id;
  perform set_config('nova.internal', 'on', true);
  update public.nfts set owner_id = v_buyer.id, status = 'sold' where id = v_nft.id;
  insert into public.notifications (user_id, title, message) values
    (v_buyer.id, 'Offer accepted', 'Your offer on ' || v_nft.title || ' was accepted'),
    (v_nft.creator_id, 'Royalty earned', round(v_royalty, 4)::text || ' ETH royalty from ' || v_nft.title);
end;
$$;

create or replace function public.decline_offer(p_offer_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.offers%rowtype;
  v_nft public.nfts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found or v_offer.status <> 'pending' then
    raise exception 'Offer is not available';
  end if;
  select * into v_nft from public.nfts where id = v_offer.nft_id;
  if v_nft.owner_id <> auth.uid() then
    raise exception 'Only the NFT owner can decline offers';
  end if;
  update public.offers set status = 'declined' where id = v_offer.id;
  insert into public.notifications (user_id, title, message)
  values (v_offer.buyer_id, 'Offer declined', 'Your offer on ' || v_nft.title || ' was declined');
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when others then null;
end $$;

drop function if exists public.approve_withdrawal(uuid);
create or replace function public.approve_withdrawal(p_tx_id uuid, p_tx_hash text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.transactions%rowtype;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  select * into v_tx from public.transactions where id = p_tx_id for update;
  if not found or v_tx.type <> 'withdraw' or v_tx.status <> 'pending' then
    raise exception 'Withdrawal not found or already processed';
  end if;
  update public.transactions set status = 'completed' where id = v_tx.id;
  insert into public.notifications (user_id, title, message)
  values (v_tx.user_id, 'Withdrawal sent', v_tx.amount_eth || ' ETH was sent to your wallet'||coalesce(' (tx: '||nullif(p_tx_hash,'')||')',''));
  return;
end;
$$;

create or replace function public.reject_withdrawal(p_tx_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.transactions%rowtype;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  select * into v_tx from public.transactions where id = p_tx_id for update;
  if not found or v_tx.type <> 'withdraw' or v_tx.status <> 'pending' then
    raise exception 'Withdrawal not found or already processed';
  end if;
  update public.profiles set balance_eth = balance_eth + v_tx.amount_eth where id = v_tx.user_id;
  update public.transactions set status = 'failed' where id = v_tx.id;
  insert into public.notifications (user_id, title, message)
  values (v_tx.user_id, 'Withdrawal declined', 'Your withdrawal of ' || v_tx.amount_eth || ' ETH was declined and refunded to your balance');
end;
$$;

create or replace function public.approve_deposit(p_tx_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.transactions%rowtype;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  select * into v_tx from public.transactions where id = p_tx_id for update;
  if not found or v_tx.type <> 'deposit' or v_tx.status <> 'pending' then
    raise exception 'Deposit not found or already processed';
  end if;
  update public.profiles set balance_eth = balance_eth + v_tx.amount_eth where id = v_tx.user_id;
  update public.transactions set status = 'completed' where id = v_tx.id;
  insert into public.notifications (user_id, title, message)
  values (v_tx.user_id, 'Deposit confirmed', v_tx.amount_eth || ' ETH was added to your balance');
end;
$$;

create or replace function public.reject_deposit(p_tx_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.transactions%rowtype;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  select * into v_tx from public.transactions where id = p_tx_id for update;
  if not found or v_tx.type <> 'deposit' or v_tx.status <> 'pending' then
    raise exception 'Deposit not found or already processed';
  end if;
  update public.transactions set status = 'failed' where id = v_tx.id;
  insert into public.notifications (user_id, title, message)
  values (v_tx.user_id, 'Deposit declined', 'Your deposit of ' || v_tx.amount_eth || ' ETH was declined. Contact support if you sent funds.');
end;
$$;

create or replace function public.admin_treasury_op(
  p_kind text,
  p_amount numeric,
  p_target text default null,
  p_network text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin public.profiles%rowtype;
  v_target_id uuid;
  v_target_name text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_admin from public.profiles where id = auth.uid() and is_admin for update;
  if not found then
    raise exception 'Admins only';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount';
  end if;

  if p_kind = 'fund' then
    update public.profiles set balance_eth = balance_eth + p_amount where id = v_admin.id;
    insert into public.transactions (user_id, type, amount_eth, status)
    values (v_admin.id, 'deposit', p_amount, 'completed');

  elsif p_kind = 'withdraw' then
    if v_admin.balance_eth < p_amount then
      raise exception 'Treasury balance too low';
    end if;
    if p_target is null or length(trim(p_target)) < 10 then
      raise exception 'Destination wallet address required';
    end if;
    update public.profiles set balance_eth = balance_eth - p_amount where id = v_admin.id;
    insert into public.transactions (user_id, type, amount_eth, counterparty, status, meta)
    values (v_admin.id, 'withdraw', p_amount, trim(p_target), 'completed', jsonb_build_object('network', p_network));

  elsif p_kind = 'send_user' then
    select id, username into v_target_id, v_target_name from public.profiles where username = lower(trim(p_target)) limit 1;
    if v_target_id is null then
      select id, username into v_target_id, v_target_name from public.profiles
      where upper(replace(id::text, '-', '')) like regexp_replace(upper(trim(p_target)), '[^A-F0-9]', '', 'g') || '%'
        and length(regexp_replace(upper(trim(p_target)), '[^A-F0-9]', '', 'g')) >= 4
      limit 1;
    end if;
    if v_target_id is null then
      raise exception 'User not found';
    end if;
    if v_target_id = v_admin.id then
      raise exception 'You cannot send to yourself';
    end if;
    if v_admin.balance_eth < p_amount then
      raise exception 'Treasury balance too low';
    end if;
    update public.profiles set balance_eth = balance_eth - p_amount where id = v_admin.id;
    update public.profiles set balance_eth = balance_eth + p_amount where id = v_target_id;
    insert into public.transactions (user_id, type, amount_eth, counterparty) values
      (v_admin.id, 'send', p_amount, v_target_name),
      (v_target_id, 'receive', p_amount, v_admin.username);
    insert into public.notifications (user_id, title, message)
    values (v_target_id, 'ETH received', 'You received ' || p_amount || ' ETH from @' || v_admin.username);

  else
    raise exception 'Unknown treasury operation';
  end if;
end;
$$;

create or replace function public.admin_credit_user(
  p_user_id uuid,
  p_amount numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin public.profiles%rowtype;
  v_target public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_admin from public.profiles where id = auth.uid() and is_admin;
  if not found then
    raise exception 'Admins only';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount';
  end if;
  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found';
  end if;

  update public.profiles set balance_eth = balance_eth + p_amount where id = v_target.id;
  insert into public.transactions (user_id, type, amount_eth, status)
  values (v_target.id, 'deposit', p_amount, 'completed');
  insert into public.notifications (user_id, title, message)
  values (
    v_target.id,
    'Deposit confirmed',
    p_amount || ' ETH was added to your balance'
  );
end;
$$;

create or replace function public.admin_set_balance(
  p_user_id uuid,
  p_amount numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin public.profiles%rowtype;
  v_target public.profiles%rowtype;
  v_delta numeric(18, 8);
  v_amount numeric(18, 8);
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_admin from public.profiles where id = auth.uid() and is_admin;
  if not found then
    raise exception 'Admins only';
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Balance cannot be negative';
  end if;
  if p_amount > 1000000000 then
    raise exception 'Amount is too large';
  end if;
  v_amount := round(p_amount, 8);
  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found';
  end if;
  v_delta := round(v_amount - v_target.balance_eth, 8);
  if v_delta = 0 then
    return;
  end if;
  update public.profiles set balance_eth = v_amount where id = v_target.id;
  if v_delta > 0 then
    insert into public.transactions (user_id, type, amount_eth, status)
    values (v_target.id, 'deposit', v_delta, 'completed');
  else
    insert into public.transactions (user_id, type, amount_eth, status)
    values (v_target.id, 'withdraw', -v_delta, 'completed');
  end if;
  insert into public.notifications (user_id, title, message)
  values (
    v_target.id,
    'Balance updated',
    'Your available balance is now ' || v_amount || ' ETH'
  );
end;
$$;

update public.transactions
set counterparty = null,
    meta = coalesce(meta, '{}'::jsonb) - 'by' - 'source'
where counterparty in ('Admin credit', 'Admin balance edit') or meta ? 'by';

update public.transactions
set meta = coalesce(meta, '{}'::jsonb) - 'source'
where meta ? 'source';

update public.notifications
set message = trim(regexp_replace(message, '\s*(by|from)\s+the\s+treasury', '', 'gi'))
where message ~* '(by|from)\s+the\s+treasury';

create table if not exists public.mint_fee_settings (
  id uuid primary key default gen_random_uuid(),
  fee_eth numeric(18, 8) not null default 0.15,
  fees jsonb not null default '{"Common":0.15,"Uncommon":0.17,"Rare":0.19,"Epic":0.21,"Legendary":0.23,"Mythic":0.25}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

alter table public.mint_fee_settings
  add column if not exists fees jsonb not null default '{"Common":0.15,"Uncommon":0.17,"Rare":0.19,"Epic":0.21,"Legendary":0.23,"Mythic":0.25}'::jsonb;

alter table public.mint_fee_settings enable row level security;

drop policy if exists "mint fee settings are public" on public.mint_fee_settings;
create policy "mint fee settings are public" on public.mint_fee_settings
  for select using (true);

drop policy if exists "users update mint fee" on public.mint_fee_settings;
create policy "users update mint fee" on public.mint_fee_settings
  for update using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "admin insert mint fee" on public.mint_fee_settings;
create policy "admin insert mint fee" on public.mint_fee_settings
  for insert with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

insert into public.mint_fee_settings (fee_eth)
select 0.15
where not exists (select 1 from public.mint_fee_settings);

create or replace function public.set_mint_fee(p_fee numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  if p_fee is null or p_fee < 0 then
    raise exception 'Invalid mint fee';
  end if;
  select id into v_id from public.mint_fee_settings order by updated_at desc limit 1;
  if v_id is null then
    insert into public.mint_fee_settings (fee_eth, updated_by) values (p_fee, auth.uid());
  else
    update public.mint_fee_settings set fee_eth = p_fee, updated_at = now(), updated_by = auth.uid() where id = v_id;
    delete from public.mint_fee_settings where id <> v_id;
  end if;
end;
$$;

create or replace function public.set_mint_fees(p_fees jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_rarities text[] := array['Common','Uncommon','Rare','Epic','Legendary','Mythic'];
  v_r text;
  v_val numeric;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  if p_fees is null then
    raise exception 'Invalid mint fees';
  end if;
  foreach v_r in array v_rarities loop
    v_val := (p_fees ->> v_r)::numeric;
    if v_val is null or v_val < 0 then
      raise exception 'Invalid fee for %', v_r;
    end if;
  end loop;
  select id into v_id from public.mint_fee_settings order by updated_at desc limit 1;
  if v_id is null then
    insert into public.mint_fee_settings (fee_eth, fees, updated_by)
    values ((p_fees ->> 'Common')::numeric, p_fees, auth.uid());
  else
    update public.mint_fee_settings
    set fee_eth = (p_fees ->> 'Common')::numeric, fees = p_fees, updated_at = now(), updated_by = auth.uid()
    where id = v_id;
    delete from public.mint_fee_settings where id <> v_id;
  end if;
end;
$$;

create or replace function public.mint_nft(
  p_title text,
  p_description text,
  p_image_url text,
  p_category text,
  p_rarity text,
  p_price numeric,
  p_collection_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fee numeric(18, 8);
  v_fees jsonb;
  v_balance numeric(18, 8);
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_title is null or length(trim(p_title)) = 0 or length(trim(p_title)) > 120 then
    raise exception 'Title is required and must be 120 characters or fewer';
  end if;
  if p_description is not null and length(p_description) > 2000 then
    raise exception 'Description must be 2000 characters or fewer';
  end if;
  if p_image_url is not null and length(p_image_url) > 2000 then
    raise exception 'Invalid image URL';
  end if;
  if p_price is null or p_price < 0 then
    raise exception 'Invalid price';
  end if;
  if coalesce(p_category, 'art') not in ('art', 'music', 'photography', 'collectibles', 'sport', 'memes', 'premium') then
    raise exception 'Invalid category';
  end if;
  if coalesce(p_rarity, 'Common') not in ('Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic') then
    raise exception 'Invalid rarity';
  end if;
  if p_collection_id is not null and not exists (
    select 1 from public.collections where id = p_collection_id and owner_id = auth.uid()
  ) then
    raise exception 'Collection not found';
  end if;
  select fees, fee_eth into v_fees, v_fee from public.mint_fee_settings order by updated_at desc limit 1;
  if v_fees is not null and (v_fees ->> coalesce(p_rarity, 'Common')) is not null then
    v_fee := (v_fees ->> coalesce(p_rarity, 'Common'))::numeric;
  elsif v_fee is null then
    v_fee := case coalesce(p_rarity, 'Common')
      when 'Uncommon' then 0.17
      when 'Rare' then 0.19
      when 'Epic' then 0.21
      when 'Legendary' then 0.23
      when 'Mythic' then 0.25
      else 0.15
    end;
  end if;
  if v_fee > 0 then
    select balance_eth into v_balance from public.profiles where id = auth.uid() for update;
    if v_balance < v_fee then
      raise exception 'Insufficient balance. Minting costs % ETH. Deposit ETH first.', v_fee;
    end if;
    update public.profiles set balance_eth = balance_eth - v_fee where id = auth.uid();
    insert into public.transactions (user_id, type, amount_eth, status, meta)
    values (auth.uid(), 'mint_fee', v_fee, 'completed', jsonb_build_object('source', 'mint'));
  end if;
  insert into public.nfts (owner_id, creator_id, collection_id, title, description, image_url, category, rarity, price_eth, status)
  values (auth.uid(), auth.uid(), p_collection_id, trim(p_title), nullif(trim(coalesce(p_description, '')), ''), p_image_url, coalesce(p_category, 'art'), coalesce(p_rarity, 'Common'), p_price, 'listed')
  returning id into v_id;
  return v_id;
end;
$$;

create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  nft_id uuid not null references public.nfts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

delete from public.favorites a
using public.favorites b
where a.nft_id = b.nft_id
  and a.user_id = b.user_id
  and a.ctid > b.ctid;

create unique index if not exists favorites_nft_user_idx
  on public.favorites (nft_id, user_id);

alter table public.favorites enable row level security;

drop policy if exists "favorites are public" on public.favorites;
create policy "favorites are public" on public.favorites
  for select using (true);

drop policy if exists "users add favorites" on public.favorites;
create policy "users add favorites" on public.favorites
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "users remove favorites" on public.favorites;
create policy "users remove favorites" on public.favorites
  for delete to authenticated using (auth.uid() = user_id);

create or replace function public.notify_favorite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_title text;
  v_user text;
begin
  select owner_id, title into v_owner, v_title from public.nfts where id = new.nft_id;
  if v_owner is null or v_owner = new.user_id then
    return new;
  end if;
  select username into v_user from public.profiles where id = new.user_id;
  insert into public.notifications (user_id, title, message)
  values (v_owner, 'Your NFT was liked', v_title || ' was liked by @' || coalesce(v_user, 'someone'));
  return new;
end;
$$;

drop trigger if exists notify_favorite on public.favorites;
create trigger notify_favorite
  after insert on public.favorites
  for each row execute function public.notify_favorite();

create table if not exists public.auctions (
  id uuid primary key default gen_random_uuid(),
  nft_id uuid not null references public.nfts (id) on delete cascade,
  seller_id uuid not null references public.profiles (id),
  start_price_eth numeric(18, 8) not null,
  highest_bid_eth numeric(18, 8),
  highest_bidder_id uuid references public.profiles (id),
  ends_at timestamptz not null,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.auction_bids (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions (id) on delete cascade,
  bidder_id uuid not null references public.profiles (id),
  amount_eth numeric(18, 8) not null,
  created_at timestamptz not null default now()
);

alter table public.auctions enable row level security;
alter table public.auction_bids enable row level security;

drop policy if exists "auctions are public" on public.auctions;
create policy "auctions are public" on public.auctions
  for select using (true);

drop policy if exists "bids are public" on public.auction_bids;
create policy "bids are public" on public.auction_bids
  for select using (true);

create or replace function public.create_auction(p_nft_id uuid, p_start_price numeric, p_duration_hours int)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nft public.nfts%rowtype;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_start_price is null or p_start_price <= 0 then
    raise exception 'Invalid starting price';
  end if;
  if p_duration_hours is null or p_duration_hours < 1 or p_duration_hours > 720 then
    raise exception 'Invalid duration';
  end if;
  select * into v_nft from public.nfts where id = p_nft_id for update;
  if not found then
    raise exception 'NFT not found';
  end if;
  if v_nft.owner_id <> auth.uid() then
    raise exception 'Only the owner can start an auction';
  end if;
  if exists (select 1 from public.auctions where nft_id = p_nft_id and status = 'active') then
    raise exception 'This NFT already has an active auction';
  end if;
  if v_nft.status = 'auction' then
    raise exception 'This NFT is already in an auction';
  end if;
  insert into public.auctions (nft_id, seller_id, start_price_eth, ends_at)
  values (p_nft_id, auth.uid(), p_start_price, now() + make_interval(hours => p_duration_hours))
  returning id into v_id;
  perform set_config('nova.internal', 'on', true);
  update public.nfts set status = 'auction' where id = p_nft_id;
  return v_id;
end;
$$;

create or replace function public.place_bid(p_auction_id uuid, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_a public.auctions%rowtype;
  v_balance numeric(18, 8);
  v_min numeric(18, 8);
  v_prev uuid;
  v_title text;
  v_owner uuid;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_a from public.auctions where id = p_auction_id for update;
  if not found or v_a.status <> 'active' then
    raise exception 'Auction is not active';
  end if;
  if now() >= v_a.ends_at then
    raise exception 'Auction has ended';
  end if;
  if v_a.seller_id = auth.uid() then
    raise exception 'You cannot bid on your own auction';
  end if;
  if v_a.highest_bidder_id = auth.uid() then
    raise exception 'You are already the highest bidder';
  end if;
  select title, owner_id, status into v_title, v_owner, v_status from public.nfts where id = v_a.nft_id;
  if v_owner is null or v_owner <> v_a.seller_id or v_status <> 'auction' then
    raise exception 'Auction is no longer valid';
  end if;
  v_min := greatest(v_a.start_price_eth, coalesce(v_a.highest_bid_eth, 0));
  if p_amount is null or p_amount < v_min or (v_a.highest_bid_eth is not null and p_amount <= v_a.highest_bid_eth) then
    raise exception 'Bid must be above % ETH', v_min;
  end if;
  select balance_eth into v_balance from public.profiles where id = auth.uid() for update;
  if v_balance < p_amount then
    raise exception 'Insufficient balance. Deposit ETH first.';
  end if;
  v_prev := v_a.highest_bidder_id;
  if v_prev is not null then
    update public.profiles set balance_eth = balance_eth + v_a.highest_bid_eth where id = v_prev;
    insert into public.notifications (user_id, title, message)
    values (v_prev, 'You were outbid', 'Your bid on ' || v_title || ' was beaten');
  end if;
  update public.profiles set balance_eth = balance_eth - p_amount where id = auth.uid();
  insert into public.auction_bids (auction_id, bidder_id, amount_eth) values (v_a.id, auth.uid(), p_amount);
  update public.auctions
  set highest_bid_eth = p_amount, highest_bidder_id = auth.uid()
  where id = v_a.id;
  insert into public.notifications (user_id, title, message)
  values (v_a.seller_id, 'New bid received', 'A bid of ' || p_amount || ' ETH on ' || v_title);
end;
$$;

create or replace function public.settle_auction(p_auction_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_a public.auctions%rowtype;
  v_title text;
  v_creator uuid;
  v_owner uuid;
  v_nft_status text;
  v_royalty numeric(18, 8);
  v_share numeric(18, 8);
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_a from public.auctions where id = p_auction_id for update;
  if not found or v_a.status <> 'active' then
    raise exception 'Auction is not active';
  end if;
  if now() < v_a.ends_at then
    raise exception 'Auction has not ended yet';
  end if;
  select title, creator_id, owner_id, status into v_title, v_creator, v_owner, v_nft_status
  from public.nfts where id = v_a.nft_id for update;

  if v_owner is null or v_owner <> v_a.seller_id or v_nft_status <> 'auction' then
    update public.auctions set status = 'cancelled' where id = v_a.id;
    if v_a.highest_bidder_id is not null then
      update public.profiles set balance_eth = balance_eth + v_a.highest_bid_eth where id = v_a.highest_bidder_id;
      insert into public.notifications (user_id, title, message)
      values (v_a.highest_bidder_id, 'Auction cancelled', 'The auction for ' || coalesce(v_title, 'this NFT') || ' was cancelled. Your bid was refunded.');
    end if;
    insert into public.notifications (user_id, title, message)
    values (v_a.seller_id, 'Auction cancelled', 'Your auction for ' || coalesce(v_title, 'this NFT') || ' was cancelled because the listing changed.');
    return;
  end if;

  if v_a.highest_bidder_id is null then
    update public.auctions set status = 'ended' where id = v_a.id;
    perform set_config('nova.internal', 'on', true);
    update public.nfts set status = 'listed' where id = v_a.nft_id;
    insert into public.notifications (user_id, title, message)
    values (v_a.seller_id, 'Auction ended', v_title || ' had no bids');
    return;
  end if;

  v_royalty := round(v_a.highest_bid_eth * 0.20, 8);
  v_share := v_a.highest_bid_eth - v_royalty;
  perform set_config('nova.internal', 'on', true);
  update public.profiles set balance_eth = balance_eth + v_share where id = v_a.seller_id;
  update public.profiles set balance_eth = balance_eth + v_royalty where id = v_creator;
  update public.nfts set owner_id = v_a.highest_bidder_id, status = 'sold' where id = v_a.nft_id;
  update public.auctions set status = 'ended' where id = v_a.id;
  insert into public.transactions (user_id, type, amount_eth, counterparty, meta) values
    (v_a.highest_bidder_id, 'buy', v_a.highest_bid_eth, v_title, jsonb_build_object('nft_id', v_a.nft_id, 'via', 'auction')),
    (v_a.seller_id, 'sale', v_share, v_title, jsonb_build_object('nft_id', v_a.nft_id, 'via', 'auction')),
    (v_creator, 'royalty', v_royalty, v_title, jsonb_build_object('nft_id', v_a.nft_id, 'via', 'auction'));
  insert into public.notifications (user_id, title, message) values
    (v_a.highest_bidder_id, 'You won the auction', 'You won ' || v_title || ' for ' || v_a.highest_bid_eth || ' ETH'),
    (v_a.seller_id, 'Auction sold', v_title || ' sold for ' || v_a.highest_bid_eth || ' ETH');
end;
$$;

create or replace function public.cancel_auction(p_auction_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_a public.auctions%rowtype;
  v_title text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_a from public.auctions where id = p_auction_id for update;
  if not found or v_a.status <> 'active' then
    raise exception 'Auction is not active';
  end if;
  if v_a.seller_id <> auth.uid() then
    raise exception 'Only the owner can stop this auction';
  end if;
  select title into v_title from public.nfts where id = v_a.nft_id;
  if v_a.highest_bidder_id is not null then
    update public.profiles set balance_eth = balance_eth + v_a.highest_bid_eth where id = v_a.highest_bidder_id;
    insert into public.notifications (user_id, title, message)
    values (v_a.highest_bidder_id, 'Auction cancelled', 'The auction for ' || v_title || ' was cancelled. Your bid was refunded.');
  end if;
  update public.auctions set status = 'cancelled' where id = v_a.id;
  perform set_config('nova.internal', 'on', true);
  update public.nfts set status = 'listed'
  where id = v_a.nft_id and owner_id = v_a.seller_id and status = 'auction';
  insert into public.notifications (user_id, title, message)
  values (v_a.seller_id, 'Auction stopped', 'Your auction for ' || v_title || ' was cancelled');
end;
$$;

create table if not exists public.blue_tick_settings (
  id uuid primary key default gen_random_uuid(),
  price_eth numeric(18, 8) not null default 0.1,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

alter table public.blue_tick_settings enable row level security;

drop policy if exists "blue tick settings are public" on public.blue_tick_settings;
create policy "blue tick settings are public" on public.blue_tick_settings
  for select using (true);

insert into public.blue_tick_settings (price_eth)
select 0.1
where not exists (select 1 from public.blue_tick_settings);

create table if not exists public.blue_tick_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  phone_number text not null,
  price_eth numeric(18, 8) not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists blue_tick_requests_user_idx
  on public.blue_tick_requests (user_id, created_at desc);

create unique index if not exists blue_tick_requests_pending_user_idx
  on public.blue_tick_requests (user_id)
  where status = 'pending';

alter table public.blue_tick_requests enable row level security;

drop policy if exists "own blue tick requests" on public.blue_tick_requests;
create policy "own blue tick requests" on public.blue_tick_requests
  for select using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin)
  );

create or replace function public.set_blue_tick_price(p_price numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'Admins only';
  end if;
  if p_price is null or p_price < 0 or p_price > 1000000 then
    raise exception 'Invalid blue tick price';
  end if;
  select id into v_id from public.blue_tick_settings order by updated_at desc limit 1;
  if v_id is null then
    insert into public.blue_tick_settings (price_eth, updated_by)
    values (round(p_price, 8), auth.uid());
  else
    update public.blue_tick_settings
    set price_eth = round(p_price, 8), updated_at = now(), updated_by = auth.uid()
    where id = v_id;
    delete from public.blue_tick_settings where id <> v_id;
  end if;
end;
$$;

create or replace function public.request_blue_tick(p_phone text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email_confirmed timestamptz;
  v_profile public.profiles%rowtype;
  v_price numeric(18, 8);
  v_phone text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Sign in first';
  end if;
  select email_confirmed_at into v_email_confirmed from auth.users where id = v_uid;
  if v_email_confirmed is null then
    raise exception 'Verify your email address first';
  end if;
  v_phone := trim(coalesce(p_phone, ''));
  if v_phone !~ '^\+?[0-9() .-]+$'
    or length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 7 and 15 then
    raise exception 'Enter a valid phone number with country code';
  end if;
  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found';
  end if;
  if v_profile.blue_tick then
    raise exception 'You already have a blue tick';
  end if;
  if exists (select 1 from public.blue_tick_requests where user_id = v_uid and status = 'pending') then
    raise exception 'You already have a pending blue tick request';
  end if;
  select price_eth into v_price
  from public.blue_tick_settings
  order by updated_at desc
  limit 1;
  v_price := coalesce(v_price, 0.1);
  if v_profile.balance_eth < v_price then
    raise exception 'Insufficient balance. Blue tick costs % ETH. Deposit ETH first.', v_price;
  end if;
  if v_price > 0 then
    perform set_config('nova.internal', 'on', true);
    update public.profiles set balance_eth = balance_eth - v_price where id = v_uid;
    insert into public.transactions (user_id, type, amount_eth, status, meta)
    values (v_uid, 'blue_tick', v_price, 'completed', jsonb_build_object('source', 'blue_tick'));
  end if;
  insert into public.blue_tick_requests (user_id, phone_number, price_eth)
  values (v_uid, v_phone, v_price)
  returning id into v_id;
  insert into public.notifications (user_id, title, message)
  values (
    v_uid,
    'Blue tick request submitted',
    case
      when v_price > 0 then v_price || ' ETH was deducted and is held while an admin reviews your request. It will be refunded if declined.'
      else 'An admin will review your blue tick request manually.'
    end
  );
  return v_id;
end;
$$;

create or replace function public.review_blue_tick(
  p_request_id uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin public.profiles%rowtype;
  v_req public.blue_tick_requests%rowtype;
  v_note text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into v_admin from public.profiles where id = auth.uid() and is_admin;
  if not found then
    raise exception 'Admins only';
  end if;
  select * into v_req from public.blue_tick_requests where id = p_request_id for update;
  if not found then
    raise exception 'Blue tick request not found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Blue tick request was already reviewed';
  end if;
  v_note := nullif(trim(coalesce(p_note, '')), '');
  perform set_config('nova.internal', 'on', true);
  if coalesce(p_approve, false) then
    update public.profiles
    set blue_tick = true, blue_tick_since = coalesce(blue_tick_since, now())
    where id = v_req.user_id;
    update public.blue_tick_requests
    set status = 'approved', admin_note = v_note, reviewed_by = v_admin.id, reviewed_at = now()
    where id = v_req.id;
    insert into public.notifications (user_id, title, message)
    values (
      v_req.user_id,
      'Blue tick approved',
      'Your account now has a blue tick.' || case when v_note is not null then ' Note: ' || v_note else '' end
    );
  else
    if v_req.price_eth > 0 then
      update public.profiles set balance_eth = balance_eth + v_req.price_eth where id = v_req.user_id;
      insert into public.transactions (user_id, type, amount_eth, status, meta)
      values (v_req.user_id, 'refund', v_req.price_eth, 'completed', jsonb_build_object('source', 'blue_tick'));
    end if;
    update public.blue_tick_requests
    set status = 'rejected', admin_note = v_note, reviewed_by = v_admin.id, reviewed_at = now()
    where id = v_req.id;
    insert into public.notifications (user_id, title, message)
    values (
      v_req.user_id,
      'Blue tick request declined',
      'Your blue tick request was declined.'
      || case when v_req.price_eth > 0 then ' ' || v_req.price_eth || ' ETH was refunded to your balance.' else '' end
      || case when v_note is not null then ' Note: ' || v_note else '' end
    );
  end if;
end;
$$;
