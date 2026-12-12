-- Imitation minimale de l'environnement Supabase, pour tester les migrations
-- sur un Postgres local sans Docker. Ne pas appliquer sur le vrai projet.

create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

create publication supabase_realtime;

-- Comme les projets Supabase récents : accès au schéma public, mais aucun droit
-- par défaut sur les tables. Chaque migration doit donner ses droits explicitement.
grant usage on schema public to anon, authenticated;
