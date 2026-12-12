import type { Etat } from '../inventaire/useInventaire'
import { Icone } from './Icone'

const ETATS: { valeur: Etat; libelle: string }[] = [
  { valeur: 'full', libelle: 'Plein' },
  { valeur: 'low', libelle: 'Bas' },
  { valeur: 'out', libelle: 'Fini' },
]

/** Trois boutons Plein / Bas / Fini pour indiquer l'état d'un produit en un geste. */
export function EtatBoutons({ etat, onChange, nom }: { etat: Etat; onChange: (etat: Etat) => void; nom: string }) {
  return (
    <div className="etat-boutons" role="radiogroup" aria-label={`État de ${nom}`}>
      {ETATS.map((e) => (
        <button
          key={e.valeur}
          type="button"
          role="radio"
          aria-checked={etat === e.valeur}
          className={`etat-bouton etat-bouton-${e.valeur}`}
          onClick={() => onChange(e.valeur)}
        >
          {e.libelle}
        </button>
      ))}
    </div>
  )
}

/** Compteur − / + pour les produits dont on suit la quantité. */
export function Compteur({
  quantite,
  onChange,
  nom,
}: {
  quantite: number
  onChange: (quantite: number) => void
  nom: string
}) {
  return (
    <div className="compteur" role="group" aria-label={`Quantité de ${nom}`}>
      <button type="button" onClick={() => onChange(quantite - 1)} disabled={quantite <= 0} aria-label="Un de moins">
        <Icone nom="moins" taille={18} />
      </button>
      <span aria-live="polite">{quantite}</span>
      <button type="button" onClick={() => onChange(quantite + 1)} aria-label="Un de plus">
        <Icone nom="plus" taille={18} />
      </button>
    </div>
  )
}
