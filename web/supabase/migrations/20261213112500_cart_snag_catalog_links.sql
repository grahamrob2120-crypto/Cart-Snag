create table if not exists public.cart_snag_catalog_links(
  url text primary key check(url like 'https://www.walmart.ca/en/ip/%'),
  name text not null,
  checked_at timestamptz not null default now()
);
alter table public.cart_snag_catalog_links enable row level security;
revoke all on public.cart_snag_catalog_links from anon, authenticated, public;
grant select on public.cart_snag_catalog_links to service_role;
