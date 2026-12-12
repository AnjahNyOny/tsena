import { useState } from 'react'
import type { Avis, useAvisImages, Verdict } from '../scan/useAvisImages'
import { Icone } from './Icone'

type AvisImages = ReturnType<typeof useAvisImages>

const LIBELLES: Record<Verdict, string> = { like: 'On aime', avoid: 'À éviter' }

function dateCourte(iso: string) {
  return new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })
}

/** Un avis de la famille : verdict, commentaire, auteur et date. */
export function EncadreAvis({ avis, auteur }: { avis: Avis; auteur: string }) {
  return (
    <div className={`avis-encadre avis-${avis.verdict}`}>
      <span className="avis-verdict">
        <Icone nom={avis.verdict === 'like' ? 'coeur' : 'eviter'} taille={18} />
        {LIBELLES[avis.verdict]}
      </span>
      {avis.comment && <span className="avis-commentaire">« {avis.comment} »</span>}
      <span className="avis-auteur">
        {auteur} · {dateCourte(avis.updated_at)}
      </span>
    </div>
  )
}

/** « Ton avis sur ce produit » : on aime / à éviter, commentaire facultatif. */
export function TonAvis({ gtin, userId, ai }: { gtin: string; userId: string; ai: AvisImages }) {
  const mien = ai.avisDe(gtin).find((a) => a.user_id === userId) ?? null
  const [verdict, setVerdict] = useState<Verdict | null>(mien?.verdict ?? null)
  const [commentaire, setCommentaire] = useState(mien?.comment ?? '')
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'enregistre'>('repos')
  const [erreur, setErreur] = useState<string | null>(null)

  async function enregistrer() {
    if (!verdict) return
    setEtat('envoi')
    const message = await ai.donnerAvis(gtin, verdict, commentaire)
    setErreur(message)
    setEtat(message ? 'repos' : 'enregistre')
  }

  async function retirer() {
    setEtat('envoi')
    const message = await ai.retirerAvis(gtin)
    setErreur(message)
    if (!message) {
      setVerdict(null)
      setCommentaire('')
    }
    setEtat('repos')
  }

  return (
    <div className="ton-avis">
      <span className="ton-avis-titre">Ton avis sur ce produit</span>
      <div className="choix-avis" role="radiogroup" aria-label="Ton avis">
        {(['like', 'avoid'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={verdict === v}
            className={`choix-avis-${v}`}
            onClick={() => {
              setVerdict(v)
              setEtat('repos')
            }}
          >
            <Icone nom={v === 'like' ? 'coeur' : 'eviter'} taille={18} />
            {LIBELLES[v]}
          </button>
        ))}
      </div>
      <label className="champ">
        Commentaire (facultatif)
        <input
          type="text"
          maxLength={200}
          placeholder="Pourquoi ? Trop sucré, se garde mal…"
          value={commentaire}
          onChange={(e) => {
            setCommentaire(e.target.value)
            setEtat('repos')
          }}
        />
      </label>
      {erreur && (
        <p className="erreur" role="alert">
          {erreur}
        </p>
      )}
      <button
        type="button"
        className="bouton-principal"
        onClick={enregistrer}
        disabled={!verdict || etat === 'envoi' || etat === 'enregistre'}
      >
        {etat === 'enregistre' ? 'Avis enregistré' : etat === 'envoi' ? 'Un instant…' : 'Enregistrer l’avis'}
      </button>
      {mien && (
        <button type="button" className="bouton-lien" onClick={retirer} disabled={etat === 'envoi'}>
          Retirer mon avis
        </button>
      )}
    </div>
  )
}
