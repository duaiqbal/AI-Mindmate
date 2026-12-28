-- Phase C task 3.1: reasoning trace, evidence items and insight corrections.
-- evidence_items holds derived data only (topics, emotion distribution, day);
-- it never stores message text. Existing RLS policies are unchanged.
begin;

alter table public.analyses add column reasoning_trace jsonb;

create table public.evidence_items (
    id                 uuid primary key default gen_random_uuid(),
    user_id            uuid not null references auth.users (id) on delete cascade,
    message_id         uuid not null references public.messages (id) on delete cascade,
    day                date not null,
    language           text check (language in ('en', 'roman_ur')),
    topics             text[] not null default '{}',
    emotion_probs      jsonb,
    topic_cues_version text not null,
    model_version      text,
    created_at         timestamptz not null default now(),
    unique (message_id)
);
create index evidence_items_user_day on public.evidence_items (user_id, day);

create table public.insight_corrections (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null references auth.users (id) on delete cascade,
    insight_key text not null check (insight_key ~ '^[a-z_]+:[a-z_]+$'),
    status      text not null check (status in ('rejected')),
    created_at  timestamptz not null default now(),
    unique (user_id, insight_key)
);

alter table public.evidence_items      enable row level security;
alter table public.insight_corrections enable row level security;

-- evidence_items
create policy evidence_items_select on public.evidence_items
    for select using (auth.uid() = user_id);
create policy evidence_items_insert on public.evidence_items
    for insert with check (auth.uid() = user_id);
create policy evidence_items_update on public.evidence_items
    for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy evidence_items_delete on public.evidence_items
    for delete using (auth.uid() = user_id);

-- insight_corrections
create policy insight_corrections_select on public.insight_corrections
    for select using (auth.uid() = user_id);
create policy insight_corrections_insert on public.insight_corrections
    for insert with check (auth.uid() = user_id);
create policy insight_corrections_update on public.insight_corrections
    for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy insight_corrections_delete on public.insight_corrections
    for delete using (auth.uid() = user_id);

commit;
