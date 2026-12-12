-- Tests des articles (codes-barres), exécutés par scripts/tester_schema.sh après tests_etape1.sql.
-- Autonome : crée ses propres utilisateurs et foyers.

\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

reset role;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000d1'),
  ('00000000-0000-0000-0000-0000000000d2');

create schema if not exists test;
grant usage on schema test to anon, authenticated;
create or replace function test.ok(cond boolean, label text) returns void
language plpgsql as $$
begin
  if not cond then
    raise exception 'ÉCHEC : %', label;
  end if;
  raise notice 'OK %', label;
end;
$$;
grant execute on function test.ok(boolean, text) to anon, authenticated;

select test.ok((select count(*) from public.items where household_id is null) = 33,
  'articles : 33 articles communs tirés du reçu Maxi');
select test.ok(not exists (select 1 from public.items where gtin !~ '^[0-9]{14}$'),
  'articles : codes normalisés à 14 chiffres');

set role authenticated;

-- Dora : foyer A ; Élie : foyer B.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
select public.create_household('Foyer A', 'Dora') as ha \gset
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
select public.create_household('Foyer B', 'Élie') as hb \gset
insert into public.generic_products (household_id, name, category_id)
select :'hb', 'Produit secret de B', id from public.categories where slug = 'alimentation'
returning id as produit_b \gset

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
select test.ok((select count(*) from public.items) = 33, 'articles : un membre voit les articles communs');
select id as riz from public.generic_products where name = 'Riz' and household_id is null \gset

insert into public.items (household_id, gtin, generic_product_id, name, format_quantity, format_unit)
values (:'ha', '00012345678905', :'riz', 'Riz basmati', 2, 'kg');
select test.ok((select created_by from public.items where gtin = '00012345678905')
  = '00000000-0000-0000-0000-0000000000d1', 'articles : created_by rempli automatiquement');

-- Un foyer peut remplacer un article commun par le sien (même code).
insert into public.items (household_id, gtin, generic_product_id)
select :'ha', '00057197306101', id from public.generic_products where name = 'Pâtes' and household_id is null;
select test.ok((select count(*) from public.items where gtin = '00057197306101') = 2,
  'articles : un foyer peut avoir son propre article pour un code commun');

do $$ begin
  insert into public.items (household_id, gtin, generic_product_id)
  select household_id, '00012345678905', generic_product_id from public.items where gtin = '00012345678905';
  raise exception 'ÉCHEC : même code deux fois dans un foyer';
exception when unique_violation then
  raise notice 'OK articles : un code une seule fois par foyer';
end $$;

do $$ begin
  insert into public.items (household_id, gtin, generic_product_id)
  select null, '00099999999997', id from public.generic_products where name = 'Riz' and household_id is null;
  raise exception 'ÉCHEC : un membre a ajouté un article commun';
exception when insufficient_privilege then
  raise notice 'OK articles : un membre ne peut pas ajouter d''article commun';
end $$;

update public.items set name = 'Piraté' where household_id is null;
select test.ok(not exists (select 1 from public.items where name = 'Piraté'),
  'articles : un membre ne peut pas modifier un article commun');
delete from public.items where household_id is null;
select test.ok((select count(*) from public.items where household_id is null) = 33,
  'articles : un membre ne peut pas supprimer un article commun');

do $$ begin
  insert into public.items (household_id, gtin, generic_product_id)
  values ((select household_id from public.household_members where user_id = auth.uid()),
          '00011111111117', (select id from public.generic_products where name = 'Produit secret de B'));
  raise exception 'ÉCHEC : article lié à un produit d''un autre foyer';
exception when check_violation then
  raise notice 'OK articles : impossible de lier un produit d''un autre foyer';
end $$;

do $$ begin
  insert into public.items (household_id, gtin, generic_product_id)
  select household_id, '123', generic_product_id from public.items where gtin = '00012345678905';
  raise exception 'ÉCHEC : code mal formé accepté';
exception when check_violation then
  raise notice 'OK articles : code mal formé refusé';
end $$;

do $$ begin
  insert into public.items (household_id, gtin, generic_product_id, format_quantity)
  select household_id, '00022222222224', generic_product_id, 3 from public.items where gtin = '00012345678905';
  raise exception 'ÉCHEC : quantité de format sans unité';
exception when check_violation then
  raise notice 'OK articles : un format demande quantité et unité';
end $$;

-- Élie ne voit pas les articles du foyer A.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
select test.ok(not exists (select 1 from public.items where gtin = '00012345678905'),
  'articles : un autre foyer ne voit pas les articles du foyer');
delete from public.items where gtin = '00012345678905';
reset role;
select test.ok(exists (select 1 from public.items where gtin = '00012345678905'),
  'articles : un autre foyer ne peut pas supprimer les articles du foyer');

set role anon;
do $$ begin
  perform 1 from public.items;
  raise exception 'ÉCHEC : un visiteur non connecté lit les articles';
exception when insufficient_privilege then
  raise notice 'OK articles : un visiteur non connecté n''y a pas accès';
end $$;

reset role;
\echo 'Tous les tests des articles sont passés.'
