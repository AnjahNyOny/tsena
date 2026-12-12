import { useCallback, useEffect, useState } from 'react'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

/**
 * Clé publique des notifications (VAPID). La clé privée qui va avec n'existe que dans les
 * secrets de la fonction Edge « rappel-courses ». Changer de clé oblige chaque téléphone
 * à réactiver le rappel.
 */
const CLE_PUBLIQUE = 'BCr2i8cpbx26dsoW6Kjp6gLziw4Rh9BtBXQs4uLZ6gVLcvQBl0-g5RQZvSRz6RL6zce1R6ts1-N5Zi0i8BQGV2o'

/**
 * - installer : iPhone dans Safari, il faut ouvrir l'app depuis l'écran d'accueil ;
 * - non-pris-en-charge : navigateur sans notifications ;
 * - refuse : notifications bloquées dans les réglages ;
 * - inactif / actif : rappel désactivé ou activé sur ce téléphone, pour ce foyer.
 */
export type EtatNotifications = 'chargement' | 'installer' | 'non-pris-en-charge' | 'refuse' | 'inactif' | 'actif'

function estIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function estInstallee() {
  return matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

function enOctets(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const brut = atob(base64)
  const octets = new Uint8Array(new ArrayBuffer(brut.length))
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i)
  return octets
}

async function enregistrement() {
  if (!('serviceWorker' in navigator)) return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

export function useNotifications(householdId: string, { compter = false } = {}) {
  const [etat, setEtat] = useState<EtatNotifications>('chargement')
  const [telephones, setTelephones] = useState<number | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)

  const verifier = useCallback(async () => {
    if (compter) {
      const { data } = await supabase.rpc('nombre_telephones_rappel', { p_household_id: householdId })
      if (typeof data === 'number') setTelephones(data)
    }
    if (!('PushManager' in window) || !('Notification' in window)) {
      setEtat(estIOS() && !estInstallee() ? 'installer' : 'non-pris-en-charge')
      return
    }
    if (Notification.permission === 'denied') {
      setEtat('refuse')
      return
    }
    const reg = await enregistrement()
    if (!reg) {
      setEtat('non-pris-en-charge')
      return
    }
    const abonnement = await reg.pushManager.getSubscription()
    if (!abonnement) {
      setEtat('inactif')
      return
    }
    // Ce téléphone est abonné : est-ce au rappel de ce foyer, avec ce compte ?
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('household_id')
      .eq('endpoint', abonnement.endpoint)
      .maybeSingle()
    if (error) setEtat('actif') // hors ligne : on garde ce que dit le téléphone
    else setEtat(data?.household_id === householdId ? 'actif' : 'inactif')
  }, [householdId, compter])

  useEffect(() => {
    const minuterie = setTimeout(() => void verifier(), 0)
    return () => clearTimeout(minuterie)
  }, [verifier])

  /** À appeler directement depuis le toucher du bouton : l'iPhone l'exige pour demander l'autorisation. */
  async function activer() {
    setErreur(null)
    setEnCours(true)
    try {
      const reg = await enregistrement()
      if (!reg) throw new Error('Pas de service worker')
      const options = { userVisibleOnly: true, applicationServerKey: enOctets(CLE_PUBLIQUE) }
      let abonnement: PushSubscription
      try {
        abonnement = await reg.pushManager.subscribe(options)
      } catch (e) {
        // Ancien abonnement fait avec une autre clé : on le remplace.
        if ((e as Error).name !== 'InvalidStateError') throw e
        await (await reg.pushManager.getSubscription())?.unsubscribe()
        abonnement = await reg.pushManager.subscribe(options)
      }
      const cles = abonnement.toJSON().keys ?? {}
      const { error } = await supabase.rpc('enregistrer_abonnement', {
        p_household_id: householdId,
        p_endpoint: abonnement.endpoint,
        p_p256dh: cles.p256dh ?? '',
        p_auth: cles.auth ?? '',
      })
      if (error) {
        setErreur(messageErreur(error))
        return
      }
      await verifier()
    } catch (e) {
      if (Notification.permission === 'denied' || (e as Error).name === 'NotAllowedError') setEtat('refuse')
      else setErreur('Le rappel n’a pas pu être activé sur ce téléphone. Réessaie plus tard.')
    } finally {
      setEnCours(false)
    }
  }

  async function desactiver() {
    setErreur(null)
    setEnCours(true)
    try {
      const abonnement = await (await enregistrement())?.pushManager.getSubscription()
      if (abonnement) {
        const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', abonnement.endpoint)
        if (error) {
          setErreur(messageErreur(error))
          return
        }
        await abonnement.unsubscribe()
      }
      await verifier()
    } finally {
      setEnCours(false)
    }
  }

  return { etat, telephones, erreur, enCours, activer, desactiver }
}
