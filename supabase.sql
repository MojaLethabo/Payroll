-- Run once in the Supabase SQL editor.
create table if not exists app_state (
  id int primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table app_state enable row level security; -- no policies: only the server's service role key can read or write
