import { useCallback, useEffect, useState } from 'react'
import { messageErreur } from '../lib/erreurs'
import { ecrire, lire } from '../lib/stockage'
import { supabase, type Tables } from '../lib/supabase'

export type Article = Tables<'items'>
export type FicheArticle = Pick<Article, 'generic_product_id' | 'name' | 'brand' | 'format_quantity' | 'format_unit' | 'source'>

/**
 * Articles connus par leur code-barres : ceux du catalogue commun et ceux du foyer.
 * Gardés en cache pour reconnaître un code sans réseau (en magasin).
 */
export function useArticles(householdId: string) {
  const cle = `tsena.articles.${householdId}`
  const [articles, setArticles] = useState<Article[]>(() => lire(cle, []))

  const charger = useCallback(async () => {
    const { data } = await supabase.from('items').select('*')
    if (data) {
      setArticles(data)
      ecrire(`tsena.articles.${householdId}`, data)
    }
  }, [householdId])

  useEffect(() => {
    const minuterie = setTimeout(() => void charger(), 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  /** L'article du foyer passe avant l'article commun pour un même code. */
  const trouver = useCallback(
    (gtin: string) =>
      articles.find((a) => a.gtin === gtin && a.household_id === householdId) ??
      articles.find((a) => a.gtin === gtin && a.household_id === null) ??
      null,
    [articles, householdId],
  )

  /**
   * Enregistre ce qu'est un code pour le foyer. Si le code n'était connu que du catalogue
   * commun, le foyer reçoit sa propre fiche, qui passera désormais avant.
   * Renvoie un message d'erreur, ou null si tout va bien.
   */
  const enregistrer = useCallback(
    async (gtin: string, fiche: FicheArticle): Promise<string | null> => {
      const { data, error } = await supabase
        .from('items')
        .upsert({ household_id: householdId, gtin, ...fiche }, { onConflict: 'household_id,gtin' })
        .select('*')
        .single()
      if (error) return messageErreur(error)
      setArticles((liste) => {
        const suivante = [...liste.filter((a) => a.id !== data.id), data]
        ecrire(`tsena.articles.${householdId}`, suivante)
        return suivante
      })
      return null
    },
    [householdId],
  )

  return { articles, trouver, enregistrer, recharger: charger }
}
