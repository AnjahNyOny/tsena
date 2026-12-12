// Chargé à la demande par la caméra : le lecteur (ZXing-C++ en WebAssembly, ~1 Mo)
// n'alourdit pas le démarrage de l'app.
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

// Le fichier .wasm est servi par l'app (et gardé hors ligne par le service worker),
// au lieu du CDN utilisé par défaut.
prepareZXingModule({
  overrides: {
    locateFile: (chemin: string, prefixe: string) => (chemin.endsWith('.wasm') ? wasmUrl : prefixe + chemin),
  },
})

export type CodeLu = { valeur: string; format: string }

export function creerDetecteur() {
  const detecteur = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
  return async (source: HTMLVideoElement): Promise<CodeLu | null> => {
    const resultats = await detecteur.detect(source)
    const premier = resultats[0]
    return premier ? { valeur: premier.rawValue, format: premier.format } : null
  }
}
