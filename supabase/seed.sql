do $$
declare
  v_owner uuid;
  v_col1 uuid;
  v_col2 uuid;
  v_col3 uuid;
begin
  select id into v_owner from public.profiles order by created_at limit 1;
  if v_owner is null then
    raise notice 'No profile yet. Sign up on the site first, then run this seed again.';
    return;
  end if;

  insert into public.collections (owner_id, name, slug)
  values (v_owner, 'Digital Dreams', 'digital-dreams')
  on conflict (slug) do update set name = excluded.name
  returning id into v_col1;

  insert into public.collections (owner_id, name, slug)
  values (v_owner, 'Mythical Legends', 'mythical-legends')
  on conflict (slug) do update set name = excluded.name
  returning id into v_col2;

  insert into public.collections (owner_id, name, slug)
  values (v_owner, 'Badass Monsters', 'badass-monsters')
  on conflict (slug) do update set name = excluded.name
  returning id into v_col3;

  insert into public.nfts (owner_id, creator_id, collection_id, title, description, category, rarity, price_eth)
  values
    (v_owner, v_owner, v_col1, 'Little Fox', 'A curious fox in a dreamscape.', 'art', 'Rare', 3.0),
    (v_owner, v_owner, v_col1, 'Owls', 'Night watchers of the digital forest.', 'art', 'Uncommon', 2.0),
    (v_owner, v_owner, v_col1, 'Little Squirrel', 'Collecting bytes for winter.', 'art', 'Epic', 3.0),
    (v_owner, v_owner, v_col2, 'Loch Ness Encounter', 'The legend surfaces.', 'collectibles', 'Legendary', 2.7),
    (v_owner, v_owner, v_col2, 'Dino Valley', 'Prehistoric world #001.', 'collectibles', 'Rare', 2.8),
    (v_owner, v_owner, v_col3, 'The Vampire Tiger', 'Badass Monsters #001.', 'art', 'Mythic', 2.8),
    (v_owner, v_owner, v_col3, 'Swamp Werewolf', 'Badass Monsters #002.', 'art', 'Epic', 2.8),
    (v_owner, v_owner, null, 'Neon Genesis', 'Synthwave visual study.', 'music', 'Common', 1.5),
    (v_owner, v_owner, null, 'Golden Hour', 'Photography drop.', 'photography', 'Uncommon', 0.8),
    (v_owner, v_owner, null, 'Pixel Hero', 'Retro collectible.', 'memes', 'Rare', 0.5);
end $$;
