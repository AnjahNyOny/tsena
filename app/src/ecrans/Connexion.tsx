import { useState, type FormEvent } from 'react'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

type Mode = 'connexion' | 'inscription'

export function Connexion() {
  const [mode, setMode] = useState<Mode>('connexion')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function soumettre(event: FormEvent) {
    event.preventDefault()
    setEnCours(true)
    setErreur(null)

    if (mode === 'inscription') {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: motDePasse })
      if (error) {
        setErreur(messageErreur(error))
      } else if (!data.session) {
        // La confirmation par courriel est encore activée dans Supabase.
        setErreur(
          'Compte créé, mais Supabase demande une confirmation par courriel. ' +
            'Désactive « Confirm email » dans Authentication du projet Supabase, puis connecte-toi.',
        )
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: motDePasse })
      if (error) setErreur(messageErreur(error))
    }

    setEnCours(false)
  }

  const inscription = mode === 'inscription'

  return (
    <main className="page page-centree">
      <img src="/logo.svg" alt="" width={72} height={72} />
      <h1>Tsena</h1>
      <p className="discret">L’épicerie de la maison, partagée.</p>

      <form className="carte formulaire" onSubmit={soumettre}>
        <h2>{inscription ? 'Créer un compte' : 'Se connecter'}</h2>

        <label>
          Courriel
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label>
          Mot de passe
          <input
            type="password"
            autoComplete={inscription ? 'new-password' : 'current-password'}
            minLength={inscription ? 8 : undefined}
            required
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
          />
          {inscription && <small className="discret">Au moins 8 caractères.</small>}
        </label>

        {erreur && <p className="erreur" role="alert">{erreur}</p>}

        <button type="submit" className="bouton-principal" disabled={enCours}>
          {enCours ? 'Un instant…' : inscription ? 'Créer mon compte' : 'Me connecter'}
        </button>

        <button
          type="button"
          className="bouton-lien"
          onClick={() => {
            setMode(inscription ? 'connexion' : 'inscription')
            setErreur(null)
          }}
        >
          {inscription ? 'J’ai déjà un compte' : 'Première fois ? Créer un compte'}
        </button>
      </form>
    </main>
  )
}
