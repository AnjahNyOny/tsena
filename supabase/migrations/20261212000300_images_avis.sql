-- Images et avis des articles (produits précis identifiés par leur code-barres).
--
-- Les deux sont propres à chaque foyer et repérés par le code-barres (GTIN-14) :
-- un avis vaut pour l'article commun comme pour la fiche du foyer qui le remplace.
--
-- Image : soit l'adresse d'une image d'Open Food Facts, soit une photo prise par la
-- famille, rangée dans le compartiment privé « photos-produits » sous <foyer>/<code>.jpg.
-- Avis : « on aime » ou « à éviter », avec un commentaire facultatif ; un avis par
-- personne et par article (le dernier remplace le précédent).

create type public.item_image_source as enum ('open_food_facts', 'photo');
create type public.review_verdict as enum ('like', 'avoid');

-- ---------------------------------------------------------------------------
-- Images
-- ---------------------------------------------------------------------------

create table public.item_images (
  household_id uuid not null references public.households (id) on delete cascade,
  gtin text not null check (gtin ~ '^[0-9]{14}$'),
  source public.item_image_source not null,
  url text check (url is null or (url ~ '^https://images\.openfoodfacts\.org/' and length(url) <= 300)),
  storage_path text check (storage_path is null or storage_path ~ '^[0-9a-f-]{36}/[0-9]{14}\.jpg$'),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (household_id, gtin),
  check ((source = 'open_food_facts') = (url is not null)),
  check ((source = 'photo') = (storage_path is not null)),
  -- Une photo du foyer est rangée dans le dossier du foyer.
  check (storage_path is null or split_part(storage_path, '/', 1) = household_id::text)
);

create trigger item_images_updated_at before update on public.item_images
  for each row execute function public.set_updated_at();

alter table public.item_images enable row level security;

create policy "membres gèrent les images" on public.item_images
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

grant select, insert, update, delete on public.item_images to authenticated;

-- ---------------------------------------------------------------------------
-- Avis
-- ---------------------------------------------------------------------------

create table public.item_reviews (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  gtin text not null check (gtin ~ '^[0-9]{14}$'),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  verdict public.review_verdict not null,
  comment text check (comment is null or length(trim(comment)) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, gtin, user_id)
);

create index item_reviews_household_idx on public.item_reviews (household_id);

create trigger item_reviews_updated_at before update on public.item_reviews
  for each row execute function public.set_updated_at();

alter table public.item_reviews enable row level security;

-- Tout le foyer voit les avis ; chacun n'écrit, ne modifie et ne supprime que les siens.
create policy "membres voient les avis" on public.item_reviews
  for select to authenticated
  using (public.is_household_member(household_id));
create policy "chacun donne son avis" on public.item_reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_household_member(household_id));
create policy "chacun modifie son avis" on public.item_reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_household_member(household_id));
create policy "chacun retire son avis" on public.item_reviews
  for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.item_reviews to authenticated;

-- ---------------------------------------------------------------------------
-- Photos des produits (Supabase Storage)
-- ---------------------------------------------------------------------------

-- Compartiment privé : JPEG seulement, 1 Mo au plus (l'app réduit les photos à ~50 Ko).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos-produits', 'photos-produits', false, 1048576, array['image/jpeg']);

-- Le premier dossier du chemin est le foyer : seuls ses membres lisent et écrivent.
create policy "membres lisent les photos du foyer" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos-produits'
         and (storage.foldername(name))[1] in
           (select m.household_id::text from public.household_members m where m.user_id = (select auth.uid())));
create policy "membres ajoutent des photos au foyer" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos-produits'
              and (storage.foldername(name))[1] in
                (select m.household_id::text from public.household_members m where m.user_id = (select auth.uid())));
create policy "membres remplacent les photos du foyer" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos-produits'
         and (storage.foldername(name))[1] in
           (select m.household_id::text from public.household_members m where m.user_id = (select auth.uid())))
  with check (bucket_id = 'photos-produits'
              and (storage.foldername(name))[1] in
                (select m.household_id::text from public.household_members m where m.user_id = (select auth.uid())));
create policy "membres suppriment les photos du foyer" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos-produits'
         and (storage.foldername(name))[1] in
           (select m.household_id::text from public.household_members m where m.user_id = (select auth.uid())));
