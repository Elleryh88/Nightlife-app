-- Everything lives in "private", which the internet can't reach. Phones can only
-- call the functions in "public" at the bottom, and each one works out who is asking.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table private.settings (only_row boolean primary key default true check (only_row), report_anywhere boolean not null default false);
insert into private.settings default values;

create table private.venues (id text primary key, region text not null check (region in ('bne', 'gc', 'sc')), lat double precision not null, lng double precision not null);
create table private.profiles (id uuid primary key references auth.users on delete cascade, name text not null check (char_length(name) between 1 and 24), created_at timestamptz not null default now());
-- Door staff. Rows are added by hand until venues can sign up.
create table private.venue_staff (user_id uuid references private.profiles on delete cascade, venue_id text references private.venues on delete cascade, primary key (user_id, venue_id));

-- One row per person per venue: a new tap replaces the old one.
create table private.reports (user_id uuid references private.profiles on delete cascade, venue_id text references private.venues on delete cascade, level smallint not null check (level between 1 and 4), at timestamptz not null default now(), primary key (user_id, venue_id));
create index on private.reports (venue_id);
create index on private.reports (at);
-- Which venue a phone is in. Never the exact spot.
create table private.presence (user_id uuid primary key references private.profiles on delete cascade, venue_id text not null references private.venues on delete cascade, at timestamptz not null default now());
create index on private.presence (venue_id);

create table private.friends (a uuid references private.profiles on delete cascade, b uuid references private.profiles on delete cascade, primary key (a, b), check (a < b));
create index on private.friends (b);
create table private.friend_requests (from_id uuid references private.profiles on delete cascade, to_id uuid references private.profiles on delete cascade, primary key (from_id, to_id), check (from_id <> to_id));
create index on private.friend_requests (to_id);
create table private.friend_codes (user_id uuid primary key references private.profiles on delete cascade, code text not null unique, expires_at timestamptz not null);
create table private.hidden (user_id uuid references private.profiles on delete cascade, from_id uuid references private.profiles on delete cascade, primary key (user_id, from_id));
create index on private.hidden (from_id);
create table private.blocks (user_id uuid references private.profiles on delete cascade, blocked_id uuid references private.profiles on delete cascade, primary key (user_id, blocked_id));
create index on private.blocks (blocked_id);
-- The exact spot friends see. Turning live off deletes the row.
create table private.live (user_id uuid primary key references private.profiles on delete cascade, span text not null check (span in ('hour', 'three', 'tonight', 'always')), since timestamptz not null default now(), until timestamptz, lat double precision, lng double precision, at timestamptz);

create table private.promos (id uuid primary key default gen_random_uuid(), slot text not null check (slot in ('list', 'map')), region text check (region in ('bne', 'gc', 'sc')), title text not null, line text not null, venue_id text references private.venues on delete cascade, starts timestamptz not null, ends timestamptz not null);
create index on private.promos (venue_id);
create table private.listings (id uuid primary key default gen_random_uuid(), venue_id text not null references private.venues on delete cascade, venue_name text not null, kind text not null check (kind in ('event', 'entry', 'food')), title text not null, detail text not null, starts timestamptz not null, ends timestamptz not null, promoted boolean not null default false);
create index on private.listings (venue_id);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'private' loop execute format('alter table private.%I enable row level security', t); end loop;
end $$;

-- Helpers -------------------------------------------------------------------

create function private.uid() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (select 1 from private.profiles where id = u) then raise exception 'not signed up' using errcode = '28000'; end if;
  return u;
end $$;
create function private.ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$ select (extract(epoch from t) * 1000)::bigint $$;
create function private.metres(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) returns double precision language sql immutable set search_path = '' as $$
  select sqrt(power((lng2 - lng1) * cos(radians((lat1 + lat2) / 2)), 2) + power(lat2 - lat1, 2)) * radians(1) * 6371000 $$;
create function private.good_spot(lat double precision, lng double precision, accuracy double precision) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(lat between -90 and 90 and lng between -180 and 180 and accuracy between 0 and 100, false) $$;
-- The same rule as atVenue in mobile/src/lib/reports.ts.
create function private.reach(accuracy double precision) returns double precision language sql immutable set search_path = '' as $$ select 60 + least(accuracy, 50) $$;
-- The middle answer, with newer ones weighing more. The same rule as middle() in mobile/src/lib/reports.ts.
create function private.middle(levels smallint[], weights double precision[]) returns smallint language sql immutable set search_path = '' as $$
  select min(level) from (select level, sum(weight) over (order by level) as sofar, sum(weight) over () as total from unnest(levels, weights) as x(level, weight)) s where sofar >= total / 2 $$;

-- Crowds --------------------------------------------------------------------

create function private.levels() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.uid();
  return (
    with taps as (
      select r.venue_id, r.level, r.at, s.user_id is null as customer, 1 - 0.75 * greatest(0, extract(epoch from now() - r.at)) / 2700 as weight
      from private.reports r left join private.venue_staff s on s.user_id = r.user_id and s.venue_id = r.venue_id
      where r.at > now() - interval '45 minutes'
    ), sided as (select *, bool_or(customer) over (partition by venue_id) as has_customer from taps),
    -- A venue's own taps count only until a customer reports.
    counted as (select * from sided where customer or not has_customer),
    middles as (
      select venue_id, bool_or(customer) as customers, count(*) filter (where customer and level = 4) as packed,
        private.middle(array_agg(level), array_agg(weight)) as level,
        private.middle(array_agg(level) filter (where at > now() - interval '15 minutes'), array_agg(weight) filter (where at > now() - interval '15 minutes')) as fresh,
        private.middle(array_agg(level) filter (where at <= now() - interval '15 minutes'), array_agg(weight) filter (where at <= now() - interval '15 minutes')) as older
      from counted group by venue_id
    ), said as (
      select m.venue_id, case when m.level = 4 and m.packed < 2 then 3 else m.level end as level, sign(m.fresh - m.older)::int as trend,
        (select max(c.at) from counted c where c.venue_id = m.venue_id and c.level = m.level) as at, case when m.customers then 'report' else 'venue' end as source
      from middles m
    ), phones as (
      -- Fewer than 20 phones is never shown, not even as "quiet".
      select venue_id, case when count(*) >= 80 then 4 when count(*) >= 40 then 3 else 2 end as level, null::int as trend, max(at) as at, 'live' as source
      from private.presence where at > now() - interval '10 minutes' group by venue_id having count(*) >= 20
    ), best as (
      select distinct on (venue_id) * from (select * from said union all select * from phones) x
      order by venue_id, case source when 'report' then 0 when 'live' then 1 else 2 end
    )
    select coalesce(jsonb_agg(jsonb_build_object('venueId', venue_id, 'level', level, 'trend', trend, 'updatedAt', private.ms(at), 'source', source)), '[]') from best);
end $$;

create function private.report(venue text, level int, lat double precision, lng double precision, accuracy double precision) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); v private.venues;
begin
  select * into v from private.venues where id = venue;
  if v.id is null then raise exception 'unknown venue'; end if;
  if not (select report_anywhere from private.settings) and not (private.good_spot(lat, lng, accuracy) and private.metres(lat, lng, v.lat, v.lng) <= private.reach(accuracy)) then raise exception 'not at the venue'; end if;
  insert into private.reports as r (user_id, venue_id, level) values (u, venue, report.level) on conflict (user_id, venue_id) do update set level = excluded.level, at = now();
end $$;

create function private.count_me(lat double precision, lng double precision, accuracy double precision) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); v text;
begin
  if private.good_spot(lat, lng, accuracy) then
    select id into v from (select x.id, private.metres(count_me.lat, count_me.lng, x.lat, x.lng) as away from private.venues x) d where away <= private.reach(accuracy) order by away limit 1;
  end if;
  if v is null then delete from private.presence where user_id = u;
  else insert into private.presence (user_id, venue_id) values (u, v) on conflict (user_id) do update set venue_id = excluded.venue_id, at = now(); end if;
end $$;

-- People --------------------------------------------------------------------

create function private.me() returns text language sql stable security definer set search_path = '' as $$ select name from private.profiles where id = auth.uid() $$;
create function private.sign_up(name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  insert into private.profiles (id, name) values (auth.uid(), trim(sign_up.name)) on conflict (id) do update set name = excluded.name;
end $$;
-- Removes the account itself. Every other table follows it.
create function private.delete_account() returns void language sql security definer set search_path = '' as $$ delete from auth.users where id = auth.uid() $$;

create function private.are_friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.friends where a = least(x, y) and b = greatest(x, y)) $$;

create function private.circle() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  return jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'hiddenFrom', mine.user_id is not null, 'live', l.user_id is not null, 'until', private.ms(l.until),
        'position', case when l.at is not null then jsonb_build_object('lat', l.lat, 'lng', l.lng, 'at', private.ms(l.at)) end) order by p.name), '[]')
      from private.friends f join private.profiles p on p.id = case when f.a = u then f.b else f.a end
      left join private.hidden mine on mine.user_id = u and mine.from_id = p.id
      -- Someone who hides from you looks exactly like someone who isn't live.
      left join private.live l on l.user_id = p.id and (l.until is null or l.until > now()) and not exists (select 1 from private.hidden h where h.user_id = p.id and h.from_id = u)
      where u in (f.a, f.b)),
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name), '[]') from private.friend_requests r join private.profiles p on p.id = r.from_id where r.to_id = u),
    'blocked', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name), '[]') from private.blocks b join private.profiles p on p.id = b.blocked_id where b.user_id = u));
end $$;

create function private.my_live() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l private.live;
begin
  select * into l from private.live where user_id = private.uid() and (until is null or until > now());
  return jsonb_build_object('on', l.user_id is not null, 'span', coalesce(l.span, 'tonight'), 'until', private.ms(l.until), 'since', private.ms(l.since));
end $$;
create function private.go_live(span text, until timestamptz) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (span = 'always') <> (until is null) or until <= now() or until > now() + interval '25 hours' then raise exception 'bad end time'; end if;
  insert into private.live (user_id, span, until) values (private.uid(), go_live.span, go_live.until) on conflict (user_id) do update set span = excluded.span, until = excluded.until, since = now();
end $$;
create function private.stop_live() returns void language sql security definer set search_path = '' as $$ delete from private.live where user_id = private.uid() $$;
create function private.share_position(lat double precision, lng double precision) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.good_spot(lat, lng, 0) then raise exception 'bad spot'; end if;
  update private.live l set lat = share_position.lat, lng = share_position.lng, at = now() where l.user_id = private.uid() and (l.until is null or l.until > now());
end $$;

create function private.set_hidden(friend uuid, hide boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  if hide and private.are_friends(u, friend) then insert into private.hidden values (u, friend) on conflict do nothing;
  else delete from private.hidden where user_id = u and from_id = friend; end if;
end $$;
create function private.respond(person uuid, accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  delete from private.friend_requests where from_id = person and to_id = u;
  if found and accept then
    delete from private.friend_requests where from_id = u and to_id = person;
    insert into private.friends values (least(u, person), greatest(u, person)) on conflict do nothing;
  end if;
end $$;
create function private.block(person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  -- Only someone you have dealt with, so ids can't be used to look up names.
  if not private.are_friends(u, person) and not exists (select 1 from private.friend_requests where from_id = person and to_id = u) then return; end if;
  delete from private.friends where a = least(u, person) and b = greatest(u, person);
  delete from private.friend_requests where (from_id = person and to_id = u) or (from_id = u and to_id = person);
  delete from private.hidden where (user_id = u and from_id = person) or (user_id = person and from_id = u);
  insert into private.blocks values (u, person) on conflict do nothing;
end $$;
create function private.unblock(person uuid) returns void language sql security definer set search_path = '' as $$ delete from private.blocks where user_id = private.uid() and blocked_id = person $$;

create function private.new_code() returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; raw bytea := extensions.gen_random_bytes(8); c text := '';
begin
  for i in 0..7 loop c := c || substr(letters, get_byte(raw, i) % 32 + 1, 1); end loop;
  insert into private.friend_codes values (u, c, now() + interval '10 minutes') on conflict (user_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return c;
end $$;
create function private.add_by_code(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); other private.profiles; c text := upper(regexp_replace(coalesce(add_by_code.code, ''), '\s', '', 'g'));
begin
  if c = '' then return jsonb_build_object('ok', false, 'reason', 'Enter a code first.'); end if;
  select p.* into other from private.friend_codes f join private.profiles p on p.id = f.user_id where f.code = c and f.expires_at > now();
  if other.id = u then return jsonb_build_object('ok', false, 'reason', 'That''s your own code. Ask your friend for theirs.'); end if;
  -- A blocked person gets the same answer as a wrong code, so nobody is told they are blocked.
  if other.id is null or exists (select 1 from private.blocks b where (b.user_id = other.id and b.blocked_id = u) or (b.user_id = u and b.blocked_id = other.id)) then
    return jsonb_build_object('ok', false, 'reason', 'That code didn''t work. Codes last 10 minutes and work once, so ask for a new one.'); end if;
  if private.are_friends(u, other.id) then return jsonb_build_object('ok', false, 'reason', 'You''re already friends with ' || other.name || '.'); end if;
  delete from private.friend_codes where user_id = other.id;
  insert into private.friend_requests values (u, other.id) on conflict do nothing;
  return jsonb_build_object('ok', true, 'name', other.name);
end $$;

-- Ads and events ------------------------------------------------------------

create function private.promos() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'slot', slot, 'region', region, 'title', title, 'line', line, 'venueId', venue_id)), '[]') from private.promos where now() between starts and ends $$;
create function private.listings() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'region', v.region, 'venueId', l.venue_id, 'venueName', l.venue_name, 'kind', l.kind, 'title', l.title, 'detail', l.detail, 'starts', private.ms(l.starts), 'ends', private.ms(l.ends), 'promoted', l.promoted)), '[]')
  from private.listings l join private.venues v on v.id = l.venue_id where l.ends > now() and l.starts < now() + interval '1 day' $$;
create function private.rules() returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('reportAnywhere', report_anywhere) from private.settings $$;

-- 6 am in Queensland: nothing about last night's crowds is kept.
create function private.morning() returns void language sql security definer set search_path = '' as $$
  delete from private.reports; delete from private.presence;
  delete from private.friend_codes where expires_at < now(); delete from private.live where until < now() $$;

-- What a phone may call -----------------------------------------------------

create function public.levels() returns jsonb language sql stable set search_path = '' as $$ select private.levels() $$;
create function public.report(venue text, level int, lat double precision, lng double precision, accuracy double precision) returns void language sql set search_path = '' as $$ select private.report(venue, level, lat, lng, accuracy) $$;
create function public.count_me(lat double precision, lng double precision, accuracy double precision) returns void language sql set search_path = '' as $$ select private.count_me(lat, lng, accuracy) $$;
create function public.me() returns text language sql stable set search_path = '' as $$ select private.me() $$;
create function public.sign_up(name text) returns void language sql set search_path = '' as $$ select private.sign_up(name) $$;
create function public.delete_account() returns void language sql set search_path = '' as $$ select private.delete_account() $$;
create function public.circle() returns jsonb language sql stable set search_path = '' as $$ select private.circle() $$;
create function public.my_live() returns jsonb language sql stable set search_path = '' as $$ select private.my_live() $$;
create function public.go_live(span text, until timestamptz) returns void language sql set search_path = '' as $$ select private.go_live(span, until) $$;
create function public.stop_live() returns void language sql set search_path = '' as $$ select private.stop_live() $$;
create function public.share_position(lat double precision, lng double precision) returns void language sql set search_path = '' as $$ select private.share_position(lat, lng) $$;
create function public.set_hidden(friend uuid, hide boolean) returns void language sql set search_path = '' as $$ select private.set_hidden(friend, hide) $$;
create function public.respond(person uuid, accept boolean) returns void language sql set search_path = '' as $$ select private.respond(person, accept) $$;
create function public.block(person uuid) returns void language sql set search_path = '' as $$ select private.block(person) $$;
create function public.unblock(person uuid) returns void language sql set search_path = '' as $$ select private.unblock(person) $$;
create function public.new_code() returns text language sql set search_path = '' as $$ select private.new_code() $$;
create function public.add_by_code(code text) returns jsonb language sql set search_path = '' as $$ select private.add_by_code(code) $$;
create function public.promos() returns jsonb language sql stable set search_path = '' as $$ select private.promos() $$;
create function public.listings() returns jsonb language sql stable set search_path = '' as $$ select private.listings() $$;
create function public.rules() returns jsonb language sql stable set search_path = '' as $$ select private.rules() $$;

-- Signed-in phones only, and only the functions that have a public twin.
revoke execute on all functions in schema private, public from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.proname, p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace
      and exists (select 1 from pg_proc q where q.pronamespace = 'private'::regnamespace and q.proname = p.proname) loop
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
  for f in select q.oid::regprocedure as sig from pg_proc q where q.pronamespace = 'private'::regnamespace
      and exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = q.proname) loop
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
