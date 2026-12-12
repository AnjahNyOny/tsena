import { useMemo, useState, type FormEvent } from 'react'
import { Compteur, EtatBoutons } from '../composants/EtatBoutons'
import { Icone } from '../composants/Icone'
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
  const [creation, setCreation] = useState<{ nom: string; categorieId: string; emplacementId: string } | null>(null)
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
    })
  }

  async function creer(event: FormEvent) {
    event.preventDefault()
    if (!creation) return
    const emplacement = emplacements.find((l) => l.id === creation.emplacementId) ?? null
    const ok = await inv.creerEtAjouter(creation.nom, creation.categorieId, emplacement)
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
  emplacements: Emplacement[]
  ouvert: boolean
  onOuvrir: () => void
  inv: ReturnType<typeof useInventaire>
}

function LigneInventaire({ element: e, nom, emplacements, ouvert, onOuvrir, inv }: LigneProps) {
  const alerte = alertePeremption(e.expires_on)

  return (
    <li className="ligne-inventaire" id={`inv-${e.id}`}>
      <div className="ligne-haut">
        <button type="button" className="ligne-nom" onClick={onOuvrir} aria-expanded={ouvert}>
          <span className="nom">{nom}</span>
          {alerte && <span className="etat etat-out">{alerte}</span>}
        </button>
        {e.track_quantity ? (
          <Compteur quantite={e.quantity ?? 0} onChange={(q) => inv.changerQuantite(e, q)} nom={nom} />
        ) : (
          <EtatBoutons etat={e.stock_state} onChange={(etat) => inv.changerEtat(e, etat)} nom={nom} />
        )}
      </div>

      {ouvert && (
        <div className="details">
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

          <label className="case-option">
            <input
              type="checkbox"
              checked={e.track_quantity}
              onChange={(ev) =>
                inv.modifier(e, {
                  track_quantity: ev.target.checked,
                  quantity: ev.target.checked ? (e.quantity ?? 1) : e.quantity,
                })
              }
            />
            Suivre la quantité (œufs, conserves…)
          </label>

          {e.track_quantity && (
            <label>
              Ajouter à la liste quand il en reste
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="ex. 2"
                defaultValue={e.min_quantity ?? ''}
                onBlur={(ev) => inv.modifier(e, { min_quantity: ev.target.value === '' ? null : Number(ev.target.value) })}
              />
            </label>
          )}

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
