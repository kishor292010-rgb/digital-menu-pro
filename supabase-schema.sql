-- DIGITAL MENU PRO: run this entire file in Supabase SQL Editor.
-- This schema isolates every restaurant's data with Row Level Security (RLS).

create extension if not exists pgcrypto;

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  tagline text default 'A taste worth remembering',
  description text,
  address text,
  whatsapp text,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.restaurant_members (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','manager')),
  created_at timestamptz not null default now(),
  primary key (restaurant_id,user_id),
  unique (user_id) -- this starter kit assigns one restaurant per owner account
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (restaurant_id,name)
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  description text,
  price numeric(10,2) not null check (price >= 0),
  category text not null default 'Main Course',
  food_type text not null default 'veg' check (food_type in ('veg','nonveg')),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists menu_items_restaurant_idx on public.menu_items(restaurant_id);
create index if not exists restaurant_members_user_idx on public.restaurant_members(user_id);

create or replace function public.is_restaurant_member(target_restaurant uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.restaurant_members
    where restaurant_id = target_restaurant and user_id = (select auth.uid())
  );
$$;

create or replace function public.is_restaurant_owner(target_restaurant uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.restaurant_members
    where restaurant_id = target_restaurant and user_id = (select auth.uid()) and role in ('owner','manager')
  );
$$;

alter table public.restaurants enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;

-- Public can read active restaurant profile. Only assigned restaurant members can edit it.
drop policy if exists "Public reads active restaurants" on public.restaurants;
create policy "Public reads active restaurants" on public.restaurants for select using (is_active = true or public.is_restaurant_member(id));
drop policy if exists "Members update own restaurant" on public.restaurants;
create policy "Members update own restaurant" on public.restaurants for update to authenticated using (public.is_restaurant_owner(id)) with check (public.is_restaurant_owner(id));

-- A user can see their own membership; do not allow owners to grant themselves membership.
drop policy if exists "Users read own membership" on public.restaurant_members;
create policy "Users read own membership" on public.restaurant_members for select to authenticated using (user_id = (select auth.uid()));

-- Public menu reads only available items from active restaurants.
drop policy if exists "Public reads available menu items" on public.menu_items;
create policy "Public reads available menu items" on public.menu_items for select using (
  is_available = true and exists(select 1 from public.restaurants r where r.id=restaurant_id and r.is_active=true)
  or public.is_restaurant_member(restaurant_id)
);
drop policy if exists "Members insert own menu items" on public.menu_items;
create policy "Members insert own menu items" on public.menu_items for insert to authenticated with check (public.is_restaurant_owner(restaurant_id));
drop policy if exists "Members update own menu items" on public.menu_items;
create policy "Members update own menu items" on public.menu_items for update to authenticated using (public.is_restaurant_owner(restaurant_id)) with check (public.is_restaurant_owner(restaurant_id));
drop policy if exists "Members delete own menu items" on public.menu_items;
create policy "Members delete own menu items" on public.menu_items for delete to authenticated using (public.is_restaurant_owner(restaurant_id));

drop policy if exists "Public reads categories" on public.categories;
create policy "Public reads categories" on public.categories for select using (
  exists(select 1 from public.restaurants r where r.id=restaurant_id and r.is_active=true)
  or public.is_restaurant_member(restaurant_id)
);
drop policy if exists "Members manage categories" on public.categories;
create policy "Members manage categories" on public.categories for all to authenticated
using (public.is_restaurant_owner(restaurant_id)) with check (public.is_restaurant_owner(restaurant_id));

-- IMPORTANT: create restaurant and owner membership from the Supabase SQL Editor (trusted admin area),
-- never expose a service_role key in config.js or browser code.
