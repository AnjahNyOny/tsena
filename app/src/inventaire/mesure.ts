import type { Tables } from '../lib/supabase'

/** Ce qu'il faut savoir d'un produit pour compter sa quantité (voir la migration 20261212000200). */
export type Mesure = Pick<
  Tables<'generic_products'>,
  | 'measure_kind'
  | 'unit_singular'
  | 'unit_plural'
  | 'fraction_denominator'
  | 'pack_size'
  | 'pack_label'
  | 'usual_purchase'
  | 'default_min_quantity'
>

/** Mesure d'un produit créé par le foyer (unité, fractions, seuil proposé). */
export type NouvelleMesure = Pick<
  Mesure,
  'measure_kind' | 'unit_singular' | 'unit_plural' | 'fraction_denominator' | 'usual_purchase' | 'default_min_quantity'
>

/** Choix fait dans le formulaire « On le compte » d'un nouveau produit. */
export type ChoixMesureValeur = { facon: 'count' | 'container'; unite: string; fraction: 4 | 10 }

export const CHOIX_MESURE_INITIAL: ChoixMesureValeur = { facon: 'count', unite: '', fraction: 4 }

/** Traduit le choix de la famille en colonnes du produit (seuil proposé : un pas de contenant, aucun à l'unité). */
export function versMesure(c: ChoixMesureValeur): NouvelleMesure {
  const mot = c.unite.trim().toLowerCase()
  return {
    measure_kind: c.facon,
    unit_singular: mot || null,
    unit_plural: mot ? pluriel(mot) : null,
    fraction_denominator: c.facon === 'container' ? c.fraction : null,
    usual_purchase: 1,
    default_min_quantity: c.facon === 'container' ? 1 / c.fraction : null,
  }
}

export const COLONNES_MESURE =
  'measure_kind, unit_singular, unit_plural, fraction_denominator, pack_size, pack_label, usual_purchase, default_min_quantity'

/** Mesure d'un produit inconnu : à l'unité, sans mot. */
export const MESURE_PAR_DEFAUT: Mesure = {
  measure_kind: 'count',
  unit_singular: null,
  unit_plural: null,
  fraction_denominator: null,
  pack_size: null,
  pack_label: null,
  usual_purchase: null,
  default_min_quantity: null,
}

/** Plus petit écart entre deux quantités : 1 à l'unité, ¼ ou 1/10 pour un contenant. */
export function pas(m: Mesure): number {
  return m.measure_kind === 'container' ? 1 / (m.fraction_denominator ?? 4) : 1
}

/** Ramène une quantité au pas le plus proche, sans descendre sous 0. */
export function arrondir(q: number, m: Mesure): number {
  const p = pas(m)
  return Math.max(0, Math.round(Math.round(q / p) * p * 1000) / 1000)
}

const QUARTS: Record<number, string> = { 1: '¼', 2: '½', 3: '¾' }

/** Fraction d'un contenant entamé : ¼, ½, ¾ ou 3/10 (5/10 s'écrit ½) ; 0 → chaîne vide. */
export function formaterFraction(numerateur: number, denominateur: number): string {
  if (numerateur === 0) return ''
  if (denominateur === 4) return QUARTS[numerateur]
  if (numerateur * 2 === denominateur) return '½'
  return `${numerateur}/${denominateur}`
}

/** Le nombre seul : « 11 », « 2 ½ », « ¾ », « 3/10 ». */
export function formaterNombre(q: number, m: Mesure): string {
  if (m.measure_kind !== 'container') return String(Math.round(q))
  const den = m.fraction_denominator ?? 4
  const entier = Math.floor(q + 1e-9)
  const reste = Math.round((q - entier) * den)
  const fraction = formaterFraction(reste, den)
  if (entier === 0) return fraction || '0'
  return fraction ? `${entier} ${fraction}` : String(entier)
}

/** Le mot de l'unité accordé : singulier sous 2 (« 1 ½ sachet »), pluriel à partir de 2. */
export function unite(q: number, m: Mesure): string | null {
  if (!m.unit_singular) return null
  return q >= 2 ? m.unit_plural : m.unit_singular
}

/** La quantité complète : « 2 ½ sachets », « 11 », « 3/10 sac ». */
export function formaterQuantite(q: number, m: Mesure): string {
  const mot = unite(q, m)
  return mot ? `${formaterNombre(q, m)} ${mot}` : formaterNombre(q, m)
}

/** Détail en paquets quand il y en a au moins un : « 1 paquet de 12 + 3 ». */
export function detailPaquets(q: number, m: Mesure): string | null {
  if (!m.pack_size || q < m.pack_size) return null
  const paquets = Math.floor(q / m.pack_size)
  const reste = Math.round(q - paquets * m.pack_size)
  const nom = m.pack_label ?? 'paquet'
  const libelle = `${paquets} ${paquets > 1 ? `${nom}s` : nom} de ${m.pack_size}`
  return reste > 0 ? `${libelle} + ${reste}` : libelle
}

/** Pluriel simple pour une unité tapée par la famille : sac → sacs, morceau → morceaux, colis → colis. */
export function pluriel(mot: string): string {
  const m = mot.trim()
  if (/[sxz]$/i.test(m)) return m
  if (/(au|eu)$/i.test(m)) return `${m}x`
  return `${m}s`
}

/** Seuils proposés dans le menu « racheter quand il reste » d'un contenant. */
export function seuilsContenant(m: Mesure): number[] {
  const p = pas(m)
  const valeurs: number[] = []
  for (let v = p; v <= 3 + 1e-9; v += p) valeurs.push(Math.round(v * 1000) / 1000)
  return valeurs
}

/** Sous le nom d'un produit : l'unité et le détail en paquets, ou « pas encore mesuré ». */
export function sousTitre(quantite: number | null, m: Mesure): string | null {
  if (quantite === null) return 'pas encore mesuré'
  const parties = [unite(quantite, m), detailPaquets(quantite, m)].filter(Boolean)
  return parties.length > 0 ? parties.join(' · ') : null
}
