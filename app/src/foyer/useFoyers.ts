import { useCallback, useEffect, useState } from 'react'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

export type Appartenance = {
  householdId: string
  householdName: string
  role: 'admin' | 'member'
  displayName: string
}

const CLE_FOYER_ACTIF = 'tsena.foyer-actif'

/** Foyers dont l'utilisateur est membre, et foyer actif (mémorisé sur le téléphone). */
export function useFoyers(userId: string) {
  const [foyers, setFoyers] = useState<Appartenance[]>([])
  const [actifId, setActifId] = useState<string | null>(() => localStorage.getItem(CLE_FOYER_ACTIF))
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState<string | null>(null)

  const lireAppartenances = useCallback(
    () =>
      supabase
        .from('household_members')
        .select('household_id, role, display_name, households(name)')
        .eq('user_id', userId)
        .order('joined_at'),
    [userId],
  )

  const appliquer = useCallback((resultat: Awaited<ReturnType<typeof lireAppartenances>>) => {
    const { data, error } = resultat
    if (error) {
      setErreur(messageErreur(error))
    } else {
      setErreur(null)
      setFoyers(
        data.map((m) => ({
          householdId: m.household_id,
          householdName: m.households?.name ?? 'Foyer',
          role: m.role,
          displayName: m.display_name,
        })),
      )
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let annule = false
    lireAppartenances().then((resultat) => {
      if (!annule) appliquer(resultat)
    })
    return () => {
      annule = true
    }
  }, [lireAppartenances, appliquer])

  const recharger = useCallback(async () => appliquer(await lireAppartenances()), [lireAppartenances, appliquer])

  const choisir = useCallback((householdId: string) => {
    localStorage.setItem(CLE_FOYER_ACTIF, householdId)
    setActifId(householdId)
  }, [])

  const actif = foyers.find((f) => f.householdId === actifId) ?? foyers[0] ?? null

  return { foyers, actif, choisir, recharger, loading, erreur }
}
