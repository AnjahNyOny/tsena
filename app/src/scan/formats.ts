import type { Database } from '../lib/database.types'

export type UniteFormat = Database['public']['Enums']['format_unit']
export type Format = { quantite: number; unite: UniteFormat }

export const UNITES_FORMAT: { valeur: UniteFormat; libelle: string }[] = [
  { valeur: 'g', libelle: 'g' },
  { valeur: 'kg', libelle: 'kg' },
  { valeur: 'ml', libelle: 'ml' },
  { valeur: 'l', libelle: 'L' },
  { valeur: 'each', libelle: 'unités' },
]

const arrondi = (n: number) => Math.round(n * 1000) / 1000

/**
 * Lit un format écrit (« 500 g », « 1,89 L », « 12 x 355 ml », « 10 lb ») et le ramène
 * aux unités de l'app. Les livres et les onces sont converties (format imprimé au Canada).
 */
export function lireFormat(texte: string | null | undefined): Format | null {
  if (!texte) return null
  const t = texte.toLowerCase().replace(',', '.')
  const m = t.match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|mg|g|ml|cl|dl|lbs?|l|oz|unités?|u)(?![a-zé])/)
  if (!m) return null
  const nombre = (m[1] ? Number(m[1]) : 1) * Number(m[2])
  if (!(nombre > 0)) return null
  switch (m[3]) {
    case 'kg':
      return { quantite: arrondi(nombre), unite: 'kg' }
    case 'g':
      return { quantite: arrondi(nombre), unite: 'g' }
    case 'mg':
      return null
    case 'ml':
      return { quantite: arrondi(nombre), unite: 'ml' }
    case 'cl':
      return { quantite: arrondi(nombre * 10), unite: 'ml' }
    case 'dl':
      return { quantite: arrondi(nombre * 100), unite: 'ml' }
    case 'l':
      return { quantite: arrondi(nombre), unite: 'l' }
    case 'lb':
    case 'lbs':
      return { quantite: arrondi(nombre * 0.45359237), unite: 'kg' }
    case 'oz':
      return { quantite: arrondi(nombre * 28.349523), unite: 'g' }
    default:
      return { quantite: arrondi(nombre), unite: 'each' }
  }
}

/** « 454 g », « 1,89 L », « 12 unités ». */
export function afficherFormat(quantite: number | null, unite: UniteFormat | null): string | null {
  if (quantite === null || unite === null) return null
  const nombre = quantite.toLocaleString('fr-CA', { maximumFractionDigits: 3 })
  const libelle = UNITES_FORMAT.find((u) => u.valeur === unite)?.libelle ?? unite
  if (unite === 'each') return `${nombre} ${quantite > 1 ? 'unités' : 'unité'}`
  return `${nombre} ${libelle}`
}
