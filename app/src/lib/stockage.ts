/** Lecture et écriture JSON dans le stockage du téléphone, sans planter si c'est illisible. */
export function lire<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(cle)
    return brut ? (JSON.parse(brut) as T) : defaut
  } catch {
    return defaut
  }
}

export function ecrire(cle: string, valeur: unknown): void {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur))
  } catch {
    // Stockage plein ou indisponible (navigation privée) : l'app continue sans cache.
  }
}
