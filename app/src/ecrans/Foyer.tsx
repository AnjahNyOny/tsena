import { useEffect, useState } from 'react'
import { RappelFoyer } from '../composants/RappelFoyer'
import type { Appartenance } from '../foyer/useFoyers'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

type Membre = { user_id: string; display_name: string; role: 'admin' | 'member' }

/** Formate un code d'invitation pour qu'il soit facile à lire et à taper : A3F9C-21B7E. */
function formaterCode(code: string) {
  return `${code.slice(0, 5)}-${code.slice(5)}`
}

export function Foyer({ foyer, userId }: { foyer: Appartenance; userId: string }) {
  const [membres, setMembres] = useState<Membre[]>([])
  const [code, setCode] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const admin = foyer.role === 'admin'

  useEffect(() => {
    let annule = false
    supabase
      .from('household_members')
      .select('user_id, display_name, role')
      .eq('household_id', foyer.householdId)
      .order('joined_at')
      .then(({ data, error }) => {
        if (annule) return
        if (error) setErreur(messageErreur(error))
        else setMembres(data)
      })
    return () => {
      annule = true
    }
  }, [foyer.householdId])

  async function inviter() {
    setEnCours(true)
    setErreur(null)
    const { data, error } = await supabase.rpc('create_invitation', { p_household_id: foyer.householdId })
    setEnCours(false)
    if (error) setErreur(messageErreur(error))
    else setCode(data)
  }

  async function partager(codeFormate: string) {
    const texte = `Rejoins notre foyer « ${foyer.householdName} » dans Tsena avec le code ${codeFormate} (valable 7 jours).`
    if (navigator.share) {
      try {
        await navigator.share({ text: texte })
      } catch {
        // Partage annulé par l'utilisateur : rien à faire.
      }
    } else {
      await navigator.clipboard.writeText(texte)
    }
  }

  return (
    <section className="page">
      <h1>{foyer.householdName}</h1>

      <div className="carte">
        <h2>Membres</h2>
        <ul className="liste-simple">
          {membres.map((m) => (
            <li key={m.user_id}>
              <span>
                {m.display_name}
                {m.user_id === userId && <span className="discret"> (toi)</span>}
              </span>
              {m.role === 'admin' && <span className="pastille">admin</span>}
            </li>
          ))}
        </ul>
      </div>

      <RappelFoyer householdId={foyer.householdId} />

      {admin && (
        <div className="carte">
          <h2>Inviter quelqu’un</h2>
          {code ? (
            <>
              <p className="code-invitation">{formaterCode(code)}</p>
              <p className="discret">Valable 7 jours, pour une seule personne.</p>
              <button type="button" className="bouton-principal" onClick={() => partager(formaterCode(code))}>
                Envoyer le code
              </button>
              <button type="button" className="bouton-lien" onClick={inviter} disabled={enCours}>
                Créer un autre code
              </button>
            </>
          ) : (
            <>
              <p className="discret">
                Crée un code à usage unique et envoie-le par texto. La personne le tape au premier lancement de
                l’app.
              </p>
              <button type="button" className="bouton-principal" onClick={inviter} disabled={enCours}>
                {enCours ? 'Un instant…' : 'Créer un code d’invitation'}
              </button>
            </>
          )}
        </div>
      )}

      {erreur && <p className="erreur" role="alert">{erreur}</p>}

      <button type="button" className="bouton-secondaire" onClick={() => supabase.auth.signOut()}>
        Se déconnecter
      </button>

      <p className="discret petit centre version">
        Version du{' '}
        {new Date(__VERSION_APP__.date).toLocaleString('fr-CA', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })}{' '}
        ({__VERSION_APP__.commit})
      </p>
    </section>
  )
}
