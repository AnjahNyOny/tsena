import { normaliser } from './texte'

/**
 * Cherche des produits par nom, sans tenir compte des accents ni de la casse.
 * Les noms qui commencent par la recherche passent en premier.
 */
export function rechercherProduits<P extends { name: string }>(produits: P[], saisie: string, max = 6): P[] {
  const recherche = normaliser(saisie)
  if (!recherche) return []
  return produits
    .map((produit) => ({ produit, nom: normaliser(produit.name) }))
    .filter((p) => p.nom.includes(recherche))
    .sort(
      (a, b) =>
        Number(!a.nom.startsWith(recherche)) - Number(!b.nom.startsWith(recherche)) || a.nom.localeCompare(b.nom),
    )
    .slice(0, max)
    .map((p) => p.produit)
}

/** Le produit dont le nom correspond exactement à la saisie (accents et casse ignorés). */
export function correspondanceExacte<P extends { name: string }>(produits: P[], saisie: string): P | undefined {
  const recherche = normaliser(saisie)
  return produits.find((p) => normaliser(p.name) === recherche)
}
