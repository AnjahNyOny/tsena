import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChoixMesure } from '../composants/ChoixMesure'
import { EditeurQuantite, Quantite } from '../composants/Quantite'
import {
  CHOIX_MESURE_INITIAL,
  formaterQuantite,
  MESURE_PAR_DEFAUT,
  versMesure,
  type ChoixMesureValeur,
} from '../inventaire/mesure'
import { alertePeremption } from '../inventaire/peremption'
import { useInventaire, type Etat, type ProduitCatalogue } from '../inventaire/useInventaire'
import { messageErreur } from '../lib/erreurs'
import { rechercherProduits } from '../lib/recherche'
import { supabase } from '../lib/supabase'
import { normaliser } from '../lib/texte'
import { Camera } from '../scan/Camera'
import { codeCourt, normaliserCode } from '../scan/codes'
import { afficherFormat, UNITES_FORMAT, type UniteFormat } from '../scan/formats'
import { chercherOpenFoodFacts } from '../scan/openFoodFacts'
import { useArticles, type Article, type FicheArticle } from '../scan/useArticles'
import { useAvisImages } from '../scan/useAvisImages'
import { EncadreAvis, TonAvis } from '../composants/Avis'
import { Icone } from '../composants/Icone'
import { Vignette } from '../composants/Vignette'

const PHRASE_ETAT: Record<Etat, string> = {
  full: 'Il y en a à la maison',
  low: 'Il en reste un peu',
  out: 'Il n’y en a plus',
}

export function Scanner({ householdId, userId }: { householdId: string; userId: string }) {
  const inv = useInventaire(householdId)
  const articles = useArticles(householdId)
  const ai = useAvisImages(householdId, userId)
  const [gtin, setGtin] = useState<string | null>(null)
  const [edition, setEdition] = useState(false)
  const [tour, setTour] = useState(0)
  const [codeTape, setCodeTape] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [aAcheter, setAAcheter] = useState<Set<string>>(new Set())

  const chargerListe = useCallback(async () => {
    const { data } = await supabase
      .from('shopping_list_items')
      .select('generic_product_id')
      .eq('household_id', householdId)
      .eq('status', 'pending')
    if (data) setAAcheter(new Set(data.flatMap((a) => (a.generic_product_id ? [a.generic_product_id] : []))))
  }, [householdId])

  useEffect(() => {
    const minuterie = setTimeout(() => void chargerListe(), 0)
    return () => clearTimeout(minuterie)
  }, [chargerListe])

  useEffect(() => {
    if (!message) return
    const minuterie = setTimeout(() => setMessage(null), 4500)
    return () => clearTimeout(minuterie)
  }, [message])

  const article = gtin ? articles.trouver(gtin) : null

  function recommencer() {
    setGtin(null)
    setEdition(false)
    setCodeTape('')
    setTour((t) => t + 1)
    void chargerListe()
  }

  function chercherCodeTape(event: FormEvent) {
    event.preventDefault()
    const code = normaliserCode(codeTape)
    if (code) setGtin(code)
    else setMessage('Code invalide : vérifie les chiffres sous le code-barres.')
  }

  return (
    <section className="page">
      <h1>Scanner</h1>

      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}

      {!gtin && (
        <>
          <Camera key={tour} onCode={setGtin} />
          <p className="discret centre">Vise le code-barres d’un produit.</p>
          <form className="ajout ligne-formulaire" onSubmit={chercherCodeTape}>
            <input
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Ou tape les chiffres du code"
              aria-label="Chiffres du code-barres"
              value={codeTape}
              onChange={(e) => setCodeTape(e.target.value)}
            />
            <button type="submit" className="bouton-secondaire bouton-court">
              Chercher
            </button>
          </form>
        </>
      )}

      {gtin && (article === null || edition) && (
        <FormulaireArticle
          key={`${gtin}-${edition}`}
          gtin={gtin}
          article={edition ? article : null}
          inv={inv}
          householdId={householdId}
          onEnregistrer={async (fiche) => {
            const erreur = await articles.enregistrer(gtin, fiche)
            if (erreur) {
              setMessage(erreur)
              return
            }
            setEdition(false)
          }}
          onAnnuler={article ? () => setEdition(false) : recommencer}
        />
      )}

      {gtin && article && !edition && (
        <Resultat
          key={gtin}
          gtin={gtin}
          article={article}
          ai={ai}
          userId={userId}
          inv={inv}
          aAcheter={aAcheter}
          householdId={householdId}
          onListeChangee={chargerListe}
          onMessage={setMessage}
          onModifier={() => setEdition(true)}
        />
      )}

      {gtin && !edition && (
        <button type="button" className="bouton-principal" onClick={recommencer}>
          Scanner un autre produit
        </button>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- Résultat d'un code connu

type ResultatProps = {
  gtin: string
  article: Article
  ai: ReturnType<typeof useAvisImages>
  userId: string
  inv: ReturnType<typeof useInventaire>
  aAcheter: Set<string>
  householdId: string
  onListeChangee: () => Promise<void>
  onMessage: (message: string) => void
  onModifier: () => void
}

function Resultat({ gtin, article, ai, userId, inv, aAcheter, householdId, onListeChangee, onMessage, onModifier }: ResultatProps) {
  const produit = inv.produits.find((p) => p.id === article.generic_product_id)
  const element = inv.elements.find((e) => e.generic_product_id === article.generic_product_id)
  const emplacement = element ? inv.emplacements.find((l) => l.id === element.location_id) : undefined
  const nom = produit?.name ?? 'Produit'
  const detail = [article.name, article.brand, afficherFormat(article.format_quantity, article.format_unit)]
    .filter((x) => x && normaliser(x) !== normaliser(nom))
    .join(' · ')
  const alerte = element ? alertePeremption(element.expires_on) : null
  const dansLaListe = aAcheter.has(article.generic_product_id)
  const mesure = produit ?? MESURE_PAR_DEFAUT
  const [editeur, setEditeur] = useState(false)
  const [envoiPhoto, setEnvoiPhoto] = useState(false)
  const { completerDepuisOpenFoodFacts } = ai
  const avisFamille = ai.avisDe(gtin).filter((a) => a.user_id !== userId)

  // Pas encore d'image pour ce code : on regarde dans Open Food Facts.
  useEffect(() => {
    void completerDepuisOpenFoodFacts(gtin)
  }, [gtin, completerDepuisOpenFoodFacts])

  async function choisirPhoto(fichier: File | undefined) {
    if (!fichier) return
    setEnvoiPhoto(true)
    const erreur = await ai.envoyerPhoto(gtin, fichier)
    setEnvoiPhoto(false)
    onMessage(erreur ?? 'Photo enregistrée.')
  }

  async function changerQuantite(quantite: number) {
    if (!element) return
    await inv.changerQuantite(element, quantite)
    // La base ajoute elle-même à la liste un produit passé sous son seuil.
    setTimeout(() => void onListeChangee(), 600)
  }

  async function ajouterALaListe() {
    const { error } = await supabase
      .from('shopping_list_items')
      .insert({ household_id: householdId, generic_product_id: article.generic_product_id, origin: 'manual' })
    if (error && error.code !== '23505') {
      onMessage(messageErreur(error))
      return
    }
    onMessage(`« ${nom} » est dans la liste.`)
    await onListeChangee()
  }

  async function ajouterALInventaire() {
    if (!produit) return
    // Un produit scanné est en main : on part d'un achat habituel (1 bouteille, 1 paquet de 12…).
    const ok = await inv.ajouter([
      {
        produitId: produit.id,
        emplacementId: inv.emplacementSuggere(produit)?.id ?? null,
        quantite: produit.usual_purchase ?? 1,
      },
    ])
    if (ok) onMessage(`« ${nom} » est dans l’inventaire.`)
  }

  return (
    <div className="carte resultat-scan">
      <div className="entete-produit">
        <div className="entete-image">
          <Vignette url={ai.imageDe(gtin)} grande />
          <label className="bouton-photo">
            <Icone nom="photo" taille={16} />
            {envoiPhoto ? 'Envoi…' : ai.aUneImage(gtin) ? 'Changer' : 'Photo'}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={envoiPhoto}
              onChange={(e) => {
                void choisirPhoto(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        </div>
        <div className="entete-texte">
          <p className="discret petit">Code {codeCourt(gtin)}</p>
          <h2>{nom}</h2>
          {detail && <p className="discret">{detail}</p>}
        </div>
      </div>

      {avisFamille.map((a) => (
        <EncadreAvis key={a.id} avis={a} auteur={ai.nomDe(a.user_id)} />
      ))}

      {element ? (
        <>
          <p className={`statut-stock statut-${element.stock_state}`}>
            {PHRASE_ETAT[element.stock_state]}
            {emplacement && <> · {emplacement.name}</>}
            {element.quantity !== null && <> · {formaterQuantite(element.quantity, mesure)}</>}
          </p>
          {alerte && <p className="etat etat-out alerte-ligne">{alerte}</p>}
          <div className="ligne-mesure">
            <span>{element.quantity === null ? 'Pas encore mesuré' : 'Il en reste'}</span>
            <Quantite
              quantite={element.quantity}
              mesure={mesure}
              nom={nom}
              onChange={changerQuantite}
              onOuvrir={() => setEditeur(true)}
            />
          </div>
          {editeur && (
            <EditeurQuantite
              quantite={element.quantity}
              mesure={mesure}
              seuil={element.min_quantity}
              onChange={changerQuantite}
              onSeuil={(seuil) => inv.modifier(element, { min_quantity: seuil })}
            />
          )}
          <label className="champ">
            Date de péremption (facultatif)
            <input
              type="date"
              defaultValue={element.expires_on ?? ''}
              onChange={(ev) => inv.modifier(element, { expires_on: ev.target.value || null })}
            />
          </label>
        </>
      ) : (
        <>
          <p className="statut-stock statut-absent">Pas dans l’inventaire</p>
          <button type="button" className="bouton-secondaire" onClick={ajouterALInventaire}>
            Ajouter à l’inventaire
          </button>
        </>
      )}

      {dansLaListe ? (
        <p className="etiquette alerte-ligne">Déjà dans la liste de courses</p>
      ) : (
        <button type="button" className="bouton-secondaire" onClick={ajouterALaListe}>
          Ajouter à la liste de courses
        </button>
      )}

      <hr className="separateur" />
      <TonAvis gtin={gtin} userId={userId} ai={ai} />

      <button type="button" className="bouton-lien" onClick={onModifier}>
        Ce n’est pas ça ? Modifier
      </button>
    </div>
  )
}

// ---------------------------------------------------------------- Code inconnu ou modification

type FormulaireProps = {
  gtin: string
  article: Article | null
  inv: ReturnType<typeof useInventaire>
  householdId: string
  onEnregistrer: (fiche: FicheArticle) => Promise<void>
  onAnnuler: () => void
}

function FormulaireArticle({ gtin, article, inv, householdId, onEnregistrer, onAnnuler }: FormulaireProps) {
  const [produitId, setProduitId] = useState<string | null>(article?.generic_product_id ?? null)
  const [recherche, setRecherche] = useState('')
  const [nom, setNom] = useState(article?.name ?? '')
  const [marque, setMarque] = useState(article?.brand ?? '')
  const [quantite, setQuantite] = useState(article?.format_quantity?.toString() ?? '')
  const [unite, setUnite] = useState<UniteFormat>(article?.format_unit ?? 'g')
  const [source, setSource] = useState<FicheArticle['source']>(article?.source ?? 'manual')
  const [recherchePublique, setRecherchePublique] = useState<'en-cours' | 'trouve' | 'absent' | null>(
    article ? null : 'en-cours',
  )
  const [creation, setCreation] = useState<{
    categorieId: string
    emplacementId: string
    mesure: ChoixMesureValeur
  } | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  // Code inconnu : on demande à Open Food Facts (seul le code-barres est envoyé).
  useEffect(() => {
    if (article) return
    let annule = false
    void chercherOpenFoodFacts(gtin).then((fiche) => {
      if (annule) return
      if (!fiche) {
        setRecherchePublique('absent')
        return
      }
      setRecherchePublique('trouve')
      setSource('open_food_facts')
      if (fiche.nom) setNom(fiche.nom)
      if (fiche.marque) setMarque(fiche.marque)
      if (fiche.format) {
        setQuantite(String(fiche.format.quantite))
        setUnite(fiche.format.unite)
      }
    })
    return () => {
      annule = true
    }
  }, [article, gtin])

  const produit = inv.produits.find((p) => p.id === produitId)

  // Produits qui correspondent au nom trouvé : « Riz basmati » → Riz (nom contenu),
  // « Mayo » → Mayonnaise (début de mot). Les noms contenus passent en premier.
  const devines = useMemo(() => {
    const texte = normaliser(nom)
    if (!texte) return []
    const mots = texte.split(/[^a-z0-9]+/).filter((m) => m.length >= 4)
    return inv.produits
      .map((p) => {
        const n = normaliser(p.name)
        if (n.length >= 3 && texte.includes(n)) return { p, rang: 0 }
        const motsProduit = n.split(/[^a-z0-9]+/)
        if (mots.some((m) => motsProduit.some((mp) => mp.startsWith(m)))) return { p, rang: 1 }
        return null
      })
      .filter((x) => x !== null)
      .sort((a, b) => a.rang - b.rang)
      .slice(0, 4)
      .map((x) => x.p)
  }, [inv.produits, nom])

  const suggestions = useMemo(() => rechercherProduits(inv.produits, recherche), [inv.produits, recherche])

  function choisir(p: ProduitCatalogue) {
    setProduitId(p.id)
    setRecherche('')
    setCreation(null)
  }

  async function creerProduit() {
    if (!creation || !recherche.trim()) return
    const emplacement = inv.emplacements.find((l) => l.id === creation.emplacementId)
    const { data, error } = await supabase
      .from('generic_products')
      .insert({
        household_id: householdId,
        name: recherche.trim(),
        category_id: creation.categorieId,
        suggested_location: emplacement?.kind ?? null,
        ...versMesure(creation.mesure),
      })
      .select('id')
      .single()
    if (error) {
      setErreur(error.code === '23505' ? 'Un produit porte déjà ce nom.' : messageErreur(error))
      return
    }
    // Recharge le catalogue (via l'inventaire) pour que le nouveau produit s'affiche.
    await inv.recharger()
    setProduitId(data.id)
    setRecherche('')
    setCreation(null)
  }

  async function enregistrer(event: FormEvent) {
    event.preventDefault()
    if (!produitId) {
      setErreur('Choisis d’abord le produit.')
      return
    }
    const q = Number(quantite.replace(',', '.'))
    setEnvoi(true)
    setErreur(null)
    await onEnregistrer({
      generic_product_id: produitId,
      name: nom.trim() || null,
      brand: marque.trim() || null,
      format_quantity: quantite.trim() && q > 0 ? q : null,
      format_unit: quantite.trim() && q > 0 ? unite : null,
      source,
    })
    setEnvoi(false)
  }

  return (
    <form className="carte formulaire formulaire-article" onSubmit={enregistrer}>
      <p className="discret petit">Code {codeCourt(gtin)}</p>
      <h2>{article ? 'Modifier ce produit' : 'Code inconnu : c’est quoi ?'}</h2>
      {recherchePublique === 'en-cours' && <p className="discret">Recherche dans Open Food Facts…</p>}
      {recherchePublique === 'trouve' && <p className="discret">Trouvé dans Open Food Facts : vérifie et complète.</p>}
      {recherchePublique === 'absent' && <p className="discret">Pas trouvé dans Open Food Facts : choisis le produit.</p>}

      <div className="champ">
        <span>Produit (pour l’inventaire et la liste)</span>
        {produit ? (
          <div className="produit-choisi">
            <strong>{produit.name}</strong>
            <button type="button" className="bouton-lien" onClick={() => setProduitId(null)}>
              Changer
            </button>
          </div>
        ) : (
          <>
            <small className="discret">Choisis le produit pour pouvoir enregistrer.</small>
            {devines.length > 0 && (
              <div className="puces">
                {devines.map((p) => (
                  <button key={p.id} type="button" className="puce" onClick={() => choisir(p)}>
                    {p.name}
                  </button>
                ))}
              </div>
            )}
            <input
              type="text"
              autoComplete="off"
              placeholder="Chercher : riz, beurre, papier…"
              aria-label="Chercher le produit"
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value)
                setCreation(null)
              }}
            />
            {recherche.trim() && (
              <ul className="choix-produits">
                {suggestions.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => choisir(p)}>
                      {p.name}
                    </button>
                  </li>
                ))}
                {!suggestions.some((p) => normaliser(p.name) === normaliser(recherche)) && (
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        setCreation({
                          categorieId:
                            inv.categories.find((c) => c.slug === 'alimentation')?.id ?? inv.categories[0]?.id ?? '',
                          emplacementId: inv.emplacements[0]?.id ?? '',
                          mesure: CHOIX_MESURE_INITIAL,
                        })
                      }
                    >
                      Créer « {recherche.trim()} » <small>nouveau produit du foyer</small>
                    </button>
                  </li>
                )}
              </ul>
            )}
            {creation && (
              <div className="sous-formulaire">
                <label>
                  Catégorie
                  <select
                    value={creation.categorieId}
                    onChange={(e) => setCreation({ ...creation, categorieId: e.target.value })}
                  >
                    {inv.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Rangé dans
                  <select
                    value={creation.emplacementId}
                    onChange={(e) => setCreation({ ...creation, emplacementId: e.target.value })}
                  >
                    {inv.emplacements.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>
                <ChoixMesure valeur={creation.mesure} onChange={(m) => setCreation({ ...creation, mesure: m })} />
                <button type="button" className="bouton-secondaire" onClick={creerProduit}>
                  Créer le produit
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <label>
        Nom sur l’emballage (facultatif)
        <input maxLength={120} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex. Riz basmati" />
      </label>
      <label>
        Marque (facultatif)
        <input maxLength={80} value={marque} onChange={(e) => setMarque(e.target.value)} placeholder="ex. Rooster" />
      </label>
      <div className="champ">
        <span>Format (facultatif)</span>
        <div className="ligne-formulaire">
          <input
            inputMode="decimal"
            aria-label="Quantité du format"
            placeholder="ex. 2"
            value={quantite}
            onChange={(e) => setQuantite(e.target.value)}
          />
          <select aria-label="Unité du format" value={unite} onChange={(e) => setUnite(e.target.value as UniteFormat)}>
            {UNITES_FORMAT.map((u) => (
              <option key={u.valeur} value={u.valeur}>
                {u.libelle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {erreur && (
        <p className="erreur" role="alert">
          {erreur}
        </p>
      )}
      <button type="submit" className="bouton-principal" disabled={envoi || !produitId}>
        {envoi ? 'Enregistrement…' : 'Enregistrer pour toute la famille'}
      </button>
      <button type="button" className="bouton-lien" onClick={onAnnuler}>
        Annuler
      </button>
    </form>
  )
}
