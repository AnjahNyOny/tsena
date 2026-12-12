import type { Session } from '@supabase/supabase-js'
import { useState } from 'react'
import { useSession } from './auth/useSession'
import { BientotDisponible } from './ecrans/BientotDisponible'
import { Bienvenue } from './ecrans/Bienvenue'
import { Connexion } from './ecrans/Connexion'
import { Foyer } from './ecrans/Foyer'
import { useFoyers } from './foyer/useFoyers'
import { isSupabaseConfigured } from './lib/supabase'

type Onglet = 'liste' | 'inventaire' | 'verifier' | 'foyer'

const ONGLETS: { id: Onglet; libelle: string; icone: string }[] = [
  { id: 'liste', libelle: 'Liste', icone: '🛒' },
  { id: 'inventaire', libelle: 'Inventaire', icone: '🏠' },
  { id: 'verifier', libelle: 'Vérifier', icone: '✅' },
  { id: 'foyer', libelle: 'Foyer', icone: '👥' },
]

function App() {
  const { session, loading } = useSession()

  if (!isSupabaseConfigured) {
    return (
      <main className="page page-centree">
        <h1>Tsena</h1>
        <p className="erreur">Supabase n’est pas configuré : voir app/.env.example.</p>
      </main>
    )
  }
  if (loading) return <Chargement />
  if (!session) return <Connexion />

  // La clé force un état neuf (foyers, onglet) quand l'utilisateur change.
  return <Espace key={session.user.id} session={session} />
}

function Espace({ session }: { session: Session }) {
  const userId = session.user.id
  const { actif, choisir, recharger, loading, erreur } = useFoyers(userId)
  const [onglet, setOnglet] = useState<Onglet>('liste')

  if (loading) return <Chargement />
  if (erreur) {
    return (
      <main className="page page-centree">
        <p className="erreur" role="alert">{erreur}</p>
        <button type="button" className="bouton-principal" onClick={recharger}>
          Réessayer
        </button>
      </main>
    )
  }
  if (!actif) {
    return (
      <Bienvenue
        onPret={async (householdId) => {
          choisir(householdId)
          await recharger()
        }}
      />
    )
  }

  return (
    <div className="espace">
      <div className="contenu">
        {onglet === 'liste' && (
          <BientotDisponible titre="Liste de courses" description="La liste partagée en temps réel, avec le mode magasin." />
        )}
        {onglet === 'inventaire' && (
          <BientotDisponible titre="Inventaire" description="Ce qu’il y a à la maison, emplacement par emplacement." />
        )}
        {onglet === 'verifier' && (
          <BientotDisponible
            titre="Vérification"
            description="Le tour rapide du frigo, du congélateur et du garde-manger avant les courses."
          />
        )}
        {onglet === 'foyer' && <Foyer foyer={actif} userId={userId} />}
      </div>

      <nav className="barre-onglets" aria-label="Navigation principale">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-current={onglet === o.id ? 'page' : undefined}
            onClick={() => setOnglet(o.id)}
          >
            <span aria-hidden="true">{o.icone}</span>
            {o.libelle}
          </button>
        ))}
      </nav>
    </div>
  )
}

function Chargement() {
  return (
    <main className="page page-centree">
      <p className="discret">Chargement…</p>
    </main>
  )
}

export default App
