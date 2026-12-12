import type { ChoixMesureValeur } from '../inventaire/mesure'

/** Champs « comment on le compte » d'un nouveau produit du foyer. */
export function ChoixMesure({ valeur, onChange }: { valeur: ChoixMesureValeur; onChange: (v: ChoixMesureValeur) => void }) {
  const contenant = valeur.facon === 'container'
  return (
    <>
      <label>
        On le compte
        <select
          value={contenant ? `container-${valeur.fraction}` : 'count'}
          onChange={(e) => {
            const v = e.target.value
            onChange(
              v === 'count'
                ? { ...valeur, facon: 'count' }
                : { ...valeur, facon: 'container', fraction: v === 'container-10' ? 10 : 4 },
            )
          }}
        >
          <option value="count">À l’unité (œufs, boîtes, rouleaux…)</option>
          <option value="container-4">En contenants, par quarts (bouteille, pot…)</option>
          <option value="container-10">En contenants, par dixièmes (gros sac)</option>
        </select>
      </label>
      <label>
        {contenant ? 'Contenant' : 'Unité (facultatif)'}
        <input
          maxLength={30}
          placeholder={contenant ? 'bouteille, pot, sac…' : 'boîte, paquet, tranche…'}
          value={valeur.unite}
          onChange={(e) => onChange({ ...valeur, unite: e.target.value })}
          required={contenant}
        />
      </label>
    </>
  )
}
