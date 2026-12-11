-- New Year Draw: tell Android app users once when a new APK is published.
-- notify {kind:'release'} reads the latest GitHub release itself; this only lets the first call per new version through.
create table if not exists exchange.app_release (
  id      int primary key default 1 check (id = 1),
  version text not null
);
alter table exchange.app_release enable row level security;
revoke all on exchange.app_release from public, anon, authenticated;
insert into exchange.app_release(id, version) values (1, '1.0.7') on conflict (id) do nothing;

create or replace function public.ny_internal_release_claim(p_version text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cur text;
begin
  if coalesce(p_version,'') !~ '^\d+\.\d+\.\d+$' then return null; end if;
  select version into cur from exchange.app_release where id = 1 for update;
  if cur is not null and string_to_array(p_version,'.')::int[] <= string_to_array(cur,'.')::int[] then return null; end if;
  insert into exchange.app_release(id, version) values (1, p_version) on conflict (id) do update set version = excluded.version;
  return jsonb_build_object('fcm', coalesce((select jsonb_agg(token) from exchange.push_fcm), '[]'::jsonb));
end $$;

revoke all on function public.ny_internal_release_claim(text) from public, anon, authenticated;
grant execute on function public.ny_internal_release_claim(text) to service_role;
