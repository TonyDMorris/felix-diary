-- Move blocks.type off the block_type enum so we can introduce new types
-- (starting with 'wyr' / would-you-rather) without needing an out-of-tx
-- ALTER TYPE ADD VALUE. Validation of allowed types lives in the Go handler.
alter table blocks alter column type type text using type::text;
drop type block_type;

-- Per-vote rows. No server-side dedupe; the client locks per-browser via
-- localStorage. Cascade deletes on block removal so polls clean up themselves.
create table wyr_votes (
  id          uuid primary key default gen_random_uuid(),
  block_id    uuid not null references blocks(id) on delete cascade,
  choice      text not null check (choice in ('a', 'b')),
  created_at  timestamptz not null default now()
);
create index wyr_votes_block_idx on wyr_votes (block_id);
