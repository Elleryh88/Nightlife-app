-- Just enough of Supabase to test on a plain Postgres.
do $$ begin create role anon; create role authenticated; exception when duplicate_object then null; end $$;
create schema auth; create schema extensions; create extension pgcrypto schema extensions;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
