/**
 * Codes-barres des produits (UPC-A, UPC-E, EAN-13, EAN-8).
 *
 * Tout code est ramené à une forme unique de 14 chiffres (GTIN-14) : un même produit peut
 * se lire en UPC-A (12 chiffres) ou en EAN-13 (13 chiffres, avec un 0 devant) selon le
 * lecteur, et les petits emballages portent un UPC-E (8 chiffres) qu'il faut développer.
 * La base enregistre cette forme (voir la migration 20261212000100_articles.sql).
 */

/** Chiffre de contrôle GS1 d'un code sans son dernier chiffre. */
export function chiffreControle(corps: string): string {
  let somme = 0
  for (let i = 0; i < corps.length; i++) {
    const chiffre = Number(corps[corps.length - 1 - i])
    somme += i % 2 === 0 ? chiffre * 3 : chiffre
  }
  return String((10 - (somme % 10)) % 10)
}

/** Vrai si le dernier chiffre est le bon chiffre de contrôle. */
export function controleValide(code: string): boolean {
  return /^\d{8,14}$/.test(code) && chiffreControle(code.slice(0, -1)) === code.slice(-1)
}

/** Développe un UPC-E (8 chiffres, contrôle compris) en UPC-A (12 chiffres). */
export function developperUpcE(upcE: string): string | null {
  if (!/^[01]\d{7}$/.test(upcE)) return null
  const systeme = upcE[0]
  const [d1, d2, d3, d4, d5, d6] = upcE.slice(1, 7)
  const controle = upcE[7]
  let corps: string
  switch (d6) {
    case '0':
    case '1':
    case '2':
      corps = `${d1}${d2}${d6}0000${d3}${d4}${d5}`
      break
    case '3':
      corps = `${d1}${d2}${d3}00000${d4}${d5}`
      break
    case '4':
      corps = `${d1}${d2}${d3}${d4}00000${d5}`
      break
    default:
      corps = `${d1}${d2}${d3}${d4}${d5}0000${d6}`
  }
  return `${systeme}${corps}${controle}`
}

/**
 * Ramène un code lu (par la caméra ou tapé à la main) à 14 chiffres, ou null s'il n'est
 * pas valide. `format` est celui renvoyé par le lecteur (`upc_e`, `ean_13`…), s'il est connu.
 */
export function normaliserCode(brut: string, format?: string): string | null {
  let code = brut.replace(/\D/g, '')
  if (format === 'upc_e' && code.length === 8) code = developperUpcE(code) ?? ''
  if (code.length >= 8 && code.length <= 14 && controleValide(code)) return code.padStart(14, '0')
  // Tapé à la main, un UPC-E de 8 chiffres ressemble à un EAN-8 : on tente de le développer.
  if (format === undefined && code.length === 8) {
    const developpe = developperUpcE(code)
    if (developpe && controleValide(developpe)) return developpe.padStart(14, '0')
  }
  return null
}

/** Code imprimé sur un reçu Maxi (sans chiffre de contrôle) → 14 chiffres. */
export function codeDeRecu(sansControle: string): string | null {
  if (!/^\d{7,13}$/.test(sansControle)) return null
  return (sansControle + chiffreControle(sansControle)).padStart(14, '0')
}

/** Forme courte pour l'affichage et pour Open Food Facts : EAN-8, UPC-A/EAN-13 sur 13 chiffres. */
export function codeCourt(gtin: string): string {
  if (gtin.startsWith('000000')) return gtin.slice(6)
  return gtin.slice(1)
}
