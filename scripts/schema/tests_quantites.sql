-- Tests des quantités précises (migration 20261212000200), exécutés par scripts/tester_schema.sh.
-- Autonome : crée son propre utilisateur et son foyer.

\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1');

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

-- ---------------------------------------------------------------- Catalogue
select test.ok(not exists (select 1 from public.generic_products
                           where household_id is null and usual_purchase is null),
  'quantités : chaque produit du catalogue a une unité et un achat habituel');
select test.ok((select fraction_denominator from public.generic_products where name = 'Riz' and household_id is null) = 10,
  'quantités : le riz se compte en dixièmes de sac');
select test.ok((select (measure_kind, unit_plural, fraction_denominator)::text
                from public.generic_products where name = 'Lait 2 %' and household_id is null)
               = '(container,sachets,4)',
  'quantités : le lait se compte en sachets, par quarts');
select test.ok((select (measure_kind, unit_plural, pack_size)::text
                from public.generic_products where name = 'Papier hygiénique' and household_id is null)
               = '(count,rouleaux,12)',
  'quantités : le papier hygiénique se compte en rouleaux, paquet de 12');

do $$ begin
  update public.generic_products set fraction_denominator = null
  where name = 'Beurre' and household_id is null and measure_kind = 'container';
  raise exception 'ÉCHEC : contenant sans fraction accepté';
exception when check_violation then
  raise notice 'OK quantités : un contenant demande une fraction (quarts ou dixièmes)';
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.create_household('Foyer Q', 'Fara') as hq \gset
select id as frigo from public.locations where household_id = :'hq' and kind = 'fridge' \gset
select id as beurre from public.generic_products where name = 'Beurre' and household_id is null \gset
select id as lait from public.generic_products where name = 'Lait 2 %' and household_id is null \gset
select id as papier from public.generic_products where name = 'Papier hygiénique' and household_id is null \gset
select id as ail from public.generic_products where name = 'Ail' and household_id is null \gset

-- ---------------------------------------------------------------- Seuil et état déduit
insert into public.inventory_items (household_id, generic_product_id, location_id, quantity)
values (:'hq', :'beurre', :'frigo', 0.75);
select test.ok((select (min_quantity, stock_state)::text from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'beurre') = '(0.250,full)',
  'quantités : nouveau produit en stock, seuil du catalogue (¼) et état « plein »');

update public.inventory_items set quantity = 0.25 where household_id = :'hq' and generic_product_id = :'beurre';
select test.ok((select stock_state from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'beurre') = 'low',
  'quantités : à ¼ de bloc, le beurre est « bas »');
select test.ok(exists (select 1 from public.shopping_list_items
                       where household_id = :'hq' and generic_product_id = :'beurre' and status = 'pending'),
  'quantités : le beurre « bas » entre dans la liste');

update public.inventory_items set quantity = 0 where household_id = :'hq' and generic_product_id = :'beurre';
select test.ok((select stock_state from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'beurre') = 'out',
  'quantités : à 0, le beurre est « fini »');

-- Sans seuil (ail), seul 0 rend le produit « fini ».
insert into public.inventory_items (household_id, generic_product_id, quantity) values (:'hq', :'ail', 1);
select test.ok((select stock_state from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'ail') = 'full',
  'quantités : sans seuil, 1 tête d''ail reste « plein »');

-- Produit pas encore mesuré : l'état manuel reste valable.
insert into public.inventory_items (household_id, generic_product_id, stock_state) values (:'hq', :'lait', 'low');
select test.ok((select (quantity is null and stock_state = 'low') from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'lait'),
  'quantités : sans quantité, l''état saisi à la main est gardé');

-- ---------------------------------------------------------------- Achats
update public.shopping_list_items set status = 'bought'
where household_id = :'hq' and generic_product_id = :'beurre' and status = 'pending';
select test.ok((select (quantity, stock_state)::text from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'beurre') = '(1.000,full)',
  'quantités : beurre acheté, 0 + 1 bloc = 1 bloc, « plein »');

update public.shopping_list_items set status = 'bought'
where household_id = :'hq' and generic_product_id = :'lait' and status = 'pending';
select test.ok((select (quantity, stock_state)::text from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'lait') = '(3.000,full)',
  'quantités : lait pas encore mesuré puis acheté, première mesure = achat habituel (3 sachets)');

insert into public.shopping_list_items (household_id, generic_product_id) values (:'hq', :'papier');
update public.shopping_list_items set status = 'bought'
where household_id = :'hq' and generic_product_id = :'papier' and status = 'pending';
select test.ok((select (quantity, l.kind)::text from public.inventory_items i
                left join public.locations l on l.id = i.location_id
                where i.household_id = :'hq' and i.generic_product_id = :'papier') = '(12.000,storage)',
  'quantités : papier hygiénique acheté (absent du stock), créé avec 1 paquet de 12 au rangement');

update public.inventory_items set quantity = 3 where household_id = :'hq' and generic_product_id = :'papier';
update public.shopping_list_items set status = 'bought'
where household_id = :'hq' and generic_product_id = :'papier' and status = 'pending';
select test.ok((select quantity from public.inventory_items
                where household_id = :'hq' and generic_product_id = :'papier') = 15,
  'quantités : 3 rouleaux + 1 paquet de 12 acheté = 15 rouleaux');

-- ---------------------------------------------------------------- Produits du foyer
insert into public.generic_products (household_id, name, category_id, measure_kind, unit_singular, unit_plural,
                                     fraction_denominator, usual_purchase, default_min_quantity)
select :'hq', 'Sirop d''érable', id, 'container', 'canne', 'cannes', 4, 1, 0.25
from public.categories where slug = 'alimentation';
select test.ok((select unit_plural from public.generic_products where household_id = :'hq' and name = 'Sirop d''érable') = 'cannes',
  'quantités : un foyer crée un produit avec sa propre unité');

-- ---------------------------------------------------------------- Vérifications
insert into public.inventory_checks (household_id) values (:'hq') returning id as verif \gset
insert into public.inventory_check_results (check_id, inventory_item_id, household_id, previous_state, new_state,
                                            previous_quantity, new_quantity)
select :'verif', id, :'hq', 'full', 'full', 1, 0.75
from public.inventory_items where household_id = :'hq' and generic_product_id = :'beurre';
select test.ok((select new_quantity from public.inventory_check_results where check_id = :'verif') = 0.75,
  'quantités : la vérification garde la quantité mesurée');

reset role;
\echo 'Tous les tests des quantités sont passés.'
