-- Tests du rappel la veille des courses (migrations 20261212000400 et 0500),
-- exécutés par scripts/tester_schema.sh. Autonome : crée ses propres utilisateurs et foyers.

\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

reset role;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000a3');

create schema if not exists test;
grant usage on schema test to anon, authenticated, service_role;
grant usage on schema public to service_role;
create or replace function test.ok(cond boolean, label text) returns void
language plpgsql as $$
begin
  if not cond then
    raise exception 'ÉCHEC : %', label;
  end if;
  raise notice 'OK %', label;
end;
$$;
grant execute on function test.ok(boolean, text) to anon, authenticated, service_role;

select test.ok(
  (select count(*) from public.households) = (select count(*) from public.shopping_reminders),
  'rappel : chaque foyer existant a sa ligne de rappel');

set role authenticated;

-- Aline et Bruno : même foyer ; Chloé : autre foyer.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.create_household('Foyer A', 'Aline') as ha \gset
select public.create_invitation(:'ha') as code \gset
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select public.join_household(:'code', 'Bruno') \g /dev/null
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
select public.create_household('Foyer C', 'Chloé') as hc \gset
select set_config('test.ha', :'ha', false) \g /dev/null

-- ---------------------------------------------------------------- Date et heure
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select test.ok((select reminder_hour = 18 and next_shopping_date is null
  from public.shopping_reminders where household_id = :'ha'),
  'rappel : un nouveau foyer a sa ligne, à 18 h, sans date');

update public.shopping_reminders set next_shopping_date = current_date + 30
where household_id = :'ha';
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select test.ok((select next_shopping_date = current_date + 30 and sent_for is null
  from public.shopping_reminders where household_id = :'ha'),
  'rappel : Bruno voit la date choisie par Aline, rappel à venir');
update public.shopping_reminders set reminder_hour = 19 where household_id = :'ha';
select test.ok((select reminder_hour = 19 and updated_by = '00000000-0000-0000-0000-0000000000a2'
  from public.shopping_reminders where household_id = :'ha'),
  'rappel : Bruno change l''heure pour tout le foyer');

-- Courses aujourd'hui : le moment du rappel (hier soir) est passé, pas de notification.
update public.shopping_reminders set next_shopping_date = current_date where household_id = :'ha';
select test.ok((select sent_for = current_date from public.shopping_reminders where household_id = :'ha'),
  'rappel : une date dont le rappel est déjà passé ne déclenche rien');

do $$ begin
  update public.shopping_reminders set reminder_hour = 3 where household_id = current_setting('test.ha')::uuid;
  raise exception 'ÉCHEC : heure à 3 h acceptée';
exception when check_violation then
  raise notice 'OK rappel : heure hors de 6 h à 22 h refusée';
end $$;

do $$ begin
  update public.shopping_reminders set sent_for = null;
  raise exception 'ÉCHEC : un membre a changé sent_for';
exception when insufficient_privilege then
  raise notice 'OK rappel : un membre ne peut pas marquer le rappel envoyé ou non';
end $$;

do $$ begin
  update public.shopping_reminders set time_zone = 'Europe/Paris';
  raise exception 'ÉCHEC : un membre a changé le fuseau';
exception when insufficient_privilege then
  raise notice 'OK rappel : un membre ne peut pas changer le fuseau';
end $$;

do $$ begin
  insert into public.shopping_reminders (household_id) values (gen_random_uuid());
  raise exception 'ÉCHEC : un membre a créé une ligne de rappel';
exception when insufficient_privilege then
  raise notice 'OK rappel : les lignes de rappel ne se créent pas à la main';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
select test.ok((select count(*) from public.shopping_reminders where household_id = :'ha') = 0,
  'rappel : Chloé ne voit pas le rappel d''un autre foyer');
update public.shopping_reminders set next_shopping_date = current_date + 2 where household_id = :'ha';
reset role;
select test.ok((select next_shopping_date = current_date from public.shopping_reminders where household_id = :'ha'),
  'rappel : Chloé ne peut pas changer la date d''un autre foyer');
set role authenticated;

-- ---------------------------------------------------------------- Abonnements
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.enregistrer_abonnement(:'ha', 'https://web.push.apple.com/aline', 'cle-a', 'auth-a') \g /dev/null
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select public.enregistrer_abonnement(:'ha', 'https://fcm.googleapis.com/bruno', 'cle-b', 'auth-b') \g /dev/null
select test.ok((select count(*) from public.push_subscriptions) = 1,
  'abonnements : Bruno ne voit que le sien');
select test.ok(public.nombre_telephones_rappel(:'ha') = 2,
  'abonnements : 2 téléphones du foyer comptés');

do $$ begin
  insert into public.push_subscriptions (household_id, endpoint, p256dh, auth)
  values (current_setting('test.ha')::uuid, 'https://x.example/y', 'k', 'a');
  raise exception 'ÉCHEC : ajout direct d''un abonnement';
exception when insufficient_privilege then
  raise notice 'OK abonnements : ajout seulement par enregistrer_abonnement';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
select test.ok(public.nombre_telephones_rappel(:'ha') is null,
  'abonnements : Chloé ne compte pas les téléphones d''un autre foyer');
select public.enregistrer_abonnement(:'hc', 'https://web.push.apple.com/chloe', 'cle-c', 'auth-c') \g /dev/null

do $$ begin
  perform public.enregistrer_abonnement(current_setting('test.ha')::uuid, 'https://web.push.apple.com/intrus', 'k', 'a');
  raise exception 'ÉCHEC : Chloé abonnée au rappel d''un autre foyer';
exception when insufficient_privilege then
  raise notice 'OK abonnements : impossible de s''abonner au rappel d''un autre foyer';
end $$;

-- Même téléphone, autre compte : l'abonnement passe à Chloé (un foyer à la fois par téléphone).
select public.enregistrer_abonnement(:'hc', 'https://fcm.googleapis.com/bruno', 'cle-b2', 'auth-b2') \g /dev/null
select test.ok(public.nombre_telephones_rappel(:'hc') = 2,
  'abonnements : un téléphone repris par un autre compte change de foyer');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select test.ok(public.nombre_telephones_rappel(:'ha') = 1,
  'abonnements : l''ancien foyer ne compte plus ce téléphone');

do $$ begin
  perform * from public.prendre_rappels_dus();
  raise exception 'ÉCHEC : un membre a pris les rappels';
exception when insufficient_privilege then
  raise notice 'OK envoi : réservé à la fonction Edge';
end $$;

delete from public.push_subscriptions where endpoint = 'https://web.push.apple.com/aline';
select test.ok(public.nombre_telephones_rappel(:'ha') = 0, 'abonnements : Aline retire son téléphone');
select public.enregistrer_abonnement(:'ha', 'https://web.push.apple.com/aline', 'cle-a', 'auth-a') \g /dev/null

-- ---------------------------------------------------------------- Envoi
reset role;
-- Rappel dû maintenant pour le foyer A : courses demain (heure locale), rappel à 6 h.
-- Le fuseau est choisi pour qu'il soit au moins 6 h sur place (Toronto ou Tokyo).
select case when extract(hour from now() at time zone 'America/Toronto') >= 6
  then 'America/Toronto' else 'Asia/Tokyo' end as fuseau \gset
alter table public.shopping_reminders disable trigger shopping_reminders_prepare;
update public.shopping_reminders
set time_zone = :'fuseau', reminder_hour = 6, sent_for = null,
    next_shopping_date = (now() at time zone :'fuseau')::date + 1
where household_id = :'ha';
-- Foyer C : courses dans 10 jours, rien à envoyer.
update public.shopping_reminders set next_shopping_date = current_date + 10, sent_for = null
where household_id = :'hc';
alter table public.shopping_reminders enable trigger shopping_reminders_prepare;

insert into public.shopping_list_items (household_id, label) values
  (:'ha', 'Lait'), (:'ha', 'Pain'), (:'ha', 'Œufs');
insert into public.shopping_list_items (household_id, label, status) values (:'ha', 'Riz', 'bought');

set role service_role;
create temp table envoi as select * from public.prendre_rappels_dus();
select test.ok((select count(*) from envoi) = 1 and (select endpoint from envoi) = 'https://web.push.apple.com/aline',
  'envoi : le rappel dû part vers le téléphone du foyer');
select test.ok((select articles_a_acheter from envoi) = 3,
  'envoi : la notification compte les 3 articles à acheter');
select test.ok((select count(*) from public.prendre_rappels_dus()) = 0,
  'envoi : un rappel ne part qu''une fois');
reset role;
select test.ok((select sent_for = next_shopping_date from public.shopping_reminders where household_id = :'ha'),
  'envoi : le rappel est marqué envoyé');

-- Nouvelle date : le rappel repart pour cette date.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
update public.shopping_reminders set next_shopping_date = current_date + 20 where household_id = :'ha';
select test.ok((select sent_for is null from public.shopping_reminders where household_id = :'ha'),
  'rappel : changer la date réarme le rappel');

reset role;
delete from public.households where id = :'hc';
select test.ok((select count(*) from public.push_subscriptions where household_id = :'hc') = 0
  and (select count(*) from public.shopping_reminders where household_id = :'hc') = 0,
  'rappel : supprimer un foyer retire son rappel et ses abonnements');
