import { useCallback, useEffect, useRef, useState } from 'react'
import { messageErreur } from '../lib/erreurs'
import { ecrire, lire } from '../lib/stockage'
import { supabase, type Tables } from '../lib/supabase'
import { COLONNES_MESURE, type Mesure, type NouvelleMesure } from './mesure'

export type Element = Tables<'inventory_items'>
export type Etat = Element['stock_state']
export type Emplacement = Pick<Tables<'locations'>, 'id' | 'name' | 'kind' | 'sort_order'>
export type ProduitCatalogue = Pick<
  Tables<'generic_products'>,
  'id' | 'name' | 'category_id' | 'household_id' | 'suggested_location' | 'reference_unit'
> &
  Mesure
export type Categorie = Pick<Tables<'categories'>, 'id' | 'name' | 'slug' | 'sort_order'>

export type Modification = Partial<
  Pick<Element, 'location_id' | 'stock_state' | 'quantity' | 'min_quantity' | 'expires_on'>
>

/**
 * Même règle que la base : dès qu'une quantité est connue, l'état se déduit de la quantité et du seuil.
 * Sans quantité (produit pas encore mesuré), l'état saisi à la main reste valable.
 */
export function etatDeduit(element: Pick<Element, 'quantity' | 'min_quantity' | 'stock_state'>): Etat {
  if (element.quantity === null) return element.stock_state
  if (element.quantity === 0) return 'out'
  if (element.min_quantity !== null && element.quantity <= element.min_quantity) return 'low'
  return 'full'
}

type Donnees = {
  elements: Element[]
  emplacements: Emplacement[]
  produits: ProduitCatalogue[]
  categories: Categorie[]
}

/**
 * Inventaire du foyer : produits en stock, emplacements et catalogue.
 * Gardé en cache pour l'affichage sans réseau ; les modifications demandent le réseau.
 */
export function useInventaire(householdId: string) {
  const cleCache = `tsena.inventaire.${householdId}`
  const [donnees, setDonnees] = useState<Donnees>(() =>
    lire(cleCache, { elements: [], emplacements: [], produits: [], categories: [] }),
  )
  const [charge, setCharge] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const rechargementPrevu = useRef<ReturnType<typeof setTimeout> | null>(null)

  const charger = useCallback(async () => {
    const [elements, emplacements, produits, categories] = await Promise.all([
      supabase.from('inventory_items').select('*').eq('household_id', householdId),
      supabase.from('locations').select('id, name, kind, sort_order').eq('household_id', householdId).order('sort_order'),
      supabase
        .from('generic_products')
        .select(`id, name, category_id, household_id, suggested_location, reference_unit, ${COLONNES_MESURE}`)
        .order('name'),
      supabase.from('categories').select('id, name, slug, sort_order').order('sort_order'),
    ])

    const erreur = elements.error ?? emplacements.error ?? produits.error ?? categories.error
    if (erreur) {
      setMessage(messageErreur(erreur))
    } else {
      const suivantes = {
        elements: elements.data ?? [],
        emplacements: emplacements.data ?? [],
        produits: produits.data ?? [],
        categories: categories.data ?? [],
      }
      setDonnees(suivantes)
      ecrire(`tsena.inventaire.${householdId}`, suivantes)
    }
    setCharge(true)
  }, [householdId])

  const chargerBientot = useCallback(() => {
    if (rechargementPrevu.current) clearTimeout(rechargementPrevu.current)
    rechargementPrevu.current = setTimeout(() => void charger(), 300)
  }, [charger])

  useEffect(() => {
    let annule = false
    const canal = supabase
      .channel(`inventaire-${householdId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items', filter: `household_id=eq.${householdId}` },
        chargerBientot,
      )
      .subscribe()
    const minuterie = setTimeout(() => {
      if (!annule) void charger()
    }, 0)
    return () => {
      annule = true
      clearTimeout(minuterie)
      void supabase.removeChannel(canal)
    }
  }, [householdId, charger, chargerBientot])

  useEffect(() => {
    if (!message) return
    const minuterie = setTimeout(() => setMessage(null), 4500)
    return () => clearTimeout(minuterie)
  }, [message])

  /** Applique la modification à l'écran tout de suite, puis l'enregistre ; recharge en cas d'échec. */
  const modifier = useCallback(
    async (element: Element, modification: Modification) => {
      const suivant = { ...element, ...modification }
      suivant.stock_state = etatDeduit(suivant)
      setDonnees((d) => ({ ...d, elements: d.elements.map((e) => (e.id === element.id ? suivant : e)) }))

      const { error } = await supabase.from('inventory_items').update(modification).eq('id', element.id)
      if (error) {
        setMessage(messageErreur(error))
        await charger()
        return false
      }
      return true
    },
    [charger],
  )

  const changerEtat = useCallback(
    (element: Element, etat: Etat) => modifier(element, { stock_state: etat }),
    [modifier],
  )

  const changerQuantite = useCallback(
    (element: Element, quantite: number) => modifier(element, { quantity: Math.max(0, quantite) }),
    [modifier],
  )

  /**
   * Ajoute des produits du catalogue à l'inventaire, chacun à son emplacement.
   * Sans quantité, le produit est « plein » et reste à mesurer ; la base pose le seuil du catalogue.
   */
  const ajouter = useCallback(
    async (entrees: { produitId: string; emplacementId: string | null; quantite?: number | null }[]) => {
      if (entrees.length === 0) return true
      const { error } = await supabase.from('inventory_items').insert(
        entrees.map((e) => ({
          household_id: householdId,
          generic_product_id: e.produitId,
          location_id: e.emplacementId,
          stock_state: 'full' as const,
          quantity: e.quantite ?? null,
        })),
      )
      if (error) {
        setMessage(error.code === '23505' ? 'Ce produit est déjà dans l’inventaire.' : messageErreur(error))
        return false
      }
      await charger()
      return true
    },
    [householdId, charger],
  )

  /** Crée un produit propre au foyer (absent du catalogue commun) et l'ajoute à l'inventaire. */
  const creerEtAjouter = useCallback(
    async (nom: string, categorieId: string, emplacement: Emplacement | null, mesure: NouvelleMesure) => {
      const { data, error } = await supabase
        .from('generic_products')
        .insert({
          household_id: householdId,
          name: nom.trim(),
          category_id: categorieId,
          suggested_location: emplacement?.kind ?? null,
          ...mesure,
        })
        .select('id')
        .single()
      if (error) {
        setMessage(error.code === '23505' ? 'Un produit porte déjà ce nom.' : messageErreur(error))
        return false
      }
      return ajouter([{ produitId: data.id, emplacementId: emplacement?.id ?? null }])
    },
    [householdId, ajouter],
  )

  const retirer = useCallback(
    async (element: Element) => {
      setDonnees((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== element.id) }))
      const { error } = await supabase.from('inventory_items').delete().eq('id', element.id)
      if (error) {
        setMessage(messageErreur(error))
        await charger()
      }
    },
    [charger],
  )

  /** Emplacement suggéré par le catalogue pour un produit, sinon le premier emplacement. */
  const emplacementSuggere = useCallback(
    (produit: ProduitCatalogue) =>
      donnees.emplacements.find((e) => e.kind === produit.suggested_location) ?? donnees.emplacements[0] ?? null,
    [donnees.emplacements],
  )

  return {
    ...donnees,
    charge,
    message,
    setMessage,
    modifier,
    changerEtat,
    changerQuantite,
    ajouter,
    creerEtAjouter,
    retirer,
    emplacementSuggere,
    recharger: charger,
  }
}
