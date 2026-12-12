import type { Session } from '@supabase/supabase-js'
import { useState } from 'react'
import { useSession } from './auth/useSession'
import { Bienvenue } from './ecrans/Bienvenue'
import { Connexion } from './ecrans/Connexion'
import { Foyer } from './ecrans/Foyer'
import { Inventaire } from './ecrans/Inventaire'
import { Liste } from './ecrans/Liste'
import { Scanner } from './ecrans/Scanner'
import { Verification } from './ecrans/Verification'
import { useFoyers } from './foyer/useFoyers'
import { isSupabaseConfigured } from './lib/supabase'

type Onglet = 'liste' | 'inventaire' | 'scanner' | 'verifier' | 'foyer'

const ONGLETS: { id: Onglet; libelle: string; icone: string }[] = [
  { id: 'liste', libelle: 'Liste', icone: '🛒' },
  { id: 'inventaire', libelle: 'Inventaire', icone: '🏠' },
  { id: 'scanner', libelle: 'Scanner', icone: '📷' },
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
        {onglet === 'liste' && <Liste key={actif.householdId} householdId={actif.householdId} userId={userId} />}
        {onglet === 'inventaire' && <Inventaire key={actif.householdId} householdId={actif.householdId} />}
        {onglet === 'scanner' && <Scanner key={actif.householdId} householdId={actif.householdId} />}
        {onglet === 'verifier' && (
          <Verification key={actif.householdId} householdId={actif.householdId} onVoirListe={() => setOnglet('liste')} />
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
