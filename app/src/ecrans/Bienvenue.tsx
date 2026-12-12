import { useState, type FormEvent } from 'react'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

type Choix = 'creer' | 'rejoindre'

/** Premier lancement : créer un foyer ou rejoindre celui de la famille avec un code. */
export function Bienvenue({ onPret }: { onPret: (householdId: string) => void }) {
  const [choix, setChoix] = useState<Choix>('rejoindre')
  const [prenom, setPrenom] = useState('')
  const [nomFoyer, setNomFoyer] = useState('')
  const [code, setCode] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function soumettre(event: FormEvent) {
    event.preventDefault()
    setEnCours(true)
    setErreur(null)

    const { data, error } =
      choix === 'creer'
        ? await supabase.rpc('create_household', { p_name: nomFoyer, p_display_name: prenom })
        : await supabase.rpc('join_household', { p_code: code, p_display_name: prenom })

    setEnCours(false)
    if (error) {
      setErreur(messageErreur(error))
    } else if (data) {
      onPret(data)
    }
  }

  return (
    <main className="page page-centree">
      <h1>Bienvenue</h1>
      <p className="discret">Pour commencer, rejoins le foyer de ta famille ou crée-le.</p>

      <div className="onglets-choix" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={choix === 'rejoindre'}
          onClick={() => setChoix('rejoindre')}
        >
          J’ai un code
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={choix === 'creer'}
          onClick={() => setChoix('creer')}
        >
          Créer le foyer
        </button>
      </div>

      <form className="carte formulaire" onSubmit={soumettre}>
        <label>
          Ton prénom
          <input
            autoComplete="given-name"
            required
            maxLength={40}
            value={prenom}
            onChange={(e) => setPrenom(e.target.value)}
          />
          <small className="discret">C’est ce que les autres membres verront.</small>
        </label>

        {choix === 'creer' ? (
          <label>
            Nom du foyer
            <input
              required
              maxLength={80}
              placeholder="La maison"
              value={nomFoyer}
              onChange={(e) => setNomFoyer(e.target.value)}
            />
          </label>
        ) : (
          <label>
            Code d’invitation
            <input
              required
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="A3F9C-21B7E"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <small className="discret">Demande-le à la personne qui a créé le foyer (page Foyer).</small>
          </label>
        )}

        {erreur && <p className="erreur" role="alert">{erreur}</p>}

        <button type="submit" className="bouton-principal" disabled={enCours}>
          {enCours ? 'Un instant…' : choix === 'creer' ? 'Créer le foyer' : 'Rejoindre le foyer'}
        </button>
      </form>

      <button type="button" className="bouton-lien" onClick={() => supabase.auth.signOut()}>
        Se déconnecter
      </button>
    </main>
  )
}
