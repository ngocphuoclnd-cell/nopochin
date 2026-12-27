-- The browser has no access to quota tables. Provision one SHA-256 digest
-- in the private config for the server-only AI_QUOTA_SECRET after migrating.
create schema if not exists nopochin_private;
revoke all on schema nopochin_private from public, anon, authenticated;

create table nopochin_private.ai_quota_config (
  singleton boolean primary key default true check (singleton),
  key_hash bytea not null check (octet_length(key_hash) = 32)
);
create table nopochin_private.ai_daily_quota (
  day date not null,
  actor text not null,
  reservations uuid[] not null default '{}',
  primary key (day, actor)
);
alter table nopochin_private.ai_quota_config enable row level security;
alter table nopochin_private.ai_daily_quota enable row level security;
revoke all on nopochin_private.ai_quota_config, nopochin_private.ai_daily_quota
  from public, anon, authenticated;

-- Return remaining requests, or -1 when full. Per-request IDs make retries
-- and refunds idempotent, including simultaneous requests on different workers.
create function public.nopochin_ai_quota(
  p_actor text, p_day date, p_ticket uuid, p_refund boolean
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  max_calls integer;
  used integer;
  supplied text := current_setting('request.headers', true)::jsonb ->> 'x-nopochin-quota';
begin
  if supplied is null or not exists (
    select 1 from nopochin_private.ai_quota_config
    where key_hash = sha256(convert_to(supplied, 'UTF8'))
  ) then
    raise insufficient_privilege using message = 'Quota service unavailable';
  end if;
  if p_actor is null or p_actor !~ '^(ip|u):[0-9a-f]{64}$' or p_ticket is null or
     p_day is null or p_day <> today or p_refund is null then
    raise invalid_parameter_value using message = 'Invalid quota request';
  end if;
  max_calls := case when p_actor like 'u:%' then 30 else 6 end;
  if p_refund then
    update nopochin_private.ai_daily_quota
    set reservations = array_remove(reservations, p_ticket)
    where day = p_day and actor = p_actor
    returning cardinality(reservations) into used;
    return max_calls - coalesce(used, 0);
  end if;

  delete from nopochin_private.ai_daily_quota where day < today;
  insert into nopochin_private.ai_daily_quota as q(day, actor, reservations)
  values (p_day, p_actor, array[p_ticket])
  on conflict (day, actor) do update set reservations =
    case when p_ticket = any(q.reservations) then q.reservations
         else array_append(q.reservations, p_ticket) end
    where cardinality(q.reservations) < max_calls or p_ticket = any(q.reservations)
  returning cardinality(reservations) into used;
  return coalesce(max_calls - used, -1);
end;
$$;
revoke all on function public.nopochin_ai_quota(text, date, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.nopochin_ai_quota(text, date, uuid, boolean) to anon;
