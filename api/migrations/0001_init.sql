create extension if not exists pgcrypto;

create type block_type as enum ('text', 'image', 'video', 'audio');

create table media (
  id            uuid primary key default gen_random_uuid(),
  r2_key        text not null unique,
  mime          text not null,
  size_bytes    bigint,
  width         int,
  height        int,
  duration_ms   int,
  status        text not null default 'pending',
  created_at    timestamptz not null default now()
);

create table pages (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  title            text not null default '',
  title_style      jsonb not null default '{}'::jsonb,
  background_color text not null default '#FFF8E7',
  theme_override   text,
  position         int not null default 0,
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index pages_published_idx on pages (published_at desc) where published_at is not null;

create table blocks (
  id          uuid primary key default gen_random_uuid(),
  page_id     uuid not null references pages(id) on delete cascade,
  type        block_type not null,
  position    int not null,
  payload     jsonb not null default '{}'::jsonb,
  media_id    uuid references media(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index blocks_page_pos_idx on blocks (page_id, position);

create table site_settings (
  id          int primary key default 1,
  theme       text not null default 'storybook',
  site_title  text not null default 'My Diary',
  updated_at  timestamptz not null default now(),
  constraint singleton check (id = 1)
);
insert into site_settings (id) values (1) on conflict do nothing;
