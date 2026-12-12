-- Droits sur les tables pour les utilisateurs connectés.
--
-- Les projets Supabase récents ne donnent plus de droits par défaut sur les tables
-- du schéma public. Les règles d'accès (RLS) de la migration 20261211000000 décident
-- quelles lignes chacun voit ; ces droits décident quelles opérations sont possibles.
-- Le rôle anon (visiteur non connecté) ne reçoit aucun droit.

grant select, update on public.households to authenticated;
grant select, delete on public.household_members to authenticated;
-- (update limité à display_name : déjà donné dans la migration 20261211000000)
grant select on public.household_invitations to authenticated;
grant select on public.categories to authenticated;

grant select, insert, update, delete on
  public.locations,
  public.generic_products,
  public.inventory_items,
  public.inventory_checks,
  public.inventory_check_results,
  public.shopping_list_items
to authenticated;
