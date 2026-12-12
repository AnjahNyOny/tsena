import { codeCourt } from './codes'
import { lireFormat, type Format } from './formats'

export type FicheOpenFoodFacts = { nom: string | null; marque: string | null; format: Format | null }

/** Seules les images servies par Open Food Facts sont gardées (la base refuse les autres adresses). */
function imageValide(url: string | undefined): string | null {
  return url && url.startsWith('https://images.openfoodfacts.org/') && url.length <= 300 ? url : null
}

/**
 * Image du produit dans Open Food Facts (vignette de face, environ 200 px), ou null.
 * Seul le code-barres est envoyé.
 */
export async function chercherImageOpenFoodFacts(gtin: string): Promise<string | null> {
  const controleur = new AbortController()
  const minuterie = setTimeout(() => controleur.abort(), 6000)
  try {
    const reponse = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${codeCourt(gtin)}.json?fields=image_front_small_url,image_small_url`,
      { signal: controleur.signal },
    )
    if (!reponse.ok) return null
    const corps = (await reponse.json()) as {
      status?: number
      product?: { image_front_small_url?: string; image_small_url?: string }
    }
    if (corps.status !== 1 || !corps.product) return null
    return imageValide(corps.product.image_front_small_url) ?? imageValide(corps.product.image_small_url)
  } catch {
    return null
  } finally {
    clearTimeout(minuterie)
  }
}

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
