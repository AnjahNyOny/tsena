import { isSupabaseConfigured } from './lib/supabase'

function App() {
  return (
    <main className="page">
      <img src="/logo.svg" alt="" width={96} height={96} />
      <h1>Tsena</h1>
      <p>Inventaire, liste de courses et budget de la maison.</p>
      <p className="status">
        {isSupabaseConfigured
          ? 'Connexion à Supabase configurée.'
          : 'Supabase pas encore configuré : voir app/.env.example.'}
      </p>
    </main>
  )
}

export default App
