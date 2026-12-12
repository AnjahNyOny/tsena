import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** Vrai quand les variables de connexion à Supabase sont présentes (voir app/.env.example). */
export const isSupabaseConfigured = Boolean(url && publishableKey)

/**
 * Client Supabase partagé par toute l'app.
 * La clé publique peut être dans le code envoyé au téléphone : l'accès aux données
 * est protégé côté base par les droits et la sécurité par ligne (chaque foyer ne voit que ses données).
 * Si la configuration manque, App affiche un message au lieu d'utiliser ce client.
 */
export const supabase = createClient<Database>(
  url || 'http://localhost',
  publishableKey || 'non-configure',
)

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']
