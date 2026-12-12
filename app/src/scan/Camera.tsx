import { useEffect, useRef, useState } from 'react'
import { normaliserCode } from './codes'

type Props = {
  /** Appelé une seule fois, avec le code normalisé à 14 chiffres. */
  onCode: (gtin: string) => void
}

/**
 * Vue caméra qui lit les codes-barres des produits. La caméra s'arrête dès qu'un code
 * valide est lu, ou quand le composant disparaît.
 */
export function Camera({ onCode }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [etat, setEtat] = useState<'demarrage' | 'pret' | 'refus' | 'erreur'>('demarrage')
  const rappel = useRef(onCode)

  useEffect(() => {
    rappel.current = onCode
  }, [onCode])

  useEffect(() => {
    let arrete = false
    let flux: MediaStream | null = null
    let minuterie: ReturnType<typeof setTimeout> | null = null

    const arreter = () => {
      arrete = true
      if (minuterie) clearTimeout(minuterie)
      flux?.getTracks().forEach((piste) => piste.stop())
    }

    async function demarrer() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('caméra indisponible')
        const [{ creerDetecteur }, f] = await Promise.all([
          import('./detecteur'),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
        ])
        flux = f
        if (arrete || !video.current) {
          arreter()
          return
        }
        video.current.srcObject = f
        await video.current.play()
        const detecter = creerDetecteur()
        setEtat('pret')

        const boucle = async () => {
          if (arrete || !video.current) return
          if (video.current.readyState >= 2) {
            try {
              const lu = await detecter(video.current)
              const gtin = lu ? normaliserCode(lu.valeur, lu.format) : null
              if (gtin && !arrete) {
                navigator.vibrate?.(60)
                arreter()
                rappel.current(gtin)
                return
              }
            } catch {
              // Image illisible : on réessaie à la suivante.
            }
          }
          minuterie = setTimeout(() => void boucle(), 120)
        }
        void boucle()
      } catch (erreur) {
        if (arrete) return
        const nom = (erreur as { name?: string }).name
        setEtat(nom === 'NotAllowedError' || nom === 'SecurityError' ? 'refus' : 'erreur')
      }
    }

    void demarrer()
    return arreter
  }, [])

  return (
    <div className="camera">
      <video ref={video} playsInline muted aria-label="Image de la caméra" />
      {etat === 'pret' && <div className="camera-viseur" aria-hidden="true" />}
      {etat === 'demarrage' && <p className="camera-texte">Ouverture de la caméra…</p>}
      {etat === 'refus' && (
        <p className="camera-texte">
          L’accès à la caméra est refusé. Autorise-le dans les réglages du téléphone (Safari → Caméra), ou tape le code
          ci-dessous.
        </p>
      )}
      {etat === 'erreur' && <p className="camera-texte">Caméra indisponible. Tape le code ci-dessous.</p>}
    </div>
  )
}
