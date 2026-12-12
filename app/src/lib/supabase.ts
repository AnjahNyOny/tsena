import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** Vrai quand les variables de connexion à Supabase sont présentes (voir app/.env.example). */
export const isSupabaseConfigured = Boolean(url && publishableKey)

/**
 * Client Supabase partagé par toute l'app.
 * La clé publique peut être dans le code envoyé au téléphone : l'accès aux données
 * est protégé côté base par la sécurité par ligne (chaque foyer ne voit que ses données).
 */
export const supabase = isSupabaseConfigured ? createClient(url, publishableKey) : null
