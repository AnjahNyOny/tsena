-- Catalogue commun de départ : catégories de budget et produits courants.
-- Sert à la première vérification guidée (cocher ce qu'on a à la maison).
-- Liste tirée des premiers reçus (Maxi, IGA) et de produits d'épicerie courants au Québec.

insert into public.categories (slug, name, sort_order) values
  ('alimentation', 'Alimentation', 1),
  ('maison', 'Maison et entretien', 2),
  ('hygiene', 'Hygiène et santé', 3),
  ('autre', 'Autre', 4);

insert into public.generic_products (name, category_id, reference_unit, suggested_location, is_price_regulated)
select p.name, c.id, p.unit::public.reference_unit, p.location::public.location_kind, p.regulated
from (values
  -- Produits laitiers et œufs
  ('Lait 3,25 %',              'alimentation', 'l',    'fridge',  true),
  ('Lait 2 %',                 'alimentation', 'l',    'fridge',  true),
  ('Œufs',                     'alimentation', 'each', 'fridge',  false),
  ('Beurre',                   'alimentation', 'kg',   'fridge',  false),
  ('Fromage cheddar',          'alimentation', 'kg',   'fridge',  false),
  ('Fromage à tartiner',       'alimentation', 'kg',   'fridge',  false),
  ('Yogourt',                  'alimentation', 'kg',   'fridge',  false),
  ('Crème',                    'alimentation', 'l',    'fridge',  false),
  -- Boulangerie
  ('Pain',                     'alimentation', 'each', 'pantry',  false),
  -- Épicerie sèche
  ('Farine',                   'alimentation', 'kg',   'pantry',  false),
  ('Riz',                      'alimentation', 'kg',   'pantry',  false),
  ('Pâtes',                    'alimentation', 'kg',   'pantry',  false),
  ('Nouilles instantanées',    'alimentation', 'each', 'pantry',  false),
  ('Huile de canola',          'alimentation', 'l',    'pantry',  false),
  ('Huile de tournesol',       'alimentation', 'l',    'pantry',  false),
  ('Sucre',                    'alimentation', 'kg',   'pantry',  false),
  ('Sel',                      'alimentation', 'kg',   'pantry',  false),
  ('Café',                     'alimentation', 'kg',   'pantry',  false),
  ('Thé',                      'alimentation', 'each', 'pantry',  false),
  ('Céréales',                 'alimentation', 'kg',   'pantry',  false),
  ('Beurre d''arachide',       'alimentation', 'kg',   'pantry',  false),
  ('Confiture',                'alimentation', 'kg',   'pantry',  false),
  ('Lait en poudre',           'alimentation', 'kg',   'pantry',  false),
  ('Lait de coco',             'alimentation', 'l',    'pantry',  false),
  ('Maïs en conserve',         'alimentation', 'each', 'pantry',  false),
  ('Petits pois en conserve',  'alimentation', 'each', 'pantry',  false),
  ('Haricots en conserve',     'alimentation', 'each', 'pantry',  false),
  ('Tomates en conserve',      'alimentation', 'each', 'pantry',  false),
  ('Boisson gazeuse',          'alimentation', 'l',    'pantry',  false),
  ('Jus',                      'alimentation', 'l',    'fridge',  false),
  -- Condiments
  ('Mayonnaise',               'alimentation', 'l',    'fridge',  false),
  ('Ketchup',                  'alimentation', 'l',    'fridge',  false),
  ('Moutarde',                 'alimentation', 'l',    'fridge',  false),
  ('Vinaigrette',              'alimentation', 'l',    'fridge',  false),
  ('Sauce soya',               'alimentation', 'l',    'pantry',  false),
  -- Fruits
  ('Bananes',                  'alimentation', 'kg',   'pantry',  false),
  ('Pommes',                   'alimentation', 'kg',   'fridge',  false),
  ('Oranges',                  'alimentation', 'kg',   'fridge',  false),
  ('Citrons',                  'alimentation', 'each', 'fridge',  false),
  ('Limes',                    'alimentation', 'each', 'fridge',  false),
  ('Mangues',                  'alimentation', 'each', 'pantry',  false),
  ('Avocats',                  'alimentation', 'each', 'pantry',  false),
  -- Légumes
  ('Tomates',                  'alimentation', 'kg',   'pantry',  false),
  ('Pommes de terre',          'alimentation', 'kg',   'pantry',  false),
  ('Oignons',                  'alimentation', 'kg',   'pantry',  false),
  ('Ail',                      'alimentation', 'kg',   'pantry',  false),
  ('Gingembre',                'alimentation', 'kg',   'fridge',  false),
  ('Carottes',                 'alimentation', 'kg',   'fridge',  false),
  ('Brocoli',                  'alimentation', 'each', 'fridge',  false),
  ('Bok choy',                 'alimentation', 'kg',   'fridge',  false),
  ('Haricots verts',           'alimentation', 'kg',   'fridge',  false),
  ('Laitue',                   'alimentation', 'each', 'fridge',  false),
  ('Manioc',                   'alimentation', 'kg',   'pantry',  false),
  -- Viandes, poissons, charcuterie
  ('Poulet',                   'alimentation', 'kg',   'freezer', false),
  ('Bœuf haché',               'alimentation', 'kg',   'freezer', false),
  ('Poisson',                  'alimentation', 'kg',   'freezer', false),
  ('Jambon',                   'alimentation', 'kg',   'fridge',  false),
  ('Saucisson et salami',      'alimentation', 'kg',   'fridge',  false),
  ('Pepperoni',                'alimentation', 'kg',   'fridge',  false),
  ('Cretons',                  'alimentation', 'kg',   'fridge',  false),
  -- Surgelés
  ('Légumes surgelés',         'alimentation', 'kg',   'freezer', false),
  -- Maison et entretien
  ('Papier hygiénique',        'maison',       'each', 'storage', false),
  ('Essuie-tout',              'maison',       'each', 'storage', false),
  ('Savon à vaisselle',        'maison',       'l',    'storage', false),
  ('Détergent à lessive',      'maison',       'l',    'storage', false),
  ('Sacs à ordures',           'maison',       'each', 'storage', false),
  ('Papier d''aluminium',      'maison',       'each', 'storage', false),
  -- Hygiène et santé
  ('Dentifrice',               'hygiene',      'each', 'storage', false),
  ('Shampoing',                'hygiene',      'l',    'storage', false),
  ('Savon',                    'hygiene',      'each', 'storage', false),
  ('Déodorant',                'hygiene',      'each', 'storage', false)
) as p(name, category, unit, location, regulated)
join public.categories c on c.slug = p.category;
