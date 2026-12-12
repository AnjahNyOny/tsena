/** Nombre de jours avant l'échéance où l'app commence à prévenir. */
export const JOURS_ALERTE_PEREMPTION = 3

/** Jours entre aujourd'hui et la date (négatif si elle est passée). */
export function joursAvant(date: string): number {
  const aujourdhui = new Date()
  aujourdhui.setHours(0, 0, 0, 0)
  const echeance = new Date(`${date}T00:00:00`)
  return Math.round((echeance.getTime() - aujourdhui.getTime()) / 86_400_000)
}

/** « expiré », « expire aujourd'hui », « expire demain », « expire le 14 déc. », ou null si la date est lointaine. */
export function alertePeremption(date: string | null): string | null {
  if (!date) return null
  const jours = joursAvant(date)
  if (jours < 0) return 'expiré'
  if (jours === 0) return 'expire aujourd’hui'
  if (jours === 1) return 'expire demain'
  if (jours <= JOURS_ALERTE_PEREMPTION) {
    const echeance = new Date(`${date}T00:00:00`)
    return `expire le ${echeance.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })}`
  }
  return null
}
