import type { Tables } from '../lib/supabase'

export type Article = Tables<'shopping_list_items'>

/**
 * Modification de la liste faite sur le téléphone. Elle est appliquée tout de suite
 * à l'écran, puis envoyée au serveur ; sans réseau, elle attend dans une file.
 */
export type Operation =
  | { type: 'ajout'; article: Article }
  | { type: 'statut'; id: string; status: Article['status'] }
  | { type: 'suppression'; id: string }

/** Applique les opérations en attente à la liste reçue du serveur. */
export function appliquer(articles: Article[], operations: Operation[]): Article[] {
  let resultat = articles
  for (const op of operations) {
    switch (op.type) {
      case 'ajout':
        if (!resultat.some((a) => a.id === op.article.id)) resultat = [...resultat, op.article]
        break
      case 'statut':
        resultat = resultat.map((a) =>
          a.id === op.id
            ? { ...a, status: op.status, checked_at: op.status === 'bought' ? new Date().toISOString() : null }
            : a,
        )
        break
      case 'suppression':
        resultat = resultat.filter((a) => a.id !== op.id)
        break
    }
  }
  return resultat
}
