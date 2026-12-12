import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { correspondanceExacte, rechercherProduits } from '../lib/recherche'
import type { Article } from '../liste/operations'
import { Icone } from '../composants/Icone'
import { formaterQuantite, type Mesure } from '../inventaire/mesure'
import { useListe, type Produit, type Stock } from '../liste/useListe'
import { ProchainesCourses } from '../composants/ProchainesCourses'
import { Vignette } from '../composants/Vignette'
import { codeCourt } from '../scan/codes'
import { useArticles, type Article as ArticleCode } from '../scan/useArticles'
import { useAvisImages } from '../scan/useAvisImages'

type Apercu = { image: string | null; aimes: string[]; evites: string[] }

/** Nom court d'une marque ou d'un article précis : « Marque B », sinon son nom, sinon son code. */
function libelleArticle(a: ArticleCode) {
  return a.brand ?? a.name ?? `code ${codeCourt(a.gtin)}`
}

const ETATS: Record<Stock['stock_state'], string> = { full: 'plein', low: 'bas', out: 'fini' }

/** Ce qui reste à la maison : « 2 ½ sachets » si la quantité est connue, sinon l'état (plein, bas, fini). */
function reste(stock: Stock, mesure: Mesure | undefined) {
  return stock.quantity !== null && mesure ? formaterQuantite(stock.quantity, mesure) : ETATS[stock.stock_state]
}

export function Liste({ householdId, userId }: { householdId: string; userId: string }) {
  const { articles, produits, categories, stocks, enLigne, enAttente, message, ajouter, basculer, supprimer, terminerLesCourses } =
    useListe(householdId, userId)
  const [saisie, setSaisie] = useState('')
  const { articles: articlesCodes } = useArticles(householdId)
  const { avisDe, imageDe } = useAvisImages(householdId, userId)

  // Par produit : l'image à montrer et les marques aimées ou à éviter (dernier avis de la famille).
  const apercus = useMemo(() => {
    const parCode = new Map<string, ArticleCode>()
    for (const a of articlesCodes) {
      // La fiche du foyer passe avant la fiche commune pour un même code.
      if (!parCode.has(a.gtin) || a.household_id === householdId) parCode.set(a.gtin, a)
    }
    const resultat = new Map<string, Apercu>()
    for (const a of parCode.values()) {
      const apercu = resultat.get(a.generic_product_id) ?? { image: null, aimes: [], evites: [] }
      const verdict = avisDe(a.gtin)[0]?.verdict
      const libelle = libelleArticle(a)
      if (verdict === 'like' && !apercu.aimes.includes(libelle)) apercu.aimes.push(libelle)
      if (verdict === 'avoid' && !apercu.evites.includes(libelle)) apercu.evites.push(libelle)
      const image = imageDe(a.gtin)
      if (image && (!apercu.image || verdict === 'like')) apercu.image = image
      resultat.set(a.generic_product_id, apercu)
    }
    return resultat
  }, [articlesCodes, householdId, avisDe, imageDe])

  const produitsParId = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits])
  const stockParProduit = useMemo(() => new Map(stocks.map((s) => [s.generic_product_id, s])), [stocks])
  const enListe = useMemo(
    () => new Set(articles.filter((a) => a.status === 'pending').map((a) => a.generic_product_id)),
    [articles],
  )

  const nomArticle = useCallback(
    (a: Article) =>
      a.label ?? (a.generic_product_id ? produitsParId.get(a.generic_product_id)?.name : undefined) ?? 'Produit',
    [produitsParId],
  )

  // ------------------------------------------------------------ Suggestions
  const suggestions = useMemo(() => rechercherProduits(produits, saisie), [produits, saisie])
  const exacte = correspondanceExacte(suggestions, saisie)

  function choisir(entree: { produit: Produit } | { texte: string }) {
    ajouter(entree)
    setSaisie('')
  }

  function soumettre(event: FormEvent) {
    event.preventDefault()
    if (!saisie.trim()) return
    choisir(exacte ? { produit: exacte } : { texte: saisie })
  }

  function indice(p: Produit) {
    if (enListe.has(p.id)) return 'déjà dans la liste'
    const stock = stockParProduit.get(p.id)
    if (!stock) return null
    return `à la maison : ${reste(stock, p)}${stock.location ? ` · ${stock.location}` : ''}`
  }

  // ------------------------------------------------------------ Groupes
  const aAcheter = useMemo(() => articles.filter((a) => a.status === 'pending'), [articles])
  const dansLePanier = articles
    .filter((a) => a.status === 'bought')
    .sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? ''))

  const groupes = useMemo(() => {
    const parCategorie = new Map<string, Article[]>()
    for (const a of aAcheter) {
      const categorieId = (a.generic_product_id && produitsParId.get(a.generic_product_id)?.category_id) || 'autre'
      parCategorie.set(categorieId, [...(parCategorie.get(categorieId) ?? []), a])
    }
    const ordre = [...categories.map((c) => ({ id: c.id, nom: c.name })), { id: 'autre', nom: 'Autres' }]
    return ordre
      .filter((c) => parCategorie.has(c.id))
      .map((c) => ({
        ...c,
        articles: parCategorie.get(c.id)!.sort((x, y) => nomArticle(x).localeCompare(nomArticle(y), 'fr')),
      }))
  }, [aAcheter, categories, produitsParId, nomArticle])

  return (
    <section className="page">
      <h1>Liste de courses</h1>

      {(!enLigne || enAttente > 0) && (
        <p className="bandeau-hors-ligne" role="status">
          {enLigne
            ? 'Envoi des changements…'
            : `Hors ligne${enAttente > 0 ? ` · ${enAttente} changement${enAttente > 1 ? 's' : ''} en attente` : ''}. Tout sera envoyé au retour du réseau.`}
        </p>
      )}

      <ProchainesCourses householdId={householdId} />

      <form className="ajout" onSubmit={soumettre} role="search">
        <Icone nom="plus" taille={18} />
        <input
          type="text"
          enterKeyHint="done"
          autoComplete="off"
          placeholder="Ajouter un produit…"
          aria-label="Ajouter un produit"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
        />
        {saisie.trim() && (
          <ul className="suggestions" role="listbox">
            {suggestions.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => choisir({ produit: p })} disabled={enListe.has(p.id)}>
                  <span>{p.name}</span>
                  {indice(p) && <small>{indice(p)}</small>}
                </button>
              </li>
            ))}
            {!exacte && (
              <li>
                <button type="button" onClick={() => choisir({ texte: saisie })}>
                  <span>Ajouter « {saisie.trim()} »</span>
                </button>
              </li>
            )}
          </ul>
        )}
      </form>

      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}

      {aAcheter.length === 0 && dansLePanier.length === 0 && (
        <div className="carte vide">
          <p>La liste est vide.</p>
          <p className="discret">
            Ajoute un produit ci-dessus. Les produits marqués « bas » ou « fini » dans l’inventaire s’ajoutent tout
            seuls.
          </p>
        </div>
      )}

      {groupes.map((g) => (
        <div key={g.id} className="groupe">
          <h2>{g.nom}</h2>
          <ul className="articles">
            {g.articles.map((a) => {
              const stock = a.generic_product_id ? stockParProduit.get(a.generic_product_id) : undefined
              const apercu = a.generic_product_id ? apercus.get(a.generic_product_id) : undefined
              return (
                <li key={a.id}>
                  <button type="button" className="case" onClick={() => basculer(a)} aria-pressed={false}>
                    <span className="coche" aria-hidden="true" />
                    <Vignette url={apercu?.image ?? null} />
                    <span className="nom-bloc">
                      <span className="nom">{nomArticle(a)}</span>
                      {apercu && (apercu.aimes.length > 0 || apercu.evites.length > 0) && (
                        <span className="ligne-avis">
                          {apercu.aimes.length > 0 && <span className="avis-aime">Prendre {apercu.aimes.join(', ')}</span>}
                          {apercu.evites.length > 0 && (
                            <span className="avis-evite">éviter {apercu.evites.join(', ')}</span>
                          )}
                        </span>
                      )}
                    </span>
                    {stock && stock.stock_state !== 'full' && (
                      <span className={`etat etat-${stock.stock_state}`}>
                        {stock.quantity !== null && stock.quantity > 0
                          ? `reste ${reste(stock, produitsParId.get(a.generic_product_id!))}`
                          : ETATS[stock.stock_state]}
                      </span>
                    )}
                    {a.origin === 'auto' && <span className="etiquette">auto</span>}
                  </button>
                  <button type="button" className="retirer" onClick={() => supprimer(a)} aria-label={`Retirer ${nomArticle(a)}`}>
                    <Icone nom="fermer" taille={18} />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {dansLePanier.length > 0 && (
        <div className="groupe panier">
          <h2>Dans le panier ({dansLePanier.length})</h2>
          <ul className="articles">
            {dansLePanier.map((a) => (
              <li key={a.id}>
                <button type="button" className="case cochee" onClick={() => basculer(a)} aria-pressed={true}>
                  <span className="coche" aria-hidden="true" />
                  <Vignette url={(a.generic_product_id && apercus.get(a.generic_product_id)?.image) || null} estompee />
                  <span className="nom">{nomArticle(a)}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="bouton-secondaire"
            onClick={() => {
              if (confirm('Retirer de la liste tous les articles du panier ?')) terminerLesCourses()
            }}
          >
            Terminer les courses
          </button>
        </div>
      )}
    </section>
  )
}
