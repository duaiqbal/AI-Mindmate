-- Allow anonymous (unauthenticated) users to read active crisis resources.
-- The crisis_resources table is assumed to exist from a prior migration.
-- No RLS changes are made to any user-owned table; this policy is intentionally
-- public: anyone must be able to read helpline numbers without signing in.

create policy crisis_resources_anon_select on public.crisis_resources
  for select
  to anon
  using (is_active = true);
