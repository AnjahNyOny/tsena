-- Tests des images et avis (migration 20261212000300), exécutés par scripts/tester_schema.sh.
-- Autonome : crée ses propres utilisateurs et foyers.

\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

reset role;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000f2'),
  ('00000000-0000-0000-0000-0000000000f3');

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

select test.ok((select not public from storage.buckets where id = 'photos-produits'),
  'avis : compartiment de photos privé');

set role authenticated;

-- Gaby et Hugo : même foyer ; Iris : autre foyer.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select public.create_household('Foyer G', 'Gaby') as hg \gset
select public.create_invitation(:'hg') as code \gset
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f2';
select public.join_household(:'code', 'Hugo') \g /dev/null
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f3';
select public.create_household('Foyer I', 'Iris') as hi \gset

-- ---------------------------------------------------------------- Avis
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
insert into public.item_reviews (household_id, gtin, verdict, comment)
values (:'hg', '00062000123456', 'avoid', 'Trop acide');
select test.ok((select user_id from public.item_reviews where gtin = '00062000123456')
  = '00000000-0000-0000-0000-0000000000f1', 'avis : l''auteur est rempli automatiquement');

do $$ begin
  insert into public.item_reviews (household_id, gtin, verdict)
  select household_id, gtin, 'like' from public.item_reviews limit 1;
  raise exception 'ÉCHEC : deux avis de la même personne';
exception when unique_violation then
  raise notice 'OK avis : un seul avis par personne et par article';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f2';
select test.ok((select count(*) from public.item_reviews where household_id = :'hg') = 1,
  'avis : Hugo voit l''avis de Gaby');
insert into public.item_reviews (household_id, gtin, verdict) values (:'hg', '00062000123456', 'like');
update public.item_reviews set verdict = 'like', comment = 'Piraté' where user_id = '00000000-0000-0000-0000-0000000000f1';
select test.ok((select comment from public.item_reviews where user_id = '00000000-0000-0000-0000-0000000000f1') = 'Trop acide',
  'avis : Hugo ne peut pas modifier l''avis de Gaby');
delete from public.item_reviews where user_id = '00000000-0000-0000-0000-0000000000f1';
select test.ok((select count(*) from public.item_reviews where household_id = :'hg') = 2,
  'avis : Hugo ne peut pas supprimer l''avis de Gaby');

do $$ begin
  insert into public.item_reviews (household_id, gtin, verdict, user_id)
  select household_id, '00011111111117', 'like', '00000000-0000-0000-0000-0000000000f1' from public.item_reviews limit 1;
  raise exception 'ÉCHEC : avis au nom d''une autre personne';
exception when insufficient_privilege then
  raise notice 'OK avis : impossible de donner un avis au nom d''un autre';
end $$;

select set_config('test.hg', :'hg', false) \g /dev/null
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f3';
select test.ok((select count(*) from public.item_reviews) = 0, 'avis : un autre foyer ne voit rien');
do $$ begin
  insert into public.item_reviews (household_id, gtin, verdict)
  values (current_setting('test.hg')::uuid, '00011111111117', 'like');
  raise exception 'ÉCHEC : avis dans un autre foyer';
exception when insufficient_privilege then
  raise notice 'OK avis : impossible d''écrire dans un autre foyer';
end $$;

-- ---------------------------------------------------------------- Images
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
insert into public.item_images (household_id, gtin, source, url)
values (:'hg', '00062000123456', 'open_food_facts', 'https://images.openfoodfacts.org/images/products/006/200/012/3456/front_fr.3.200.jpg');
select test.ok(exists (select 1 from public.item_images where household_id = :'hg'), 'images : image Open Food Facts enregistrée');

do $$ begin
  insert into public.item_images (household_id, gtin, source, url)
  select household_id, '00011111111117', 'open_food_facts', 'https://exemple.com/image.jpg' from public.item_images limit 1;
  raise exception 'ÉCHEC : image d''un autre site acceptée';
exception when check_violation then
  raise notice 'OK images : seules les images d''Open Food Facts sont acceptées par adresse';
end $$;

select set_config('test.chemin', :'hg' || '/00062000123456.jpg', false) \g /dev/null
update public.item_images set source = 'photo', url = null, storage_path = current_setting('test.chemin')
where household_id = :'hg';
select test.ok((select source from public.item_images where household_id = :'hg') = 'photo',
  'images : remplacée par une photo du foyer');

do $$ begin
  update public.item_images set storage_path = '00000000-0000-0000-0000-000000000000/00062000123456.jpg';
  raise exception 'ÉCHEC : photo rangée hors du dossier du foyer';
exception when check_violation then
  raise notice 'OK images : une photo est rangée dans le dossier de son foyer';
end $$;

-- Photos dans le stockage : le dossier du foyer seulement.
insert into storage.objects (bucket_id, name) values ('photos-produits', current_setting('test.chemin'));
select test.ok((select count(*) from storage.objects) = 1, 'photos : Gaby range une photo dans le dossier du foyer');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('photos-produits', '00000000-0000-0000-0000-000000000000/00062000123456.jpg');
  raise exception 'ÉCHEC : photo rangée dans le dossier d''un autre foyer';
exception when insufficient_privilege then
  raise notice 'OK photos : impossible d''écrire dans le dossier d''un autre foyer';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f2';
select test.ok((select count(*) from storage.objects) = 1, 'photos : Hugo voit la photo du foyer');

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f3';
select test.ok((select count(*) from storage.objects) = 0 and (select count(*) from public.item_images) = 0,
  'photos : un autre foyer ne voit ni la photo ni l''image');

set role anon;
do $$ begin
  perform 1 from public.item_reviews;
  raise exception 'ÉCHEC : un visiteur lit les avis';
exception when insufficient_privilege then
  raise notice 'OK avis : un visiteur non connecté n''y a pas accès';
end $$;

reset role;
\echo 'Tous les tests des images et avis sont passés.'
