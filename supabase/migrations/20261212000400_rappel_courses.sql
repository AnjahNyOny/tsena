-- Rappel la veille des courses.
--
-- La date des prochaines courses est saisie à chaque fois (elle varie trop pour un jour fixe),
-- commune à tout le foyer. La veille, à l'heure choisie (18 h par défaut, heure du Québec),
-- une notification part vers chaque téléphone du foyer où le rappel est activé.
--
-- L'envoi est fait par la fonction Edge « rappel-courses », appelée chaque heure
-- (planification : migration suivante). Elle prend les rappels dus avec
-- public.prendre_rappels_dus(), qui les marque envoyés pour ne jamais les envoyer deux fois.

-- ---------------------------------------------------------------------------
-- Date des courses et heure du rappel (une ligne par foyer)
-- ---------------------------------------------------------------------------

create table public.shopping_reminders (
  household_id uuid primary key references public.households (id) on delete cascade,
  next_shopping_date date,
  reminder_hour smallint not null default 18 check (reminder_hour between 6 and 22),
  time_zone text not null default 'America/Toronto',
  -- Date des courses pour laquelle le rappel est parti, ou ne partira pas (moment déjà passé).
  sent_for date,
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

/** Moment du rappel : la veille de la date, à l'heure choisie, dans le fuseau du foyer. */
create function public.moment_rappel(d date, heure smallint, fuseau text) returns timestamptz
language sql stable set search_path = '' as $$
  select ((d - 1)::timestamp + make_interval(hours => heure)) at time zone fuseau
$$;

-- Une date choisie quand le moment du rappel est déjà passé (courses demain, choisies à 20 h)
-- ne déclenche pas de notification : la personne est déjà dans l'app.
create function public.shopping_reminders_prepare() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_by := coalesce(auth.uid(), old.updated_by);
    new.updated_at := now();
    if new.next_shopping_date is distinct from old.next_shopping_date then
      new.sent_for := null;
    end if;
  end if;
  if new.next_shopping_date is not null
     and new.sent_for is distinct from new.next_shopping_date
     and now() >= public.moment_rappel(new.next_shopping_date, new.reminder_hour, new.time_zone) then
    new.sent_for := new.next_shopping_date;
  end if;
  return new;
end;
$$;

create trigger shopping_reminders_prepare before insert or update on public.shopping_reminders
  for each row execute function public.shopping_reminders_prepare();

-- Chaque foyer a sa ligne, créée avec lui.
create function public.households_create_reminder() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shopping_reminders (household_id) values (new.id);
  return new;
end;
$$;

create trigger households_create_reminder after insert on public.households
  for each row execute function public.households_create_reminder();

insert into public.shopping_reminders (household_id) select id from public.households;

alter table public.shopping_reminders enable row level security;

create policy "membres voient le rappel" on public.shopping_reminders
  for select to authenticated using (public.is_household_member(household_id));
create policy "membres changent le rappel" on public.shopping_reminders
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- Les membres ne changent que la date et l'heure ; le reste est tenu par la base.
grant select on public.shopping_reminders to authenticated;
grant update (next_shopping_date, reminder_hour) on public.shopping_reminders to authenticated;

-- ---------------------------------------------------------------------------
-- Téléphones abonnés aux notifications
-- ---------------------------------------------------------------------------

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 1 and 200),
  auth text not null check (length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);

create index push_subscriptions_household_idx on public.push_subscriptions (household_id);

alter table public.push_subscriptions enable row level security;

-- Chacun voit et retire seulement les abonnements de ses téléphones ;
-- l'ajout passe par public.enregistrer_abonnement().
create policy "chacun voit ses abonnements" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "chacun retire ses abonnements" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.push_subscriptions to authenticated;

/**
 * Abonne ce téléphone au rappel du foyer. Un téléphone ne reçoit le rappel que d'un foyer
 * à la fois : l'abonnement existant pour la même adresse (autre foyer, autre compte sur le
 * même téléphone) est remplacé. Posséder l'adresse prouve qu'on tient le téléphone.
 */
create function public.enregistrer_abonnement(
  p_household_id uuid, p_endpoint text, p_p256dh text, p_auth text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_household_member(p_household_id) then
    raise exception 'Tu ne fais pas partie de ce foyer.' using errcode = '42501';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (household_id, user_id, endpoint, p256dh, auth)
  values (p_household_id, auth.uid(), p_endpoint, p_p256dh, p_auth);
end;
$$;

/** Nombre de téléphones du foyer où le rappel est activé. */
create function public.nombre_telephones_rappel(p_household_id uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case when public.is_household_member(p_household_id)
    then (select count(*)::integer from public.push_subscriptions where household_id = p_household_id)
  end
$$;

revoke execute on function public.enregistrer_abonnement(uuid, text, text, text) from public, anon;
revoke execute on function public.nombre_telephones_rappel(uuid) from public, anon;
grant execute on function public.enregistrer_abonnement(uuid, text, text, text) to authenticated;
grant execute on function public.nombre_telephones_rappel(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Envoi (réservé à la fonction Edge, avec la clé service_role)
-- ---------------------------------------------------------------------------

/**
 * Marque envoyés les rappels dont le moment est arrivé (entre la veille à l'heure choisie
 * et le jour des courses) et renvoie, pour chacun, ce que dit la notification et les
 * téléphones à prévenir. Un rappel manqué (panne) n'est pas envoyé le jour même.
 */
create function public.prendre_rappels_dus()
returns table (
  household_id uuid,
  articles_a_acheter integer,
  produits_a_consommer integer,
  subscription_id uuid,
  endpoint text,
  p256dh text,
  auth text
)
language sql security definer set search_path = '' as $$
  with dus as (
    update public.shopping_reminders r
    set sent_for = r.next_shopping_date
    where r.next_shopping_date is not null
      and r.sent_for is distinct from r.next_shopping_date
      and now() >= public.moment_rappel(r.next_shopping_date, r.reminder_hour, r.time_zone)
      and now() < r.next_shopping_date::timestamp at time zone r.time_zone
    returning r.household_id, r.time_zone
  )
  select
    d.household_id,
    (select count(*)::integer from public.shopping_list_items l
      where l.household_id = d.household_id and l.status = 'pending'),
    -- Comme le bandeau de l'inventaire : périmé ou à consommer dans les 3 jours.
    (select count(*)::integer from public.inventory_items i
      where i.household_id = d.household_id and i.stock_state <> 'out'
        and i.expires_on <= (now() at time zone d.time_zone)::date + 3),
    s.id, s.endpoint, s.p256dh, s.auth
  from dus d
  join public.push_subscriptions s on s.household_id = d.household_id
$$;

revoke execute on function public.prendre_rappels_dus() from public, anon, authenticated;
grant execute on function public.prendre_rappels_dus() to service_role;
-- La fonction Edge retire les abonnements que le service de notifications déclare expirés.
grant select, delete on public.push_subscriptions to service_role;
