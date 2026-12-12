-- Tests du schéma de l'étape 1, exécutés par scripts/tester_schema.sh.
-- Chaque vérification affiche « OK … » ; la première erreur arrête le script.

\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

-- Utilisateurs de test : Alice et Bob (même foyer), Carole (autre foyer).
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');

create schema test;
grant usage on schema test to anon, authenticated;
create function test.ok(cond boolean, label text) returns void
language plpgsql as $$
begin
  if not cond then
    raise exception 'ÉCHEC : %', label;
  end if;
  raise notice 'OK %', label;
end;
$$;
grant execute on function test.ok(boolean, text) to anon, authenticated;

set role authenticated;

-- ---------------------------------------------------------------- Foyers
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.create_household('Maison', 'Anjah') as h1 \gset
select test.ok((select count(*) from public.locations where household_id = :'h1') = 4,
  'création du foyer : 4 emplacements de base');
select test.ok((select role from public.household_members where household_id = :'h1') = 'admin',
  'le créateur est administrateur');
select public.create_invitation(:'h1') as code \gset
select set_config('test.code', :'code', false) \g /dev/null

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select test.ok(public.join_household(lower(substr(:'code', 1, 5) || '-' || substr(:'code', 6)), 'Bob') = :'h1',
  'invitation acceptée (code en minuscules avec tiret)');
select test.ok((select count(*) from public.household_members where household_id = :'h1') = 2,
  'Bob voit les 2 membres du foyer');

do $$ begin
  perform public.create_invitation((select household_id from public.household_members limit 1));
  raise exception 'ÉCHEC : un membre a créé une invitation';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK un simple membre ne peut pas inviter (%)', sqlerrm;
end $$;

do $$ begin
  update public.household_members set role = 'admin' where user_id = auth.uid();
  raise exception 'ÉCHEC : un membre s''est donné le rôle admin';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK un membre ne peut pas changer son rôle (%)', sqlerrm;
end $$;

update public.household_members set display_name = 'Bobby' where user_id = auth.uid();
select test.ok((select display_name from public.household_members where user_id = auth.uid()) = 'Bobby',
  'un membre peut changer son nom affiché');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  perform public.join_household(current_setting('test.code'), 'Carole');
  raise exception 'ÉCHEC : code réutilisé';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK un code d''invitation ne sert qu''une fois (%)', sqlerrm;
end $$;
select public.create_household('Autre foyer', 'Carole') as h2 \gset
select set_config('test.h2', :'h2', false) \g /dev/null

-- ---------------------------------------------------------------- Boucle inventaire ↔ liste
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select id as lait from public.generic_products where name = 'Lait 3,25 %' and household_id is null \gset
select id as oeufs from public.generic_products where name = 'Œufs' and household_id is null \gset
select id as pain from public.generic_products where name = 'Pain' and household_id is null \gset
select id as frigo from public.locations where household_id = :'h1' and kind = 'fridge' \gset
select set_config('test.h1', :'h1', false), set_config('test.lait', :'lait', false), set_config('test.frigo', :'frigo', false) \g /dev/null

select test.ok((select count(*) from public.generic_products where household_id is null) >= 70,
  'catalogue commun chargé');

insert into public.inventory_items (household_id, generic_product_id, location_id)
values (:'h1', :'lait', :'frigo');
select test.ok((select count(*) from public.shopping_list_items where household_id = :'h1') = 0,
  'produit plein : pas dans la liste');

update public.inventory_items set stock_state = 'low' where generic_product_id = :'lait' and household_id = :'h1';
select test.ok((select count(*) from public.shopping_list_items
                   where household_id = :'h1' and generic_product_id = :'lait' and origin = 'auto') = 1,
  'produit passé à « bas » : ajouté automatiquement à la liste');

update public.inventory_items set stock_state = 'out' where generic_product_id = :'lait' and household_id = :'h1';
select test.ok((select count(*) from public.shopping_list_items
                   where household_id = :'h1' and generic_product_id = :'lait') = 1,
  'produit passé à « fini » : pas de doublon dans la liste');

do $$ begin
  insert into public.shopping_list_items (household_id, generic_product_id)
  select household_id, generic_product_id from public.shopping_list_items limit 1;
  raise exception 'ÉCHEC : doublon accepté';
exception when unique_violation then
  raise notice 'OK anti-doublon : un seul article à acheter par produit';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
update public.shopping_list_items set status = 'bought' where household_id = :'h1' and generic_product_id = :'lait';
select test.ok((select stock_state from public.inventory_items where household_id = :'h1' and generic_product_id = :'lait') = 'full',
  'article coché acheté : produit remis à « plein »');
select test.ok((select checked_by from public.shopping_list_items where household_id = :'h1' and generic_product_id = :'lait')
                  = '00000000-0000-0000-0000-00000000000b',
  'on sait qui a coché l''article');

insert into public.shopping_list_items (household_id, generic_product_id) values (:'h1', :'pain');
update public.shopping_list_items set status = 'bought' where household_id = :'h1' and generic_product_id = :'pain';
select test.ok((select l.kind from public.inventory_items i join public.locations l on l.id = i.location_id
                   where i.household_id = :'h1' and i.generic_product_id = :'pain') = 'pantry',
  'produit acheté absent de l''inventaire : créé à l''emplacement suggéré (garde-manger)');

-- Suivi par quantité
insert into public.inventory_items (household_id, generic_product_id, location_id, track_quantity, quantity, min_quantity)
values (:'h1', :'oeufs', :'frigo', true, 12, 6);
update public.inventory_items set quantity = 4 where household_id = :'h1' and generic_product_id = :'oeufs';
select test.ok((select stock_state from public.inventory_items where household_id = :'h1' and generic_product_id = :'oeufs') = 'low',
  'quantité sous le seuil : état « bas » déduit');
update public.shopping_list_items set quantity = 12 where household_id = :'h1' and generic_product_id = :'oeufs' and status = 'pending';
update public.shopping_list_items set status = 'bought' where household_id = :'h1' and generic_product_id = :'oeufs' and status = 'pending';
select test.ok((select quantity from public.inventory_items where household_id = :'h1' and generic_product_id = :'oeufs') = 16,
  'achat de 12 œufs : quantité passée de 4 à 16');

-- ---------------------------------------------------------------- Isolation entre foyers
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.generic_products (household_id, name, category_id)
select :'h1', 'Sauce piment maison', id from public.categories where slug = 'alimentation'
returning id as produit_h1 \gset
select set_config('test.produit_h1', :'produit_h1', false) \g /dev/null

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select test.ok((select count(*) from public.inventory_items) = 0
              and (select count(*) from public.shopping_list_items) = 0
              and (select count(*) from public.households) = 1
              and (select count(*) from public.household_members) = 1,
  'Carole ne voit rien du foyer d''Alice');
select test.ok((select count(*) from public.generic_products where id = :'produit_h1') = 0,
  'les produits créés par un foyer restent privés');

do $$ begin
  insert into public.inventory_items (household_id, generic_product_id)
  values (current_setting('test.h1')::uuid, current_setting('test.lait')::uuid);
  raise exception 'ÉCHEC : écriture dans un autre foyer';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK impossible d''écrire dans l''inventaire d''un autre foyer (%)', sqlerrm;
end $$;

do $$ begin
  insert into public.inventory_items (household_id, generic_product_id)
  values (current_setting('test.h2')::uuid, current_setting('test.produit_h1')::uuid);
  raise exception 'ÉCHEC : produit privé d''un autre foyer utilisé';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK impossible d''utiliser un produit privé d''un autre foyer (%)', sqlerrm;
end $$;

do $$ begin
  insert into public.inventory_items (household_id, generic_product_id, location_id)
  values (current_setting('test.h2')::uuid, current_setting('test.lait')::uuid, current_setting('test.frigo')::uuid);
  raise exception 'ÉCHEC : emplacement d''un autre foyer utilisé';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK impossible d''utiliser un emplacement d''un autre foyer (%)', sqlerrm;
end $$;

-- ---------------------------------------------------------------- Visiteur non connecté
reset request.jwt.claim.sub;
set role anon;
do $$ begin
  perform public.create_household('Pirate', 'X');
  raise exception 'ÉCHEC : visiteur non connecté a créé un foyer';
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  raise notice 'OK un visiteur non connecté ne peut rien créer (%)', sqlerrm;
end $$;
do $$ begin
  perform 1 from public.generic_products;
  raise exception 'ÉCHEC : un visiteur non connecté lit le catalogue';
exception when insufficient_privilege then
  raise notice 'OK un visiteur non connecté n''a accès à aucune table';
end $$;

select test.ok(public.ping() is not null, 'un visiteur non connecté peut appeler ping()');
do $$ begin
  perform public.is_household_member(gen_random_uuid());
  raise exception 'ÉCHEC : un visiteur non connecté appelle is_household_member';
exception when insufficient_privilege then
  raise notice 'OK un visiteur non connecté ne peut pas appeler les fonctions d''appartenance';
end $$;

reset role;
\echo 'Tous les tests du schéma sont passés.'
