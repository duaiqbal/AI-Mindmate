-- Phase B task 4: store the dialogue act and the full provenance (versions
-- only; no message text, no keys) with each analysis row.
-- Existing RLS policies on public.analyses are unchanged.
alter table public.analyses add column provenance jsonb;
alter table public.analyses add column dialogue_act text;
