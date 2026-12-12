import { codeCourt } from './codes'
import { lireFormat, type Format } from './formats'

export type FicheOpenFoodFacts = { nom: string | null; marque: string | null; format: Format | null }

const CHAMPS = 'product_name_fr,product_name,brands,quantity,product_quantity,product_quantity_unit'

/**
 * Cherche un code-barres dans Open Food Facts (base ouverte et gratuite).
 * Seul le code-barres est envoyé. Renvoie null si le produit n'y est pas ou si la
 * recherche échoue (pas de réseau, délai dépassé) : la saisie manuelle prend le relais.
 */
export async function chercherOpenFoodFacts(gtin: string): Promise<FicheOpenFoodFacts | null> {
  const controleur = new AbortController()
  const minuterie = setTimeout(() => controleur.abort(), 6000)
  try {
    const reponse = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${codeCourt(gtin)}.json?fields=${CHAMPS}`,
      { signal: controleur.signal },
    )
    if (!reponse.ok) return null
    const corps = (await reponse.json()) as {
      status?: number
      product?: {
        product_name_fr?: string
        product_name?: string
        brands?: string
        quantity?: string
        product_quantity?: number | string
        product_quantity_unit?: string
      }
    }
    if (corps.status !== 1 || !corps.product) return null
    const p = corps.product
    const nom = (p.product_name_fr || p.product_name || '').trim() || null
    const marque = (p.brands ?? '').split(',')[0]?.trim() || null
    const format =
      lireFormat(p.quantity) ??
      (p.product_quantity && p.product_quantity_unit
        ? lireFormat(`${p.product_quantity} ${p.product_quantity_unit}`)
        : null)
    if (!nom && !marque && !format) return null
    return { nom: nom?.slice(0, 120) ?? null, marque: marque?.slice(0, 80) ?? null, format }
  } catch {
    return null
  } finally {
    clearTimeout(minuterie)
  }
}
