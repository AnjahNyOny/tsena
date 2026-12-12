import { useCallback, useEffect, useState } from 'react'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

/** Date des prochaines courses et heure du rappel, communes au foyer. */
export type Rappel = { next_shopping_date: string | null; reminder_hour: number; sent_for: string | null }

const COLONNES = 'next_shopping_date, reminder_hour, sent_for'
const cle = (householdId: string) => `tsena.rappel.${householdId}`

function lireCache(householdId: string): Rappel | null {
  try {
    const texte = localStorage.getItem(cle(householdId))
    return texte ? (JSON.parse(texte) as Rappel) : null
  } catch {
    return null
  }
}

export function useRappel(householdId: string) {
  const [rappel, setRappel] = useState<Rappel | null>(() => lireCache(householdId))
  const [erreur, setErreur] = useState<string | null>(null)

  const garder = useCallback(
    (r: Rappel) => {
      setRappel(r)
      localStorage.setItem(cle(householdId), JSON.stringify(r))
    },
    [householdId],
  )

  const charger = useCallback(async () => {
    const { data, error } = await supabase
      .from('shopping_reminders')
      .select(COLONNES)
      .eq('household_id', householdId)
      .maybeSingle()
    if (error) {
      if (navigator.onLine) setErreur(messageErreur(error))
      return
    }
    if (data) garder(data)
  }, [householdId, garder])

  // Un autre membre a pu changer la date : on relit au retour dans l'app.
  useEffect(() => {
    const minuterie = setTimeout(() => void charger(), 0)
    const auRetour = () => {
      if (document.visibilityState === 'visible') void charger()
    }
    document.addEventListener('visibilitychange', auRetour)
    return () => {
      clearTimeout(minuterie)
      document.removeEventListener('visibilitychange', auRetour)
    }
  }, [charger])

  const modifier = useCallback(
    async (changement: { next_shopping_date?: string | null; reminder_hour?: number }) => {
      setErreur(null)
      const { data, error } = await supabase
        .from('shopping_reminders')
        .update(changement)
        .eq('household_id', householdId)
        .select(COLONNES)
        .single()
      if (error) {
        setErreur(navigator.onLine ? messageErreur(error) : 'Pas de réseau : réessaie quand tu seras connecté.')
        return false
      }
      garder(data)
      return true
    },
    [householdId, garder],
  )

  return { rappel, erreur, modifier }
}
