import { useCallback, useEffect, useMemo, useState } from 'react'
import { messageErreur } from '../lib/erreurs'
import { ecrire, lire } from '../lib/stockage'
import { supabase, type Tables } from '../lib/supabase'
import { chercherImageOpenFoodFacts } from './openFoodFacts'

export type Image = Tables<'item_images'>
export type Avis = Tables<'item_reviews'>
export type Verdict = Avis['verdict']

const COMPARTIMENT = 'photos-produits'
/** Durée des liens signés vers les photos : longue, pour que le téléphone les garde en cache. */
const DUREE_LIEN = 30 * 24 * 3600
const MARGE_RENOUVELLEMENT = 2 * 24 * 3600 * 1000

type Lien = { url: string; expire: number }
type Donnees = { images: Image[]; avis: Avis[]; noms: Record<string, string> }

/** Réduit une photo à 480 px de côté au plus, en JPEG (environ 50 Ko). */
async function reduire(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier)
  const echelle = Math.min(1, 480 / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
  image.close()
  return new Promise((resolve, reject) =>
    toile.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Photo illisible'))), 'image/jpeg', 0.75),
  )
}

/**
 * Images et avis des articles du foyer, avec le prénom de chaque membre.
 * Gardés en cache pour le magasin ; les photos passent par des liens signés (compartiment privé).
 */
export function useAvisImages(householdId: string, userId: string) {
  const cle = `tsena.avis-images.${householdId}`
  const cleLiens = `tsena.liens-photos.${householdId}`
  const [donnees, setDonnees] = useState<Donnees>(() => lire(cle, { images: [], avis: [], noms: {} }))
  const [liens, setLiens] = useState<Record<string, Lien>>(() => lire(cleLiens, {}))

  /** Signe les photos qui n'ont pas de lien valable (nouvelles ou bientôt expirées). */
  const signer = useCallback(
    async (images: Image[], force: string[] = []) => {
      const maintenant = Date.now()
      const actuels: Record<string, Lien> = lire(`tsena.liens-photos.${householdId}`, {})
      const chemins = images
        .flatMap((i) => (i.storage_path ? [i.storage_path] : []))
        .filter((c) => force.includes(c) || !actuels[c] || actuels[c].expire - maintenant < MARGE_RENOUVELLEMENT)
      if (chemins.length === 0) return
      const { data } = await supabase.storage.from(COMPARTIMENT).createSignedUrls(chemins, DUREE_LIEN)
      if (!data) return
      const suivants = { ...actuels }
      for (const d of data) {
        if (d.path && d.signedUrl) suivants[d.path] = { url: d.signedUrl, expire: maintenant + DUREE_LIEN * 1000 }
      }
      setLiens(suivants)
      ecrire(`tsena.liens-photos.${householdId}`, suivants)
    },
    [householdId],
  )

  const charger = useCallback(async () => {
    const [images, avis, membres] = await Promise.all([
      supabase.from('item_images').select('*').eq('household_id', householdId),
      supabase.from('item_reviews').select('*').eq('household_id', householdId),
      supabase.from('household_members').select('user_id, display_name').eq('household_id', householdId),
    ])
    if (images.error || avis.error || membres.error) return
    const suivantes: Donnees = {
      images: images.data,
      avis: avis.data,
      noms: Object.fromEntries(membres.data.map((m) => [m.user_id, m.display_name])),
    }
    setDonnees(suivantes)
    ecrire(`tsena.avis-images.${householdId}`, suivantes)
    await signer(images.data)
  }, [householdId, signer])

  useEffect(() => {
    const minuterie = setTimeout(() => void charger(), 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const imageParCode = useMemo(() => new Map(donnees.images.map((i) => [i.gtin, i])), [donnees.images])

  /** Adresse affichable de l'image d'un article, ou null. */
  const imageDe = useCallback(
    (gtin: string): string | null => {
      const image = imageParCode.get(gtin)
      if (!image) return null
      if (image.url) return image.url
      return image.storage_path ? (liens[image.storage_path]?.url ?? null) : null
    },
    [imageParCode, liens],
  )

  const aUneImage = useCallback((gtin: string) => imageParCode.has(gtin), [imageParCode])

  /** Avis d'un article, du plus récent au plus ancien. */
  const avisDe = useCallback(
    (gtin: string) =>
      donnees.avis.filter((a) => a.gtin === gtin).sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [donnees.avis],
  )

  const nomDe = useCallback((id: string) => (id === userId ? 'toi' : (donnees.noms[id] ?? 'un membre')), [donnees.noms, userId])

  /** Donne ou remplace son avis. Renvoie un message d'erreur, ou null. */
  const donnerAvis = useCallback(
    async (gtin: string, verdict: Verdict, commentaire: string): Promise<string | null> => {
      const { error } = await supabase
        .from('item_reviews')
        .upsert(
          { household_id: householdId, gtin, user_id: userId, verdict, comment: commentaire.trim() || null },
          { onConflict: 'household_id,gtin,user_id' },
        )
      if (error) return messageErreur(error)
      await charger()
      return null
    },
    [householdId, userId, charger],
  )

  const retirerAvis = useCallback(
    async (gtin: string): Promise<string | null> => {
      const { error } = await supabase
        .from('item_reviews')
        .delete()
        .eq('household_id', householdId)
        .eq('gtin', gtin)
        .eq('user_id', userId)
      if (error) return messageErreur(error)
      await charger()
      return null
    },
    [householdId, userId, charger],
  )

  /** Cherche l'image d'un article dans Open Food Facts et la garde si elle existe. */
  const completerDepuisOpenFoodFacts = useCallback(
    async (gtin: string) => {
      if (imageParCode.has(gtin) || !navigator.onLine) return
      const url = await chercherImageOpenFoodFacts(gtin)
      if (!url) return
      const { error } = await supabase
        .from('item_images')
        .upsert({ household_id: householdId, gtin, source: 'open_food_facts', url, storage_path: null })
      if (!error) await charger()
    },
    [householdId, imageParCode, charger],
  )

  /** Réduit et range une photo prise par la famille ; elle remplace l'image précédente. */
  const envoyerPhoto = useCallback(
    async (gtin: string, fichier: File): Promise<string | null> => {
      let photo: Blob
      try {
        photo = await reduire(fichier)
      } catch {
        return 'Cette photo n’a pas pu être lue.'
      }
      const chemin = `${householdId}/${gtin}.jpg`
      const envoi = await supabase.storage
        .from(COMPARTIMENT)
        .upload(chemin, photo, { upsert: true, contentType: 'image/jpeg' })
      if (envoi.error) return messageErreur(envoi.error)
      const { error } = await supabase
        .from('item_images')
        .upsert({ household_id: householdId, gtin, source: 'photo', url: null, storage_path: chemin })
      if (error) return messageErreur(error)
      // Nouveau lien : l'ancienne photo, gardée en cache sous l'ancien lien, n'est plus affichée.
      await signer([{ storage_path: chemin } as Image], [chemin])
      await charger()
      return null
    },
    [householdId, signer, charger],
  )

  return { imageDe, aUneImage, avisDe, nomDe, donnerAvis, retirerAvis, completerDepuisOpenFoodFacts, envoyerPhoto }
}
