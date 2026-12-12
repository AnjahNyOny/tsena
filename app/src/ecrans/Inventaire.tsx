import { useMemo, useState, type FormEvent } from 'react'
import { ChoixMesure } from '../composants/ChoixMesure'
import { Icone } from '../composants/Icone'
import { EditeurQuantite, Quantite } from '../composants/Quantite'
import {
  CHOIX_MESURE_INITIAL,
  MESURE_PAR_DEFAUT,
  sousTitre,
  versMesure,
  type ChoixMesureValeur,
  type Mesure,
} from '../inventaire/mesure'
import {
  useInventaire,
  type Element,
  type Emplacement,
  type ProduitCatalogue,
} from '../inventaire/useInventaire'
import { alertePeremption, joursAvant } from '../inventaire/peremption'
import { correspondanceExacte, rechercherProduits } from '../lib/recherche'
import { PremiereVerification } from './PremiereVerification'

export function Inventaire({ householdId }: { householdId: string }) {
  const inv = useInventaire(householdId)
  const { elements, emplacements, produits, categories, charge, message } = inv
  const clePasse = `tsena.premier-inventaire-passe.${householdId}`
  const [passe, setPasse] = useState(() => localStorage.getItem(clePasse) === '1')
  const [saisie, setSaisie] = useState('')
  const [creation, setCreation] = useState<{
    nom: string
    categorieId: string
    emplacementId: string
    mesure: ChoixMesureValeur
  } | null>(null)
  const [ouvert, setOuvert] = useState<string | null>(null)

  const produitsParId = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits])
  const enStock = useMemo(() => new Set(elements.map((e) => e.generic_product_id)), [elements])
  const nom = (e: Element) => produitsParId.get(e.generic_product_id)?.name ?? 'Produit'

  const suggestions = useMemo(() => rechercherProduits(produits, saisie), [produits, saisie])

  // Produits périmés ou qui expirent bientôt, du plus urgent au moins urgent.
  const aConsommer = useMemo(
    () =>
      elements
        .filter((e) => alertePeremption(e.expires_on) !== null)
        .sort((a, b) => joursAvant(a.expires_on!) - joursAvant(b.expires_on!)),
    [elements],
  )
  const exacte = correspondanceExacte(suggestions, saisie)

  const groupes = useMemo(() => {
    const parEmplacement = new Map<string, Element[]>()
    for (const e of elements) {
      const id = e.location_id ?? 'aucun'
      parEmplacement.set(id, [...(parEmplacement.get(id) ?? []), e])
    }
    return [...emplacements, { id: 'aucun', name: 'Sans emplacement', kind: 'other' as const, sort_order: 99 }]
      .filter((l) => parEmplacement.has(l.id))
      .map((l) => ({
        emplacement: l,
        elements: parEmplacement
          .get(l.id)!
          .sort((a, b) =>
            (produitsParId.get(a.generic_product_id)?.name ?? '').localeCompare(
              produitsParId.get(b.generic_product_id)?.name ?? '',
              'fr',
            ),
          ),
      }))
  }, [elements, emplacements, produitsParId])

  if (charge && elements.length === 0 && !passe && produits.length > 0) {
    return (
      <PremiereVerification
        produits={produits}
        emplacements={emplacements}
        emplacementSuggere={inv.emplacementSuggere}
        onAjouter={inv.ajouter}
        onPasser={() => {
          localStorage.setItem(clePasse, '1')
          setPasse(true)
        }}
      />
    )
  }

  async function ajouterProduit(p: ProduitCatalogue) {
    if (enStock.has(p.id)) return
    const ok = await inv.ajouter([{ produitId: p.id, emplacementId: inv.emplacementSuggere(p)?.id ?? null }])
    if (ok) setSaisie('')
  }

  function commencerCreation() {
    setCreation({
      nom: saisie.trim(),
      categorieId: categories.find((c) => c.slug === 'alimentation')?.id ?? categories[0]?.id ?? '',
      emplacementId: emplacements[0]?.id ?? '',
      mesure: CHOIX_MESURE_INITIAL,
    })
  }

  async function creer(event: FormEvent) {
    event.preventDefault()
    if (!creation) return
    const emplacement = emplacements.find((l) => l.id === creation.emplacementId) ?? null
    const ok = await inv.creerEtAjouter(creation.nom, creation.categorieId, emplacement, versMesure(creation.mesure))
    if (ok) {
      setCreation(null)
      setSaisie('')
    }
  }

  function soumettre(event: FormEvent) {
    event.preventDefault()
    if (!saisie.trim()) return
    if (exacte) void ajouterProduit(exacte)
    else commencerCreation()
  }

  return (
    <section className="page">
      <h1>Inventaire</h1>

      {creation ? (
        <form className="carte formulaire" onSubmit={creer}>
          <h2>Nouveau produit</h2>
          <label>
            Nom
            <input required maxLength={80} value={creation.nom} onChange={(e) => setCreation({ ...creation, nom: e.target.value })} />
          </label>
          <label>
            Catégorie
            <select value={creation.categorieId} onChange={(e) => setCreation({ ...creation, categorieId: e.target.value })}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Emplacement
            <select value={creation.emplacementId} onChange={(e) => setCreation({ ...creation, emplacementId: e.target.value })}>
              {emplacements.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <ChoixMesure valeur={creation.mesure} onChange={(m) => setCreation({ ...creation, mesure: m })} />
          <button type="submit" className="bouton-principal">
            Créer et ajouter
          </button>
          <button type="button" className="bouton-lien" onClick={() => setCreation(null)}>
            Annuler
          </button>
        </form>
      ) : (
        <form className="ajout" onSubmit={soumettre} role="search">
          <Icone nom="plus" taille={18} />
          <input
            type="text"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="Ajouter un produit à l’inventaire…"
            aria-label="Ajouter un produit à l’inventaire"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
          />
          {saisie.trim() && (
            <ul className="suggestions" role="listbox">
              {suggestions.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => ajouterProduit(p)} disabled={enStock.has(p.id)}>
                    <span>{p.name}</span>
                    <small>
                      {enStock.has(p.id) ? 'déjà dans l’inventaire' : (inv.emplacementSuggere(p)?.name ?? '')}
                    </small>
                  </button>
                </li>
              ))}
              {!exacte && (
                <li>
                  <button type="button" onClick={commencerCreation}>
                    <span>Créer « {saisie.trim()} »</span>
                    <small>nouveau produit pour votre foyer</small>
                  </button>
                </li>
              )}
            </ul>
          )}
        </form>
      )}

      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}

      {aConsommer.length > 0 && (
        <div className="carte alerte-peremption" role="status">
          <h2>À consommer bientôt</h2>
          <ul className="liste-simple">
            {aConsommer.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="ligne-alerte"
                  onClick={() => {
                    setOuvert(e.id)
                    requestAnimationFrame(() =>
                      document.getElementById(`inv-${e.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
                    )
                  }}
                >
                  <span>{nom(e)}</span>
                  <span className="etat etat-out">{alertePeremption(e.expires_on)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {charge && elements.length === 0 && (
        <div className="carte vide">
          <p>L’inventaire est vide.</p>
          <p className="discret">Ajoute les produits que vous gardez à la maison avec le champ ci-dessus.</p>
        </div>
      )}

      {groupes.map(({ emplacement, elements: liste }) => (
        <div key={emplacement.id} className="groupe">
          <h2>{emplacement.name}</h2>
          <ul className="articles">
            {liste.map((e) => (
              <LigneInventaire
                key={e.id}
                element={e}
                nom={nom(e)}
                mesure={produitsParId.get(e.generic_product_id) ?? MESURE_PAR_DEFAUT}
                emplacements={emplacements}
                ouvert={ouvert === e.id}
                onOuvrir={() => setOuvert(ouvert === e.id ? null : e.id)}
                inv={inv}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

type LigneProps = {
  element: Element
  nom: string
  mesure: Mesure
  emplacements: Emplacement[]
  ouvert: boolean
  onOuvrir: () => void
  inv: ReturnType<typeof useInventaire>
}

function LigneInventaire({ element: e, nom, mesure, emplacements, ouvert, onOuvrir, inv }: LigneProps) {
  const alerte = alertePeremption(e.expires_on)
  const sous = sousTitre(e.quantity, mesure)

  return (
    <li className="ligne-inventaire" id={`inv-${e.id}`}>
      <div className="ligne-haut">
        <button type="button" className="ligne-nom" onClick={onOuvrir} aria-expanded={ouvert}>
          <span className="ligne-titre">
            <span className="nom">{nom}</span>
            {e.stock_state !== 'full' && (
              <span className={`etat etat-${e.stock_state}`}>{e.stock_state === 'low' ? 'bas' : 'fini'}</span>
            )}
            {alerte && <span className="etat etat-out">{alerte}</span>}
          </span>
          {sous && <span className="sous-titre">{sous}</span>}
        </button>
        <Quantite
          quantite={e.quantity}
          mesure={mesure}
          nom={nom}
          onChange={(q) => inv.changerQuantite(e, q)}
          onOuvrir={() => {
            if (!ouvert) onOuvrir()
          }}
        />
      </div>

      {ouvert && (
        <div className="details">
          <EditeurQuantite
            quantite={e.quantity}
            mesure={mesure}
            seuil={e.min_quantity}
            onChange={(q) => inv.changerQuantite(e, q)}
            onSeuil={(seuil) => inv.modifier(e, { min_quantity: seuil })}
          />

          <label>
            Emplacement
            <select value={e.location_id ?? ''} onChange={(ev) => inv.modifier(e, { location_id: ev.target.value || null })}>
              <option value="">Sans emplacement</option>
              {emplacements.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Date de péremption (facultatif)
            <input
              type="date"
              defaultValue={e.expires_on ?? ''}
              onChange={(ev) => inv.modifier(e, { expires_on: ev.target.value || null })}
            />
          </label>

          <button
            type="button"
            className="bouton-secondaire"
            onClick={() => {
              if (confirm(`Retirer « ${nom} » de l’inventaire ?`)) void inv.retirer(e)
            }}
          >
            Retirer de l’inventaire
          </button>
        </div>
      )}
    </li>
  )
}
