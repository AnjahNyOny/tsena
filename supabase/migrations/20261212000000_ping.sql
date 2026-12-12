-- Fonction ping() appelée deux fois par semaine par une tâche GitHub Actions
-- (.github/workflows/garder-supabase-actif.yml) : elle fait une vraie requête à la base,
-- ce qui évite la mise en pause d'un projet gratuit inactif pendant une semaine.
-- Elle ne lit aucune donnée : elle renvoie seulement l'heure du serveur.

create function public.ping() returns timestamptz
language sql stable set search_path = '' as $$
  select now();
$$;

revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- Hygiène : les fonctions d'appartenance servent aux règles d'accès des utilisateurs connectés ;
-- un visiteur non connecté n'a pas à pouvoir les appeler.
revoke execute on function public.is_household_member(uuid) from public, anon;
revoke execute on function public.is_household_admin(uuid) from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_admin(uuid) to authenticated;
