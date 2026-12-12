-- Étape 3 (avancée) : articles précis identifiés par leur code-barres.
--
-- Un article (code-barres, marque, format) pointe vers un produit générique. Comme pour
-- les produits : household_id NULL = article commun (ajouté par migration), sinon article
-- propre au foyer. Quand un foyer a son propre article pour un code, il passe avant
-- l'article commun (l'app s'en charge).
--
-- Les codes sont enregistrés sous forme normalisée : 14 chiffres (GTIN-14), UPC-E
-- développé en UPC-A, zéros ajoutés à gauche. Le reçu Maxi imprime les codes sans leur
-- chiffre de contrôle : il est recalculé avant d'arriver ici.

create type public.format_unit as enum ('g', 'kg', 'ml', 'l', 'each');
create type public.item_source as enum ('receipt', 'open_food_facts', 'manual');

create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id) on delete cascade,
  gtin text not null check (gtin ~ '^[0-9]{14}$'),
  generic_product_id uuid not null references public.generic_products (id) on delete cascade,
  name text check (name is null or length(trim(name)) between 1 and 120),
  brand text check (brand is null or length(trim(brand)) between 1 and 80),
  format_quantity numeric(10, 3) check (format_quantity > 0),
  format_unit public.format_unit,
  source public.item_source not null default 'manual',
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((format_quantity is null) = (format_unit is null)),
  unique nulls not distinct (household_id, gtin)
);

create index items_gtin_idx on public.items (gtin);
create index items_product_idx on public.items (generic_product_id);

create trigger items_updated_at before update on public.items
  for each row execute function public.set_updated_at();

-- Un article commun pointe vers un produit commun ; un article du foyer, vers un produit
-- commun ou du même foyer.
create function public.items_check_product() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.generic_products g
    where g.id = new.generic_product_id
      and (g.household_id is null or g.household_id = new.household_id)
  ) then
    raise exception 'Produit générique hors du foyer de l''article'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger items_check_product before insert or update of generic_product_id, household_id
  on public.items for each row execute function public.items_check_product();

alter table public.items enable row level security;

create policy "articles visibles" on public.items
  for select to authenticated
  using (household_id is null or public.is_household_member(household_id));
create policy "membres ajoutent des articles" on public.items
  for insert to authenticated
  with check (household_id is not null and public.is_household_member(household_id));
create policy "membres modifient leurs articles" on public.items
  for update to authenticated
  using (household_id is not null and public.is_household_member(household_id))
  with check (household_id is not null and public.is_household_member(household_id));
create policy "membres suppriment leurs articles" on public.items
  for delete to authenticated
  using (household_id is not null and public.is_household_member(household_id));

grant select, insert, update, delete on public.items to authenticated;

-- Articles communs tirés du reçu Maxi du 2026-12-11 (codes UPC et EAN imprimés,
-- chiffre de contrôle recalculé). Les produits propres à un foyer n'y figurent pas.
insert into public.items (gtin, generic_product_id, name, brand, format_quantity, format_unit, source, created_by)
select a.gtin, g.id, a.name, a.brand, a.qty, a.unit::public.format_unit, 'receipt', null
from (values
  ('00051500410424', 'Farine',                  'Farine tout usage',          'Five Roses',       null::numeric, null),
  ('00055900055094', 'Pâtes',                   'Rotini',                     'Primo',            null, null),
  ('00057197306101', 'Riz',                     'Riz',                        'Rooster',          null, null),
  ('00060383041540', 'Papier hygiénique',       'Papier hygiénique ultra doux', 'PC',             null, null),
  ('00060383703448', 'Huile de tournesol',      'Huile de tournesol',         'Sans nom',         null, null),
  ('00060383779139', 'Lait en poudre',          'Lait en poudre',             null,               null, null),
  ('00060383985240', 'Vinaigrette',             'Vinaigrette crémeuse pour salade de chou', 'PC', null, null),
  ('00068400662907', 'Mayonnaise',              'Mayonnaise',                 'Hellmann''s',      null, null),
  ('00089686170795', 'Nouilles instantanées',   'Nouilles instantanées',      'Indomie',          null, null),
  ('00190569011606', 'Petits pois en conserve', 'Petits pois tendres',        'Géant Vert',       null, null),
  ('00190569100508', 'Maïs en conserve',        'Maïs en grains Niblets',     'Géant Vert',       null, null),
  ('00810135009959', 'Vinaigrette',             'Vinaigrette grecque',        null,               null, null),
  ('08859556700238', 'Lait de coco',            'Lait de coco',               null,               null, null),
  ('08994963002312', 'Nouilles instantanées',   'Nouilles instantanées',      'Indomie',          null, null),
  ('00055872016017', 'Lait 3,25 %',             'Lait homogénéisé 3,25 %',    'Québon',           null, null),
  ('00060383222932', 'Œufs',                    'Gros œufs blancs',           'Sans nom',         null, null),
  ('00066096123306', 'Beurre',                  'Beurre salé',                'Lactantia',        null, null),
  ('00066096123405', 'Beurre',                  'Beurre',                     'Lactantia',        null, null),
  ('00068200005331', 'Fromage cheddar',         'Cheddar blanc',              null,               null, null),
  ('00806253210414', 'Lait de coco',            'Lait de coco',               null,               null, null),
  ('00060383105006', 'Tomates',                 'Tomates raisins',            'PC',               null, null),
  ('00061483014755', 'Pommes de terre',         'Pommes de terre',            null,               4.536, 'kg'),
  ('00061483033008', 'Oignons',                 'Oignons',                    null,               null, null),
  ('00061483041508', 'Oranges',                 'Oranges Navel',              null,               null, null),
  ('00068567142052', 'Bok choy',                'Pointes de bok choy',        null,               null, null),
  ('00874178000014', 'Brocoli',                 'Couronnes de brocoli',       null,               null, null),
  ('00895787000196', 'Laitue',                  'Laitue Boston (paquet de 2)', null,              2, 'each'),
  ('00061483011105', 'Poisson',                 'Tilapia entier',             null,               null, null),
  ('00056573112039', 'Pain',                    'Pain blanc',                 'Gadoua',           null, null),
  ('00041757011413', 'Fromage à tartiner',      'Fromage à tartiner original', 'La Vache qui rit', null, null),
  ('00061483011488', 'Saucisson et salami',     'Trio de charcuteries pour sous-marin', null,     null, null),
  ('00061483011594', 'Pepperoni',               'Pepperoni',                  null,               null, null),
  ('00623338000049', 'Cretons',                 'Cretons',                    null,               null, null)
) as a(gtin, product, name, brand, qty, unit)
join public.generic_products g on g.name = a.product and g.household_id is null;
