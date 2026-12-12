import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { estErreurReseau, messageErreur } from '../lib/erreurs'
import { ecrire, lire } from '../lib/stockage'
import { supabase, type Tables } from '../lib/supabase'
import { COLONNES_MESURE, type Mesure } from '../inventaire/mesure'
import { appliquer, type Article, type Operation } from './operations'

export type Produit = Pick<Tables<'generic_products'>, 'id' | 'name' | 'category_id' | 'household_id'> & Mesure
export type Categorie = Pick<Tables<'categories'>, 'id' | 'name' | 'slug' | 'sort_order'>
export type Stock = {
  generic_product_id: string
  stock_state: Tables<'inventory_items'>['stock_state']
  quantity: number | null
  location: string | null
}

/**
 * Liste de courses du foyer : chargée depuis Supabase, gardée en cache sur le téléphone,
 * synchronisée en temps réel, et utilisable sans réseau (les changements attendent dans une file).
 */
export function useListe(householdId: string, userId: string) {
  const cle = (nom: string) => `tsena.${nom}.${householdId}`

  const [serveur, setServeur] = useState<Article[]>(() => lire(cle('liste'), []))
  const [file, setFile] = useState<Operation[]>(() => lire(cle('file'), []))
  const [produits, setProduits] = useState<Produit[]>(() => lire(cle('produits'), []))
  const [categories, setCategories] = useState<Categorie[]>(() => lire('tsena.categories', []))
  const [stocks, setStocks] = useState<Stock[]>(() => lire(cle('stocks'), []))
  const [enLigne, setEnLigne] = useState(() => navigator.onLine)
  const [message, setMessage] = useState<string | null>(null)

  // La file est lue et modifiée hors du cycle de rendu (envoi en arrière-plan) : on garde une référence.
  const fileRef = useRef(file)
  const serveurRef = useRef(serveur)
  const envoiEnCours = useRef(false)
  const rechargementPrevu = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    ecrire(`tsena.file.${householdId}`, file)
  }, [householdId, file])

  useEffect(() => {
    serveurRef.current = serveur
    ecrire(`tsena.liste.${householdId}`, serveur)
  }, [householdId, serveur])

  const remplacerFile = (suivante: Operation[]) => {
    fileRef.current = suivante
    setFile(suivante)
  }

  const charger = useCallback(async () => {
    const [liste, catalogue, cats, inventaire] = await Promise.all([
      supabase.from('shopping_list_items').select('*').eq('household_id', householdId).order('created_at'),
      supabase.from('generic_products').select(`id, name, category_id, household_id, ${COLONNES_MESURE}`).order('name'),
      supabase.from('categories').select('id, name, slug, sort_order').order('sort_order'),
      supabase
        .from('inventory_items')
        .select('generic_product_id, stock_state, quantity, locations(name)')
        .eq('household_id', householdId),
    ])

    if (liste.data) setServeur(liste.data)
    if (catalogue.data) {
      setProduits(catalogue.data)
      ecrire(`tsena.produits.${householdId}`, catalogue.data)
    }
    if (cats.data) {
      setCategories(cats.data)
      ecrire('tsena.categories', cats.data)
    }
    if (inventaire.data) {
      const suivants = inventaire.data.map((i) => ({
        generic_product_id: i.generic_product_id,
        stock_state: i.stock_state,
        quantity: i.quantity,
        location: i.locations?.name ?? null,
      }))
      setStocks(suivants)
      ecrire(`tsena.stocks.${householdId}`, suivants)
    }

    const erreur = liste.error ?? catalogue.error ?? cats.error ?? inventaire.error
    if (erreur && !estErreurReseau(erreur)) setMessage(messageErreur(erreur))
  }, [householdId])

  /** Recharge peu après un changement signalé en temps réel (les déclencheurs en produisent plusieurs d'affilée). */
  const chargerBientot = useCallback(() => {
    if (rechargementPrevu.current) clearTimeout(rechargementPrevu.current)
    rechargementPrevu.current = setTimeout(() => void charger(), 300)
  }, [charger])

  const executer = useCallback(
    async (op: Operation) => {
      const table = supabase.from('shopping_list_items')
      switch (op.type) {
        case 'ajout': {
          const { id, generic_product_id, label, quantity, note, origin } = op.article
          return table.insert({ id, household_id: householdId, generic_product_id, label, quantity, note, origin })
        }
        case 'statut':
          return table.update({ status: op.status }).eq('id', op.id)
        case 'suppression':
          return table.delete().eq('id', op.id)
      }
    },
    [householdId],
  )

  /** Envoie au serveur les opérations en attente, dans l'ordre, puis recharge la liste. */
  const envoyer = useCallback(async () => {
    if (envoiEnCours.current) return
    envoiEnCours.current = true
    try {
      for (const op of [...fileRef.current]) {
        const { error } = await executer(op)
        if (error && estErreurReseau(error)) break // pas de réseau : on réessaiera plus tard

        if (error) {
          setMessage(messageErreur(error))
        } else {
          setServeur((s) => appliquer(s, [op]))
        }
        remplacerFile(fileRef.current.filter((o) => o !== op))
      }
      await charger()
    } finally {
      envoiEnCours.current = false
    }
  }, [charger, executer])

  const ajouterOperation = useCallback(
    (op: Operation) => {
      remplacerFile([...fileRef.current, op])
      void envoyer()
    },
    [envoyer],
  )

  // Premier chargement, retour du réseau, retour dans l'app : on envoie la file et on recharge.
  useEffect(() => {
    void envoyer()

    const auRetourDuReseau = () => {
      setEnLigne(true)
      void envoyer()
    }
    const aLaPerteDuReseau = () => setEnLigne(false)
    const auRetourDansLApp = () => {
      if (document.visibilityState === 'visible') void envoyer()
    }

    window.addEventListener('online', auRetourDuReseau)
    window.addEventListener('offline', aLaPerteDuReseau)
    document.addEventListener('visibilitychange', auRetourDansLApp)
    return () => {
      window.removeEventListener('online', auRetourDuReseau)
      window.removeEventListener('offline', aLaPerteDuReseau)
      document.removeEventListener('visibilitychange', auRetourDansLApp)
    }
  }, [envoyer])

  // Temps réel : changements faits sur les autres téléphones.
  useEffect(() => {
    const filtre = `household_id=eq.${householdId}`
    const canal = supabase
      .channel(`liste-${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_list_items', filter: filtre }, chargerBientot)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_items', filter: filtre }, chargerBientot)
      // Les suppressions ne peuvent pas être filtrées par foyer : on vérifie que l'article est chez nous.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'shopping_list_items' }, (payload) => {
        const id = (payload.old as { id?: string }).id
        if (id && serveurRef.current.some((a) => a.id === id)) chargerBientot()
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(canal)
    }
  }, [householdId, chargerBientot])

  // Le message disparaît après quelques secondes.
  useEffect(() => {
    if (!message) return
    const minuterie = setTimeout(() => setMessage(null), 4500)
    return () => clearTimeout(minuterie)
  }, [message])

  const articles = useMemo(() => appliquer(serveur, file), [serveur, file])

  const ajouter = useCallback(
    (entree: { produit: Produit } | { texte: string }) => {
      const produit = 'produit' in entree ? entree.produit : null

      if (produit && articles.some((a) => a.status === 'pending' && a.generic_product_id === produit.id)) {
        setMessage(`${produit.name} est déjà dans la liste.`)
        return
      }

      const maintenant = new Date().toISOString()
      ajouterOperation({
        type: 'ajout',
        article: {
          id: crypto.randomUUID(),
          household_id: householdId,
          generic_product_id: produit?.id ?? null,
          label: produit ? null : (entree as { texte: string }).texte.trim(),
          quantity: null,
          note: null,
          status: 'pending',
          origin: 'manual',
          added_by: userId,
          created_at: maintenant,
          checked_by: null,
          checked_at: null,
          updated_at: maintenant,
        },
      })

      // Anti-doublon : prévenir s'il en reste à la maison.
      const stock = produit && stocks.find((s) => s.generic_product_id === produit.id)
      if (stock?.stock_state === 'full') {
        setMessage(`Ajouté. Attention : il en reste à la maison${stock.location ? ` (${stock.location})` : ''}.`)
      }
    },
    [articles, stocks, householdId, userId, ajouterOperation],
  )

  const basculer = useCallback(
    (article: Article) =>
      ajouterOperation({ type: 'statut', id: article.id, status: article.status === 'pending' ? 'bought' : 'pending' }),
    [ajouterOperation],
  )

  const supprimer = useCallback(
    (article: Article) => ajouterOperation({ type: 'suppression', id: article.id }),
    [ajouterOperation],
  )

  const terminerLesCourses = useCallback(() => {
    for (const article of articles.filter((a) => a.status === 'bought')) {
      ajouterOperation({ type: 'suppression', id: article.id })
    }
  }, [articles, ajouterOperation])

  return {
    articles,
    produits,
    categories,
    stocks,
    enLigne,
    enAttente: file.length,
    message,
    ajouter,
    basculer,
    supprimer,
    terminerLesCourses,
  }
}
