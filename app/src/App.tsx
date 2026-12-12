import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { useSession } from './auth/useSession'
import { Bienvenue } from './ecrans/Bienvenue'
import { Connexion } from './ecrans/Connexion'
import { Foyer } from './ecrans/Foyer'
import { Inventaire } from './ecrans/Inventaire'
import { Liste } from './ecrans/Liste'
import { Scanner } from './ecrans/Scanner'
import { Verification } from './ecrans/Verification'
import { Icone, type NomIcone } from './composants/Icone'
import { useFoyers } from './foyer/useFoyers'
import { isSupabaseConfigured } from './lib/supabase'

type Onglet = 'liste' | 'inventaire' | 'scanner' | 'verifier' | 'foyer'

const ONGLETS: { id: Onglet; libelle: string; icone: NomIcone }[] = [
  { id: 'liste', libelle: 'Liste', icone: 'liste' },
  { id: 'inventaire', libelle: 'Inventaire', icone: 'maison' },
  { id: 'scanner', libelle: 'Scanner', icone: 'scanner' },
  { id: 'verifier', libelle: 'Vérifier', icone: 'verifier' },
  { id: 'foyer', libelle: 'Foyer', icone: 'foyer' },
]

/** Onglet demandé par l'adresse (« /?onglet=verifier », ouvert par la notification de rappel). */
function ongletDemande(valeur: unknown): Onglet | null {
  return ONGLETS.find((o) => o.id === valeur)?.id ?? null
}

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
  const [onglet, setOnglet] = useState<Onglet>(
    () => ongletDemande(new URLSearchParams(location.search).get('onglet')) ?? 'liste',
  )

  // Notification touchée quand l'app est déjà ouverte : le service worker demande l'onglet.
  useEffect(() => {
    if (location.search) history.replaceState(null, '', location.pathname)
    if (!('serviceWorker' in navigator)) return
    const surMessage = (e: MessageEvent) => {
      const demande = e.data?.type === 'ouvrir-onglet' ? ongletDemande(e.data.onglet) : null
      if (demande) setOnglet(demande)
    }
    navigator.serviceWorker.addEventListener('message', surMessage)
    navigator.serviceWorker.startMessages()
    return () => navigator.serviceWorker.removeEventListener('message', surMessage)
  }, [])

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
        {onglet === 'scanner' && <Scanner key={actif.householdId} householdId={actif.householdId} userId={userId} />}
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
            <Icone nom={o.icone} taille={22} />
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
