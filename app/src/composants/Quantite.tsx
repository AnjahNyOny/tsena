import { useState } from 'react'
import {
  arrondir,
  formaterFraction,
  formaterNombre,
  pas,
  seuilsContenant,
  unite,
  type Mesure,
} from '../inventaire/mesure'
import { Icone } from './Icone'

type QuantiteProps = {
  quantite: number | null
  mesure: Mesure
  nom: string
  onChange: (quantite: number) => void
  /** Ouvre l'éditeur détaillé (touche sur le nombre, ou « Mesurer » si la quantité est inconnue). */
  onOuvrir: () => void
}

/** − 2 ½ + : ajuste la quantité d'un pas (1 à l'unité, ¼ ou 1/10 pour un contenant). */
export function Quantite({ quantite, mesure, nom, onChange, onOuvrir }: QuantiteProps) {
  if (quantite === null) {
    return (
      <button type="button" className="mesurer" onClick={onOuvrir}>
        Mesurer
      </button>
    )
  }
  const p = pas(mesure)
  return (
    <div className="compteur" role="group" aria-label={`Quantité de ${nom}`}>
      <button
        type="button"
        onClick={() => onChange(arrondir(quantite - p, mesure))}
        disabled={quantite <= 0}
        aria-label="Moins"
      >
        <Icone nom="moins" taille={18} />
      </button>
      <button type="button" className="compteur-valeur" onClick={onOuvrir} aria-label="Modifier la quantité" aria-live="polite">
        {formaterNombre(quantite, mesure)}
      </button>
      <button type="button" onClick={() => onChange(arrondir(quantite + p, mesure))} aria-label="Plus">
        <Icone nom="plus" taille={18} />
      </button>
    </div>
  )
}

type EditeurProps = {
  quantite: number | null
  mesure: Mesure
  seuil: number | null
  onChange: (quantite: number) => void
  onSeuil: (seuil: number | null) => void
}

/** Réglage précis : nombre tapé ou paquets (à l'unité), contenants pleins et entamé (contenant), seuil. */
export function EditeurQuantite({ quantite, mesure, seuil, onChange, onSeuil }: EditeurProps) {
  const q = quantite ?? 0
  const pluriel = mesure.unit_plural ?? null

  return (
    <div className="editeur-quantite">
      {mesure.measure_kind === 'container' ? (
        <EditeurContenant quantite={q} mesure={mesure} onChange={onChange} connue={quantite !== null} />
      ) : (
        <EditeurUnites quantite={q} mesure={mesure} onChange={onChange} />
      )}

      <label className="ligne-seuil">
        <span>Racheter quand il reste</span>
        {mesure.measure_kind === 'container' ? (
          <select
            value={seuil ?? ''}
            onChange={(e) => onSeuil(e.target.value === '' ? null : Number(e.target.value))}
            aria-label="Seuil"
          >
            <option value="">quand c’est fini</option>
            {seuilsContenant(mesure).map((v) => (
              <option key={v} value={v}>
                {formaterNombre(v, mesure)} {unite(v, mesure) ?? ''}
              </option>
            ))}
          </select>
        ) : (
          <span className="seuil-unites">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="—"
              aria-label="Seuil"
              defaultValue={seuil ?? ''}
              onBlur={(e) => onSeuil(e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value))))}
            />
            {pluriel}
          </span>
        )}
      </label>
    </div>
  )
}

function EditeurUnites({ quantite, mesure, onChange }: { quantite: number; mesure: Mesure; onChange: (q: number) => void }) {
  const [saisie, setSaisie] = useState(String(Math.round(quantite)))
  const [derniere, setDerniere] = useState(quantite)
  // Resynchronise le champ quand la quantité change ailleurs (boutons − et +, autre membre).
  if (quantite !== derniere) {
    setDerniere(quantite)
    setSaisie(String(Math.round(quantite)))
  }

  return (
    <>
      <div className="ligne-mesure">
        <span>{mesure.unit_plural ? `Nombre de ${mesure.unit_plural}` : 'Nombre'}</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          aria-label="Nombre"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onBlur={() => {
            const n = Math.max(0, Math.round(Number(saisie) || 0))
            setSaisie(String(n))
            if (n !== quantite) onChange(n)
          }}
        />
      </div>
      {mesure.pack_size && (
        <div className="boutons-paquet">
          <button type="button" className="bouton-secondaire" onClick={() => onChange(quantite + mesure.pack_size!)}>
            + 1 {mesure.pack_label ?? 'paquet'} de {mesure.pack_size}
          </button>
          <button
            type="button"
            className="bouton-secondaire"
            onClick={() => onChange(Math.max(0, quantite - mesure.pack_size!))}
            disabled={quantite < mesure.pack_size}
          >
            − 1 {mesure.pack_label ?? 'paquet'}
          </button>
        </div>
      )}
    </>
  )
}

function EditeurContenant({
  quantite,
  mesure,
  onChange,
  connue,
}: {
  quantite: number
  mesure: Mesure
  onChange: (q: number) => void
  connue: boolean
}) {
  const den = mesure.fraction_denominator ?? 4
  const pleins = Math.floor(quantite + 1e-9)
  const entame = Math.round((quantite - pleins) * den)
  const nomPluriel = mesure.unit_plural ?? 'contenants'

  return (
    <>
      <div className="ligne-mesure">
        <span>{`${nomPluriel.charAt(0).toUpperCase()}${nomPluriel.slice(1)} pleins`}</span>
        <div className="compteur" role="group" aria-label={`${nomPluriel} pleins`}>
          <button type="button" onClick={() => onChange(pleins - 1 + entame / den)} disabled={pleins <= 0} aria-label="Un de moins">
            <Icone nom="moins" taille={18} />
          </button>
          <span className="compteur-valeur">{pleins}</span>
          <button type="button" onClick={() => onChange(pleins + 1 + entame / den)} aria-label="Un de plus">
            <Icone nom="plus" taille={18} />
          </button>
        </div>
      </div>
      <div className="champ-fraction">
        <span>{mesure.unit_singular ? `${mesure.unit_singular.charAt(0).toUpperCase()}${mesure.unit_singular.slice(1)} entamé` : 'Entamé'}</span>
        <div className={`fractions fractions-${den}`} role="radiogroup" aria-label="Contenant entamé">
          {Array.from({ length: den }, (_, n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={connue && entame === n}
              onClick={() => onChange(pleins + n / den)}
            >
              {n === 0 ? 'aucun' : formaterFraction(n, den)}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
