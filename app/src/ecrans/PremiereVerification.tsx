import { useMemo, useState } from 'react'
import type { Emplacement, ProduitCatalogue } from '../inventaire/useInventaire'

type Props = {
  produits: ProduitCatalogue[]
  emplacements: Emplacement[]
  emplacementSuggere: (produit: ProduitCatalogue) => Emplacement | null
  onAjouter: (entrees: { produitId: string; emplacementId: string | null }[]) => Promise<boolean>
  onPasser: () => void
}

/** Premier remplissage de l'inventaire : on coche ce qu'on a à la maison, emplacement par emplacement. */
export function PremiereVerification({ produits, emplacements, emplacementSuggere, onAjouter, onPasser }: Props) {
  const [coches, setCoches] = useState<Set<string>>(new Set())
  const [enCours, setEnCours] = useState(false)

  const groupes = useMemo(() => {
    const parEmplacement = new Map<string, ProduitCatalogue[]>()
    for (const p of produits.filter((p) => p.household_id === null)) {
      const id = emplacementSuggere(p)?.id ?? 'aucun'
      parEmplacement.set(id, [...(parEmplacement.get(id) ?? []), p])
    }
    return [...emplacements, { id: 'aucun', name: 'Autres', kind: 'other' as const, sort_order: 99 }]
      .filter((e) => parEmplacement.has(e.id))
      .map((e) => ({ emplacement: e, produits: parEmplacement.get(e.id)! }))
  }, [produits, emplacements, emplacementSuggere])

  function basculer(id: string) {
    setCoches((c) => {
      const suivant = new Set(c)
      if (suivant.has(id)) suivant.delete(id)
      else suivant.add(id)
      return suivant
    })
  }

  async function valider() {
    setEnCours(true)
    const entrees = produits
      .filter((p) => coches.has(p.id))
      .map((p) => ({ produitId: p.id, emplacementId: emplacementSuggere(p)?.id ?? null }))
    await onAjouter(entrees)
    setEnCours(false)
  }

  return (
    <section className="page">
      <h1>Premier inventaire</h1>
      <p className="discret">
        Coche ce que vous avez déjà à la maison. Tu pourras ajuster les emplacements et ajouter d’autres produits
        ensuite.
      </p>

      {groupes.map(({ emplacement, produits: liste }) => (
        <div key={emplacement.id} className="groupe">
          <h2>{emplacement.name}</h2>
          <ul className="articles">
            {liste.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={`case${coches.has(p.id) ? ' cochee' : ''}`}
                  aria-pressed={coches.has(p.id)}
                  onClick={() => basculer(p.id)}
                >
                  <span className="coche" aria-hidden="true" />
                  <span className="nom">{p.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className="barre-action">
        <button type="button" className="bouton-principal" onClick={valider} disabled={enCours || coches.size === 0}>
          {enCours ? 'Un instant…' : `Ajouter ${coches.size} produit${coches.size > 1 ? 's' : ''}`}
        </button>
        <button type="button" className="bouton-lien" onClick={onPasser}>
          Passer, je les ajouterai un par un
        </button>
      </div>
    </section>
  )
}
