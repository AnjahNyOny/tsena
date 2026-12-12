import { useState } from 'react'
import { Icone } from './Icone'

/** Aperçu d'un produit (photo ou image Open Food Facts) ; sans image, une icône discrète. */
export function Vignette({ url, grande = false, estompee = false }: { url: string | null; grande?: boolean; estompee?: boolean }) {
  const [echec, setEchec] = useState<string | null>(null)
  const classe = `vignette${grande ? ' vignette-grande' : ''}${estompee ? ' vignette-estompee' : ''}`
  if (!url || echec === url) {
    return (
      <span className={classe} aria-hidden="true">
        <Icone nom="image" taille={grande ? 28 : 20} />
      </span>
    )
  }
  return <img className={classe} src={url} alt="" loading="lazy" decoding="async" onError={() => setEchec(url)} />
}
