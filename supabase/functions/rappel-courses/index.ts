// Fonction Edge « rappel-courses » : envoie la notification de la veille des courses.
//
// Appelée chaque heure par la base (pg_cron, migration 20261212000500). Elle prend les
// rappels dus avec public.prendre_rappels_dus(), qui les marque envoyés : un appel en trop
// n'envoie rien de plus. Elle ne renvoie que des nombres.
//
// Secrets (supabase secrets set, jamais dans le dépôt) : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const ADRESSE_APP = 'https://tsena.anjahnyonyliantsoa-c2a.workers.dev'

type RappelDu = {
  household_id: string
  articles_a_acheter: number
  produits_a_consommer: number
  subscription_id: string
  endpoint: string
  p256dh: string
  auth: string
}

/** « 1 article », « 3 articles ». */
function compter(n: number, mot: string) {
  return `${n} ${mot}${n > 1 ? 's' : ''}`
}

export function texteRappel(articles: number, aConsommer: number): string {
  const morceaux = [articles > 0 ? `${compter(articles, 'article')} sur la liste` : 'La liste est vide']
  if (aConsommer > 0) morceaux.push(`${compter(aConsommer, 'produit')} à consommer bientôt`)
  return `${morceaux.join(', ')}. Prends 3 minutes pour vérifier le frigo et le garde-manger.`
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('POST seulement', { status: 405 })

  const publique = Deno.env.get('VAPID_PUBLIC_KEY')
  const privee = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!publique || !privee) return Response.json({ erreur: 'clés VAPID absentes' }, { status: 500 })
  webpush.setVapidDetails(ADRESSE_APP, publique, privee)

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  const { data, error } = await supabase.rpc('prendre_rappels_dus')
  if (error) return Response.json({ erreur: error.message }, { status: 500 })
  const dus = (data ?? []) as RappelDu[]

  let envoyes = 0
  const expires: string[] = []
  await Promise.all(
    dus.map(async (r) => {
      const message = {
        titre: 'Courses demain',
        corps: texteRappel(r.articles_a_acheter, r.produits_a_consommer),
        url: '/?onglet=verifier',
      }
      try {
        await webpush.sendNotification(
          { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
          JSON.stringify(message),
          // Gardé 12 h par le service de notifications si le téléphone est éteint.
          { TTL: 12 * 3600, urgency: 'normal', topic: 'rappel-courses' },
        )
        envoyes++
      } catch (e) {
        const statut = (e as { statusCode?: number }).statusCode
        // 404 / 410 : l'abonnement n'existe plus (app supprimée, autorisation retirée).
        if (statut === 404 || statut === 410) expires.push(r.subscription_id)
        else console.error('envoi échoué', statut, (e as Error).message)
      }
    }),
  )

  if (expires.length > 0) await supabase.from('push_subscriptions').delete().in('id', expires)

  return Response.json({ foyers: new Set(dus.map((r) => r.household_id)).size, envoyes, retires: expires.length })
})
