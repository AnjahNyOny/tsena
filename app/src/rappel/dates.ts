/** Dates des courses, en jours locaux au format AAAA-MM-JJ (comme les colonnes date de la base). */

export function dateLocale(d: Date): string {
  const mois = String(d.getMonth() + 1).padStart(2, '0')
  const jour = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mois}-${jour}`
}

export function aujourdhui(): string {
  return dateLocale(new Date())
}

export function ajouterJours(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return dateLocale(d)
}

function enDate(date: string) {
  return new Date(`${date}T12:00:00`)
}

/** « aujourd’hui », « demain », « mercredi 16 déc. » */
export function jourCourses(date: string): string {
  const auj = aujourdhui()
  if (date === auj) return 'aujourd’hui'
  if (date === ajouterJours(auj, 1)) return 'demain'
  return enDate(date).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'short' })
}

/** Jour du rappel (la veille) : « ce soir », « demain », « mardi ». */
export function jourRappel(dateCourses: string): string {
  const veille = ajouterJours(dateCourses, -1)
  const auj = aujourdhui()
  if (veille === auj) return 'ce soir'
  if (veille === ajouterJours(auj, 1)) return 'demain'
  return enDate(veille).toLocaleDateString('fr-CA', { weekday: 'long' })
}

/** Les n prochains jours à partir de demain, pour les choisir d'un toucher. */
export function prochainsJours(n: number): { date: string; nom: string; numero: number }[] {
  const auj = aujourdhui()
  return Array.from({ length: n }, (_, i) => {
    const date = ajouterJours(auj, i + 1)
    const d = enDate(date)
    return { date, nom: d.toLocaleDateString('fr-CA', { weekday: 'short' }), numero: d.getDate() }
  })
}
