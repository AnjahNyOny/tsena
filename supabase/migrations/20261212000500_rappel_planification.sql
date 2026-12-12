-- Planification du rappel des courses : chaque heure, à la minute 0, la base appelle la
-- fonction Edge « rappel-courses », qui envoie les rappels dus (voir la migration précédente).
--
-- La fonction n'exige pas de clé : elle n'envoie que les rappels dont le moment est arrivé,
-- chacun une seule fois, et ne renvoie que des nombres. L'appeler en trop n'a pas d'effet.
--
-- Sans pg_cron (base de test locale), la planification est ignorée.

do $plan$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron ou pg_net absent : planification du rappel ignorée';
    return;
  end if;

  create extension if not exists pg_cron with schema pg_catalog;
  create extension if not exists pg_net with schema extensions;

  perform cron.schedule(
    'rappel-courses',
    '0 * * * *',
    $job$
      select net.http_post(
        url := 'https://ssfynkyjdhqrmigpmzxi.supabase.co/functions/v1/rappel-courses',
        headers := '{"Content-Type": "application/json"}'::jsonb,
        body := '{}'::jsonb,
        timeout_milliseconds := 20000
      )
    $job$
  );
end
$plan$;
