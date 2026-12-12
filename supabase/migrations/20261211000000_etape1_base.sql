-- Étape 1 (Base) : foyers, membres, invitations, emplacements, catégories,
-- produits génériques, inventaire, vérifications et liste de courses.
--
-- Principes (voir docs/architecture.md) :
--   * chaque donnée privée porte un household_id, et la sécurité par ligne (RLS)
--     limite l'accès aux membres du foyer ;
--   * le stock se tient par états (full / low / out), la quantité est facultative ;
--   * un produit qui passe à « bas » ou « fini » entre automatiquement dans la liste ;
--   * un article coché « acheté » remet le produit à « plein » dans l'inventaire.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.member_role as enum ('admin', 'member');
create type public.stock_state as enum ('full', 'low', 'out');
create type public.reference_unit as enum ('each', 'kg', 'l');
create type public.location_kind as enum ('fridge', 'freezer', 'pantry', 'storage', 'other');
create type public.list_status as enum ('pending', 'bought');
create type public.list_origin as enum ('manual', 'auto', 'check');

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Foyers et membres
-- ---------------------------------------------------------------------------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'member',
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index household_members_user_idx on public.household_members (user_id);

create table public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);

create index household_invitations_household_idx on public.household_invitations (household_id);

-- Fonctions d'appartenance, utilisées par les règles d'accès.
-- SECURITY DEFINER pour lire household_members sans repasser par ses propres règles.
create function public.is_household_member(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
  );
$$;

create function public.is_household_admin(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Emplacements
-- ---------------------------------------------------------------------------

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  kind public.location_kind not null default 'other',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (household_id, id),
  unique (household_id, name)
);

-- ---------------------------------------------------------------------------
-- Catalogue : catégories de budget et produits génériques
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order integer not null default 0
);

-- household_id NULL = catalogue commun (fourni avec l'app, en lecture seule) ;
-- sinon, produit créé par le foyer et visible de lui seul.
create table public.generic_products (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  category_id uuid not null references public.categories (id),
  reference_unit public.reference_unit not null default 'each',
  suggested_location public.location_kind,
  is_price_regulated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (household_id, name)
);

create index generic_products_household_idx on public.generic_products (household_id);

create trigger generic_products_updated_at before update on public.generic_products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Inventaire
-- ---------------------------------------------------------------------------

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  generic_product_id uuid not null references public.generic_products (id) on delete cascade,
  location_id uuid,
  stock_state public.stock_state not null default 'full',
  track_quantity boolean not null default false,
  quantity numeric(10, 3) check (quantity >= 0),
  min_quantity numeric(10, 3) check (min_quantity >= 0),
  expires_on date,
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  unique (household_id, generic_product_id),
  foreign key (household_id, location_id) references public.locations (household_id, id)
    on delete set null (location_id)
);

create index inventory_items_product_idx on public.inventory_items (generic_product_id);

-- Quand on suit la quantité, l'état se déduit de la quantité et du seuil.
create function public.inventory_items_derive_state() returns trigger
language plpgsql as $$
begin
  if new.track_quantity and new.quantity is not null then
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

create trigger inventory_items_derive_state before insert or update on public.inventory_items
  for each row execute function public.inventory_items_derive_state();

create trigger inventory_items_updated_at before update on public.inventory_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Vérifications d'inventaire
-- ---------------------------------------------------------------------------

create table public.inventory_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  location_id uuid,
  started_by uuid references auth.users (id) on delete set null default auth.uid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (household_id, id),
  foreign key (household_id, location_id) references public.locations (household_id, id)
    on delete set null (location_id)
);

create index inventory_checks_household_idx on public.inventory_checks (household_id, started_at desc);

create table public.inventory_check_results (
  check_id uuid not null,
  inventory_item_id uuid not null,
  household_id uuid not null,
  previous_state public.stock_state not null,
  new_state public.stock_state not null,
  recorded_at timestamptz not null default now(),
  primary key (check_id, inventory_item_id),
  foreign key (household_id, check_id) references public.inventory_checks (household_id, id)
    on delete cascade,
  foreign key (household_id, inventory_item_id) references public.inventory_items (household_id, id)
    on delete cascade
);

-- ---------------------------------------------------------------------------
-- Liste de courses
-- ---------------------------------------------------------------------------

create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  generic_product_id uuid references public.generic_products (id) on delete set null,
  label text check (label is null or length(trim(label)) between 1 and 80),
  quantity numeric(10, 3) check (quantity > 0),
  note text check (note is null or length(note) <= 200),
  status public.list_status not null default 'pending',
  origin public.list_origin not null default 'manual',
  added_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  checked_by uuid references auth.users (id) on delete set null,
  checked_at timestamptz,
  updated_at timestamptz not null default now(),
  check (generic_product_id is not null or label is not null)
);

-- Anti-doublon : un seul article « à acheter » par produit et par foyer.
create unique index shopping_list_one_pending_per_product
  on public.shopping_list_items (household_id, generic_product_id)
  where status = 'pending' and generic_product_id is not null;

create index shopping_list_household_idx on public.shopping_list_items (household_id, status);

create function public.shopping_list_items_track_check() returns trigger
language plpgsql as $$
begin
  if new.status = 'bought' and old.status is distinct from 'bought' then
    new.checked_at := now();
    new.checked_by := auth.uid();
  elsif new.status = 'pending' then
    new.checked_at := null;
    new.checked_by := null;
  end if;
  return new;
end;
$$;

create trigger shopping_list_items_track_check before update on public.shopping_list_items
  for each row execute function public.shopping_list_items_track_check();

create trigger shopping_list_items_updated_at before update on public.shopping_list_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Boucle inventaire ↔ liste
-- ---------------------------------------------------------------------------

-- Un produit qui devient « bas » ou « fini » entre dans la liste (s'il n'y est pas déjà).
create function public.inventory_items_add_to_list() returns trigger
language plpgsql as $$
begin
  if new.stock_state in ('low', 'out')
     and (tg_op = 'INSERT' or old.stock_state is distinct from new.stock_state) then
    insert into public.shopping_list_items (household_id, generic_product_id, origin)
    values (new.household_id, new.generic_product_id, 'auto')
    on conflict (household_id, generic_product_id)
      where status = 'pending' and generic_product_id is not null
      do nothing;
  end if;
  return null;
end;
$$;

create trigger inventory_items_add_to_list after insert or update on public.inventory_items
  for each row execute function public.inventory_items_add_to_list();

-- Un article coché « acheté » remet le produit à « plein » (et ajoute la quantité si on la suit).
create function public.shopping_list_items_restock() returns trigger
language plpgsql as $$
begin
  if new.status = 'bought' and old.status is distinct from 'bought'
     and new.generic_product_id is not null then
    -- Nouveau produit dans l'inventaire : rangé à l'emplacement suggéré par le catalogue.
    insert into public.inventory_items (household_id, generic_product_id, stock_state, location_id)
    values (
      new.household_id, new.generic_product_id, 'full',
      (select l.id
       from public.locations l
       join public.generic_products g on g.suggested_location = l.kind
       where l.household_id = new.household_id and g.id = new.generic_product_id
       order by l.sort_order
       limit 1)
    )
    on conflict (household_id, generic_product_id) do update
      set stock_state = 'full',
          quantity = case
            when public.inventory_items.track_quantity and new.quantity is not null
              then coalesce(public.inventory_items.quantity, 0) + new.quantity
            else public.inventory_items.quantity
          end;
  end if;
  return null;
end;
$$;

create trigger shopping_list_items_restock after update on public.shopping_list_items
  for each row execute function public.shopping_list_items_restock();

-- ---------------------------------------------------------------------------
-- Fonctions appelées par l'app
-- ---------------------------------------------------------------------------

-- Crée un foyer, en fait l'utilisateur administrateur et crée les emplacements de base.
create function public.create_household(p_name text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;

  insert into public.households (name, created_by)
  values (trim(p_name), v_user)
  returning id into v_household;

  insert into public.household_members (household_id, user_id, role, display_name)
  values (v_household, v_user, 'admin', trim(p_display_name));

  insert into public.locations (household_id, name, kind, sort_order) values
    (v_household, 'Frigo', 'fridge', 1),
    (v_household, 'Congélateur', 'freezer', 2),
    (v_household, 'Garde-manger', 'pantry', 3),
    (v_household, 'Rangement', 'storage', 4);

  return v_household;
end;
$$;

-- Crée un code d'invitation à usage unique, valable 7 jours. Réservé aux administrateurs.
create function public.create_invitation(p_household_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
begin
  if not public.is_household_admin(p_household_id) then
    raise exception 'Réservé aux administrateurs du foyer' using errcode = '42501';
  end if;

  insert into public.household_invitations (household_id, code, created_by)
  values (p_household_id, v_code, auth.uid());

  return v_code;
end;
$$;

-- Rejoint un foyer avec un code d'invitation.
create function public.join_household(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_invitation public.household_invitations;
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;

  select * into v_invitation
  from public.household_invitations
  where code = upper(replace(trim(p_code), '-', ''))
    and used_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Code d''invitation invalide ou expiré' using errcode = 'P0002';
  end if;

  insert into public.household_members (household_id, user_id, role, display_name)
  values (v_invitation.household_id, v_user, 'member', trim(p_display_name))
  on conflict (household_id, user_id) do nothing;

  update public.household_invitations
  set used_by = v_user, used_at = now()
  where id = v_invitation.id;

  return v_invitation.household_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Règles d'accès (RLS)
-- ---------------------------------------------------------------------------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invitations enable row level security;
alter table public.locations enable row level security;
alter table public.categories enable row level security;
alter table public.generic_products enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_checks enable row level security;
alter table public.inventory_check_results enable row level security;
alter table public.shopping_list_items enable row level security;

-- Foyers : visibles par leurs membres, modifiables par les administrateurs.
-- La création passe par create_household().
create policy "membres lisent leur foyer" on public.households
  for select to authenticated using (public.is_household_member(id));
create policy "admins modifient leur foyer" on public.households
  for update to authenticated
  using (public.is_household_admin(id)) with check (public.is_household_admin(id));

-- Membres : chacun voit les membres de son foyer, change son propre nom,
-- et peut quitter le foyer ; un administrateur peut retirer un membre.
create policy "membres se voient" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
create policy "chacun change son nom" on public.household_members
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "quitter ou retirer" on public.household_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_household_admin(household_id));

-- Seul le nom affiché est modifiable directement (pas le rôle).
revoke update on public.household_members from anon, authenticated;
grant update (display_name) on public.household_members to authenticated;

-- Invitations : visibles par les administrateurs ; création et usage par les fonctions.
create policy "admins voient les invitations" on public.household_invitations
  for select to authenticated using (public.is_household_admin(household_id));

-- Emplacements, inventaire, vérifications : réservés aux membres du foyer.
create policy "membres gèrent les emplacements" on public.locations
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "membres gèrent les vérifications" on public.inventory_checks
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "membres gèrent les résultats de vérification" on public.inventory_check_results
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- Catégories : lecture seule pour tous les utilisateurs connectés.
create policy "catégories lisibles" on public.categories
  for select to authenticated using (true);

-- Produits génériques : catalogue commun lisible par tous ; produits du foyer gérés par ses membres.
create policy "produits visibles" on public.generic_products
  for select to authenticated
  using (household_id is null or public.is_household_member(household_id));
create policy "membres ajoutent des produits" on public.generic_products
  for insert to authenticated
  with check (household_id is not null and public.is_household_member(household_id));
create policy "membres modifient leurs produits" on public.generic_products
  for update to authenticated
  using (household_id is not null and public.is_household_member(household_id))
  with check (household_id is not null and public.is_household_member(household_id));
create policy "membres suppriment leurs produits" on public.generic_products
  for delete to authenticated
  using (household_id is not null and public.is_household_member(household_id));

-- Inventaire et liste : réservés aux membres, et seulement avec un produit
-- du catalogue commun ou du foyer.
create policy "membres gèrent l'inventaire" on public.inventory_items
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and exists (
      select 1 from public.generic_products g
      where g.id = generic_product_id
        and (g.household_id is null or g.household_id = inventory_items.household_id)
    )
  );

create policy "membres gèrent la liste" on public.shopping_list_items
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and (
      generic_product_id is null
      or exists (
        select 1 from public.generic_products g
        where g.id = generic_product_id
          and (g.household_id is null or g.household_id = shopping_list_items.household_id)
      )
    )
  );

-- Les fonctions appelées par l'app exigent une connexion.
revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.create_invitation(uuid) from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.create_invitation(uuid) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Temps réel : la liste et l'inventaire se synchronisent entre les téléphones.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.shopping_list_items, public.inventory_items;
