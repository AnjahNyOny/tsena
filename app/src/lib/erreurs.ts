/** Traduit en français les erreurs les plus courantes de Supabase. */
export function messageErreur(error: unknown): string {
  if (!error || typeof error !== 'object') return 'Une erreur inattendue est survenue.'

  const { code, message } = error as { code?: string; message?: string }

  switch (code) {
    case 'invalid_credentials':
      return 'Courriel ou mot de passe incorrect.'
    case 'user_already_exists':
    case 'email_exists':
      return 'Un compte existe déjà avec ce courriel. Connecte-toi plutôt.'
    case 'weak_password':
      return 'Mot de passe trop faible : au moins 8 caractères.'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Adresse courriel invalide.'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Trop de tentatives. Réessaie dans quelques minutes.'
    case 'signup_disabled':
      return 'La création de compte est désactivée.'
    case '23505':
      return 'Déjà dans la liste.'
    case 'P0002':
      return 'Code d’invitation invalide ou expiré.'
    case '42501':
      return message?.includes('administrateur') ? message : 'Action non autorisée.'
  }

  if (estErreurReseau(error)) {
    return 'Pas de connexion Internet. Réessaie quand tu seras connecté.'
  }

  return message || 'Une erreur inattendue est survenue.'
}

/**
 * Vrai si l'erreur vient d'une absence de réseau (et non d'un refus du serveur).
 * Chrome dit « Failed to fetch », Safari « Load failed ».
 */
export function estErreurReseau(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  const message = (error as { message?: string } | null)?.message ?? ''
  return /failed to fetch|load failed|network|fetch failed/i.test(message)
}
