-- Quantités précises : chaque produit a une unité de comptage, et l'état
-- (plein, bas, fini) se déduit de la quantité et d'un seuil.
--
-- Deux façons de compter :
--   count     : à l'unité (œufs 11, pain 8 tranches, papier hygiénique 15 rouleaux),
--               avec un format de paquet facultatif (paquet de 12) ;
--   container : en contenants avec fractions (beurre ¾ de bloc, lait 2 ½ sachets),
--               par quarts ou par dixièmes (riz 3/10 de sac).
--
-- Une quantité vide (NULL) veut dire « pas encore mesuré » : l'état saisi à la main reste valable.
-- La colonne inventory_items.track_quantity n'est plus utilisée.

create type public.measure_kind as enum ('count', 'container');

alter table public.generic_products
  add column measure_kind public.measure_kind not null default 'count',
  add column unit_singular text check (unit_singular is null or length(trim(unit_singular)) between 1 and 30),
  add column unit_plural text check (unit_plural is null or length(trim(unit_plural)) between 1 and 30),
  add column fraction_denominator smallint check (fraction_denominator in (4, 10)),
  add column pack_size smallint check (pack_size > 1),
  add column pack_label text check (pack_label is null or length(trim(pack_label)) between 1 and 30),
  add column usual_purchase numeric(10, 3) check (usual_purchase > 0),
  add column default_min_quantity numeric(10, 3) check (default_min_quantity >= 0),
  add constraint generic_products_fraction_by_kind
    check ((measure_kind = 'container') = (fraction_denominator is not null)),
  add constraint generic_products_pack_for_count
    check (pack_size is null or measure_kind = 'count'),
  add constraint generic_products_units_together
    check ((unit_singular is null) = (unit_plural is null));

comment on column public.generic_products.usual_purchase is
  'Quantité ajoutée à l''inventaire quand le produit est coché « acheté » (1 si vide).';
comment on column public.generic_products.default_min_quantity is
  'Seuil proposé : à cette quantité ou moins, le produit est « bas » et entre dans la liste.';
comment on column public.inventory_items.track_quantity is
  'Inutilisée depuis la migration 20261212000200 : une quantité non vide suffit.';

-- ---------------------------------------------------------------------------
-- Unités du catalogue commun
-- ---------------------------------------------------------------------------

update public.generic_products g
set measure_kind = u.kind::public.measure_kind,
    unit_singular = u.singulier,
    unit_plural = u.pluriel,
    fraction_denominator = u.fraction,
    pack_size = u.paquet,
    pack_label = u.nom_paquet,
    usual_purchase = u.achat,
    default_min_quantity = u.seuil
from (values
  -- nom                      façon        singulier    pluriel       fraction paquet nom_paquet achat seuil
  ('Lait 3,25 %',             'container', 'sachet',    'sachets',    4,    null, null,     3,    1),
  ('Lait 2 %',                'container', 'sachet',    'sachets',    4,    null, null,     3,    1),
  ('Œufs',                    'count',     null,        null,         null, null, null,     12,   4),
  ('Beurre',                  'container', 'bloc',      'blocs',      4,    null, null,     1,    0.25),
  ('Fromage cheddar',         'container', 'bloc',      'blocs',      4,    null, null,     1,    0.25),
  ('Fromage à tartiner',      'container', 'pot',       'pots',       4,    null, null,     1,    0.25),
  ('Yogourt',                 'count',     'pot',       'pots',       null, null, null,     4,    2),
  ('Crème',                   'container', 'carton',    'cartons',    4,    null, null,     1,    0.25),
  ('Pain',                    'count',     'tranche',   'tranches',   null, null, null,     20,   4),
  ('Farine',                  'container', 'sac',       'sacs',       10,   null, null,     1,    0.2),
  ('Riz',                     'container', 'sac',       'sacs',       10,   null, null,     1,    0.2),
  ('Pâtes',                   'container', 'paquet',    'paquets',    4,    null, null,     1,    0.5),
  ('Nouilles instantanées',   'count',     'paquet',    'paquets',    null, null, null,     5,    2),
  ('Huile de canola',         'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Huile de tournesol',      'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Sucre',                   'container', 'sac',       'sacs',       10,   null, null,     1,    0.2),
  ('Sel',                     'container', 'boîte',     'boîtes',     4,    null, null,     1,    0.25),
  ('Café',                    'container', 'paquet',    'paquets',    4,    null, null,     1,    0.25),
  ('Thé',                     'container', 'boîte',     'boîtes',     4,    null, null,     1,    0.25),
  ('Céréales',                'container', 'boîte',     'boîtes',     4,    null, null,     1,    0.25),
  ('Beurre d''arachide',      'container', 'pot',       'pots',       4,    null, null,     1,    0.25),
  ('Confiture',               'container', 'pot',       'pots',       4,    null, null,     1,    0.25),
  ('Lait en poudre',          'container', 'boîte',     'boîtes',     4,    null, null,     1,    0.25),
  ('Lait de coco',            'count',     'boîte',     'boîtes',     null, null, null,     1,    1),
  ('Maïs en conserve',        'count',     'boîte',     'boîtes',     null, null, null,     1,    1),
  ('Petits pois en conserve', 'count',     'boîte',     'boîtes',     null, null, null,     1,    1),
  ('Haricots en conserve',    'count',     'boîte',     'boîtes',     null, null, null,     1,    1),
  ('Tomates en conserve',     'count',     'boîte',     'boîtes',     null, null, null,     1,    1),
  ('Boisson gazeuse',         'count',     'canette',   'canettes',   null, 12,   'paquet', 12,   4),
  ('Jus',                     'count',     'boîte',     'boîtes',     null, null, null,     8,    2),
  ('Mayonnaise',              'container', 'pot',       'pots',       4,    null, null,     1,    0.25),
  ('Ketchup',                 'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Moutarde',                'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Vinaigrette',             'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Sauce soya',              'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Bananes',                 'count',     null,        null,         null, null, null,     6,    2),
  ('Pommes',                  'count',     null,        null,         null, null, null,     6,    2),
  ('Oranges',                 'count',     null,        null,         null, null, null,     6,    2),
  ('Citrons',                 'count',     null,        null,         null, null, null,     2,    1),
  ('Limes',                   'count',     null,        null,         null, null, null,     2,    1),
  ('Mangues',                 'count',     null,        null,         null, null, null,     2,    1),
  ('Avocats',                 'count',     null,        null,         null, null, null,     3,    1),
  ('Tomates',                 'count',     null,        null,         null, null, null,     4,    2),
  ('Pommes de terre',         'container', 'sac',       'sacs',       4,    null, null,     1,    0.25),
  ('Oignons',                 'count',     null,        null,         null, null, null,     6,    2),
  ('Ail',                     'count',     'tête',      'têtes',      null, null, null,     1,    null),
  ('Gingembre',               'count',     'morceau',   'morceaux',   null, null, null,     1,    null),
  ('Carottes',                'container', 'sac',       'sacs',       4,    null, null,     1,    0.25),
  ('Brocoli',                 'count',     null,        null,         null, null, null,     1,    null),
  ('Bok choy',                'count',     null,        null,         null, null, null,     2,    null),
  ('Haricots verts',          'container', 'sac',       'sacs',       4,    null, null,     1,    0.25),
  ('Laitue',                  'count',     null,        null,         null, null, null,     1,    null),
  ('Manioc',                  'count',     'morceau',   'morceaux',   null, null, null,     1,    null),
  ('Poulet',                  'count',     'paquet',    'paquets',    null, null, null,     1,    1),
  ('Bœuf haché',              'count',     'paquet',    'paquets',    null, null, null,     1,    1),
  ('Poisson',                 'count',     'paquet',    'paquets',    null, null, null,     1,    1),
  ('Jambon',                  'container', 'paquet',    'paquets',    4,    null, null,     1,    0.25),
  ('Saucisson et salami',     'container', 'paquet',    'paquets',    4,    null, null,     1,    0.25),
  ('Pepperoni',               'container', 'paquet',    'paquets',    4,    null, null,     1,    0.25),
  ('Cretons',                 'container', 'pot',       'pots',       4,    null, null,     1,    0.25),
  ('Légumes surgelés',        'container', 'sac',       'sacs',       4,    null, null,     1,    0.25),
  ('Papier hygiénique',       'count',     'rouleau',   'rouleaux',   null, 12,   'paquet', 12,   4),
  ('Essuie-tout',             'count',     'rouleau',   'rouleaux',   null, 6,    'paquet', 6,    1),
  ('Savon à vaisselle',       'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Détergent à lessive',     'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Sacs à ordures',          'container', 'boîte',     'boîtes',     4,    null, null,     1,    0.25),
  ('Papier d''aluminium',     'container', 'rouleau',   'rouleaux',   4,    null, null,     1,    0.25),
  ('Dentifrice',              'container', 'tube',      'tubes',      4,    null, null,     1,    0.25),
  ('Shampoing',               'container', 'bouteille', 'bouteilles', 4,    null, null,     1,    0.25),
  ('Savon',                   'count',     'pain',      'pains',      null, null, null,     1,    1),
  ('Déodorant',               'count',     null,        null,         null, null, null,     1,    null)
) as u(nom, kind, singulier, pluriel, fraction, paquet, nom_paquet, achat, seuil)
where g.household_id is null and g.name = u.nom;

-- ---------------------------------------------------------------------------
-- Inventaire : seuil par défaut et état déduit
-- ---------------------------------------------------------------------------

-- Produits déjà en stock : ils reçoivent le seuil proposé par le catalogue.
update public.inventory_items i
set min_quantity = g.default_min_quantity
from public.generic_products g
where g.id = i.generic_product_id and i.min_quantity is null and g.default_min_quantity is not null;

-- Dès qu'une quantité est connue, l'état se déduit de la quantité et du seuil.
-- Un nouveau produit en stock reçoit le seuil proposé par le catalogue.
create or replace function public.inventory_items_derive_state() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' and new.min_quantity is null then
    select g.default_min_quantity into new.min_quantity
    from public.generic_products g
    where g.id = new.generic_product_id;
  end if;
  if new.quantity is not null then
    new.stock_state := case
      when new.quantity = 0 then 'out'
      when new.min_quantity is not null and new.quantity <= new.min_quantity then 'low'
      else 'full'
    end;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

-- Un article coché « acheté » ajoute à l'inventaire la quantité de la liste,
-- sinon l'achat habituel du produit (1 contenant, 1 paquet de 12…).
-- Un produit pas encore mesuré reçoit cette quantité comme première mesure.
create or replace function public.shopping_list_items_restock() returns trigger
language plpgsql as $$
declare
  v_achat numeric;
begin
  if new.status = 'bought' and old.status is distinct from 'bought'
     and new.generic_product_id is not null then
    select coalesce(new.quantity, g.usual_purchase, 1) into v_achat
    from public.generic_products g
    where g.id = new.generic_product_id;

    -- Nouveau produit dans l'inventaire : rangé à l'emplacement suggéré par le catalogue.
    insert into public.inventory_items (household_id, generic_product_id, stock_state, quantity, location_id)
    values (
      new.household_id, new.generic_product_id, 'full', v_achat,
      (select l.id
       from public.locations l
       join public.generic_products g on g.suggested_location = l.kind
       where l.household_id = new.household_id and g.id = new.generic_product_id
       order by l.sort_order
       limit 1)
    )
    on conflict (household_id, generic_product_id) do update
      set stock_state = 'full',
          quantity = coalesce(public.inventory_items.quantity, 0) + v_achat;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Vérifications : on garde aussi les quantités (utile pour prévoir la consommation)
-- ---------------------------------------------------------------------------

alter table public.inventory_check_results
  add column previous_quantity numeric(10, 3) check (previous_quantity >= 0),
  add column new_quantity numeric(10, 3) check (new_quantity >= 0);
