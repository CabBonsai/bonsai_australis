'use client'

// app/soil-mix-builder/page.tsx
//
// Build a personal potting mix from the ingredient library (taken from the
// AusBonsai potting mix threads). Pick ingredients, set percentages to 100,
// save it as an "Untested" named mix on the Soil Mixes page. Reads the
// library from /api/soil-ingredients and saves through /api/soil-mixes.

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import CommunityMixes from './CommunityMixes'

type Ingredient = {
  id: string
  name: string
  category: 'Inorganic' | 'Organic' | 'Bagged mix' | 'Additive'
  organic_fraction: number | null
  ph: string | null
  test_result: string | null
  notes: string | null
  source: string | null
  archived: boolean
}

type Row = { ingredientId: string; percent: number }

type Preset = { label: string; verdict: string; parts: [string, number][]; note?: string }

// Blends as reported on the forum. Names must match the library.
const PRESETS: Preset[] = [
  {
    label: 'Standout 1',
    verdict: 'One of the two best blends (NBPCA test, ash seedlings)',
    parts: [['Diatomite (type not stated)', 50], ['Zeolite', 10], ['Carnarvon River Gravel (CRG)', 20], ['Coco peat', 20]],
  },
  {
    label: 'Standout 2',
    verdict: 'One of the two best blends (NBPCA test, ash seedlings)',
    parts: [['Carnarvon River Gravel (CRG)', 50], ['Richgro Native Potting Mix', 25], ['Coco peat', 25]],
    note: 'Reported as 25% large and 25% small gravel.',
  },
  {
    label: 'Native mix + sand',
    verdict: 'Used by two growers for River Red Gum and other natives',
    parts: [['Native potting mix (brand not stated)', 50], ['Coarse sand / river sand', 50]],
  },
  {
    label: 'Bark and coir blend',
    verdict: 'One grower\'s current mix (pH 5.5), recovered a sick red pine',
    parts: [['Diatomite (type not stated)', 40], ['Zeolite', 20], ['Pine bark mini nuggets', 20], ['Coco peat', 20]],
  },
  {
    label: 'Grew well: Akadama + gravel',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Akadama', 50], ['Carnarvon River Gravel (CRG)', 50]],
  },
  {
    label: 'Grew well: Diatomite + Richgro',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Diatomite (type not stated)', 50], ['Richgro Native Potting Mix', 50]],
  },
  {
    label: 'Grew well: Brick + Richgro',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Crushed brick', 50], ['Richgro Native Potting Mix', 50]],
  },
  {
    label: 'Grew well: Akadama, diatomite, zeolite',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Akadama', 34], ['Diatomite (type not stated)', 33], ['Zeolite', 33]],
    note: 'Reported as thirds.',
  },
  {
    label: 'Grew well: Diatomite + zeolite',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Diatomite (type not stated)', 67], ['Zeolite', 33]],
    note: 'Reported as 66% and 33%.',
  },
  {
    label: 'Grew well: Gravel + coco peat',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Carnarvon River Gravel (CRG)', 75], ['Coco peat', 25]],
  },
  {
    label: 'Grew well: Chinese akadama + coco peat',
    verdict: 'Grew well (NBPCA test)',
    parts: [['Chinese akadama', 75], ['Coco peat', 25]],
  },
  {
    label: 'Worst: Diatomite + spongelite',
    verdict: 'Among the worst blends (NBPCA test); shown for comparison',
    parts: [['Diatomite (type not stated)', 50], ['Spongelite', 50]],
  },
  {
    label: 'Worst: Brick + perlite',
    verdict: 'Among the worst blends (NBPCA test), though one fig does well in it',
    parts: [['Crushed brick', 50], ['Perlite', 50]],
  },
]

const CATEGORY_ORDER: Ingredient['category'][] = ['Inorganic', 'Organic', 'Bagged mix', 'Additive']

const inputStyle: React.CSSProperties = {
  width: '100%',
  border: '1.5px solid #e2dac2',
  borderRadius: '10px',
  padding: '10px 14px',
  fontSize: '16px',
  fontFamily: 'inherit',
  color: '#2b2620',
  background: '#fffefb',
  boxSizing: 'border-box',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: '#8a7f5f',
  marginBottom: '6px',
}

const smallBtn: React.CSSProperties = {
  background: '#f3f4f6',
  color: '#374151',
  border: '1px solid #d1d5db',
  borderRadius: '6px',
  padding: '6px 12px',
  fontSize: '13px',
  cursor: 'pointer',
}

const primaryBtn: React.CSSProperties = {
  background: '#3f5228',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  padding: '10px 18px',
  fontSize: '15px',
  cursor: 'pointer',
}

type NewIngredient = {
  name: string
  category: Ingredient['category']
  organic_percent: string
  ph: string
  notes: string
}

const EMPTY_NEW: NewIngredient = { name: '', category: 'Inorganic', organic_percent: '', ph: '', notes: '' }

export default function SoilMixBuilderPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const [mixName, setMixName] = useState('')
  const [designedFor, setDesignedFor] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [additiveIds, setAdditiveIds] = useState<string[]>([])
  const [adding, setAdding] = useState('')
  const [saving, setSaving] = useState(false)

  const [showLibrary, setShowLibrary] = useState(false)
  const [newIng, setNewIng] = useState<NewIngredient | null>(null)
  const [savingIng, setSavingIng] = useState(false)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/soil-ingredients')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load ingredients')
      setIngredients(json.ingredients)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  const active = useMemo(() => ingredients.filter((i) => !i.archived), [ingredients])
  const byId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients])
  const byName = useMemo(() => new Map(active.map((i) => [i.name, i])), [active])
  const mixable = active.filter((i) => i.category !== 'Additive')
  const additives = active.filter((i) => i.category === 'Additive')

  const total = rows.reduce((s, r) => s + (Number.isFinite(r.percent) ? r.percent : 0), 0)

  // Organic share: only counted where the ingredient's organic share is known.
  const organic = useMemo(() => {
    let known = 0
    let unknownPct = 0
    const unknownNames: string[] = []
    for (const r of rows) {
      const ing = byId.get(r.ingredientId)
      if (!ing) continue
      if (ing.organic_fraction === null) {
        unknownPct += r.percent
        unknownNames.push(ing.name)
      } else {
        known += r.percent * ing.organic_fraction
      }
    }
    return { known: Math.round(known), unknownPct, unknownNames }
  }, [rows, byId])

  function organicText(): string {
    if (rows.length === 0) return ''
    if (organic.unknownPct === 0) return `About ${organic.known}%`
    return `At least ${organic.known}% (${organic.unknownPct}% is ${organic.unknownNames.join(', ')}, organic share not known)`
  }

  function addRow(id: string) {
    if (!id || rows.some((r) => r.ingredientId === id)) return
    setRows([...rows, { ingredientId: id, percent: 0 }])
    setAdding('')
  }

  function setPercent(id: string, value: string) {
    const n = value === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(value))))
    setRows(rows.map((r) => (r.ingredientId === id ? { ...r, percent: Number.isFinite(n) ? n : 0 } : r)))
  }

  function loadPreset(p: Preset) {
    const next: Row[] = []
    const missing: string[] = []
    for (const [name, percent] of p.parts) {
      const ing = byName.get(name)
      if (ing) next.push({ ingredientId: ing.id, percent })
      else missing.push(name)
    }
    setRows(next)
    setSaved(null)
    setError(missing.length ? `Not in the library (archived or renamed): ${missing.join(', ')}` : null)
  }

  const recipeText = rows
    .filter((r) => r.percent > 0)
    .map((r) => `${r.percent}% ${byId.get(r.ingredientId)?.name ?? ''}`)
    .join(', ')

  const additiveText = additiveIds
    .map((id) => byId.get(id)?.name)
    .filter(Boolean)
    .join(', ')

  const canSave = mixName.trim() !== '' && total === 100 && !saving

  async function saveMix() {
    setSaving(true)
    setError(null)
    setSaved(null)
    try {
      const res = await fetch('/api/soil-mixes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: mixName.trim(),
          recipe: additiveText ? `${recipeText} (by volume). Additives: ${additiveText}` : `${recipeText} (by volume)`,
          organic_percent: organicText(),
          intended_for: designedFor.trim() || undefined,
          status: 'Untested',
          rationale: 'Built in the Soil Mix Builder from the AusBonsai potting mix threads.',
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save')
      setSaved(mixName.trim())
      setMixName('')
      setDesignedFor('')
      setRows([])
      setAdditiveIds([])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  async function saveIngredient() {
    if (!newIng) return
    setSavingIng(true)
    setError(null)
    try {
      const pct = newIng.organic_percent.trim()
      const res = await fetch('/api/soil-ingredients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newIng.name,
          category: newIng.category,
          organic_fraction: pct === '' ? null : Number(pct) / 100,
          ph: newIng.ph,
          notes: newIng.notes,
          source: 'Added by you',
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save ingredient')
      setNewIng(null)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSavingIng(false)
    }
  }

  async function setArchived(ing: Ingredient, archived: boolean) {
    setError(null)
    const res = await fetch('/api/soil-ingredients', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: ing.id, archived }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to update')
      return
    }
    if (archived) {
      setRows((r) => r.filter((x) => x.ingredientId !== ing.id))
      setAdditiveIds((a) => a.filter((x) => x !== ing.id))
    }
    load()
  }

  const totalColour = total === 100 ? '#3f5228' : total > 100 ? '#8a1c1c' : '#92400e'

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', padding: '24px 16px 60px', color: '#2b2620' }}>
      <div style={{ marginBottom: '8px', display: 'flex', gap: '16px' }}>
        <Link href="/" style={{ fontSize: '14px', color: '#3f5228' }}>← Dashboard</Link>
        <Link href="/soil-mixes" style={{ fontSize: '14px', color: '#3f5228' }}>Soil Mixes</Link>
      </div>
      <h1 style={{ fontSize: '28px', margin: '0 0 6px' }}>Soil Mix Builder</h1>
      <p style={{ margin: '0 0 18px', color: '#6b6248', fontSize: '15px' }}>
        Build your own mix from the ingredients named in the AusBonsai potting mix threads. The results shown are one
        grower&apos;s tests on seedlings and a few forum posts, not proof for any one species.
      </p>

      {error && (
        <div style={{ background: '#fdecec', color: '#8a1c1c', border: '1px solid #e8b4b4', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', fontSize: '14px' }}>
          {error}
        </div>
      )}
      {saved && (
        <div style={{ background: '#f3f7ea', color: '#3f5228', border: '1px solid #cdd9b4', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', fontSize: '14px' }}>
          Saved &quot;{saved}&quot; as an Untested mix. <Link href="/soil-mixes" style={{ color: '#3f5228', fontWeight: 600 }}>Open Soil Mixes</Link>
        </div>
      )}

      {loading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div style={{ border: '1.5px solid #b9a96a', borderRadius: '12px', padding: '18px', background: '#fffdf3', marginBottom: '20px' }}>
            <div style={{ marginBottom: '14px' }}>
              <label style={labelStyle}>Start from a blend someone reported (optional)</label>
              <select
                value=""
                onChange={(e) => {
                  const p = PRESETS.find((x) => x.label === e.target.value)
                  if (p) loadPreset(p)
                }}
                style={inputStyle}
              >
                <option value="">Choose a blend…</option>
                {PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>{p.label}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={labelStyle}>Mix name</label>
              <input
                type="text"
                value={mixName}
                onChange={(e) => setMixName(e.target.value)}
                style={inputStyle}
                placeholder="e.g. Eucalypt Working Mix"
              />
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={labelStyle}>Designed for (species or group)</label>
              <input
                type="text"
                value={designedFor}
                onChange={(e) => setDesignedFor(e.target.value)}
                style={inputStyle}
                placeholder="e.g. River Red Gum"
              />
            </div>

            <label style={labelStyle}>Ingredients (percent by volume)</label>
            {rows.length === 0 && <p style={{ color: '#6b6248', fontSize: '14px', margin: '0 0 10px' }}>Nothing added yet.</p>}
            {rows.map((r) => {
              const ing = byId.get(r.ingredientId)
              if (!ing) return null
              return (
                <div key={r.ingredientId} style={{ borderBottom: '1px solid #ece4cb', padding: '10px 0' }}>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <div style={{ flex: 1, fontWeight: 600, fontSize: '15px' }}>{ing.name}</div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={r.percent === 0 ? '' : r.percent}
                      onChange={(e) => setPercent(r.ingredientId, e.target.value)}
                      style={{ ...inputStyle, width: '84px', textAlign: 'right' }}
                      placeholder="0"
                      aria-label={`Percent ${ing.name}`}
                    />
                    <span style={{ fontSize: '15px' }}>%</span>
                    <button onClick={() => setRows(rows.filter((x) => x.ingredientId !== r.ingredientId))} style={smallBtn}>
                      Remove
                    </button>
                  </div>
                  {(ing.test_result || ing.ph) && (
                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#6b6248' }}>
                      {ing.test_result}
                      {ing.test_result && ing.ph ? ' · ' : ''}
                      {ing.ph ? `pH ${ing.ph}` : ''}
                    </p>
                  )}
                </div>
              )
            })}

            <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
              <select value={adding} onChange={(e) => addRow(e.target.value)} style={inputStyle}>
                <option value="">+ Add an ingredient…</option>
                {CATEGORY_ORDER.filter((c) => c !== 'Additive').map((c) => (
                  <optgroup key={c} label={c}>
                    {mixable
                      .filter((i) => i.category === c && !rows.some((r) => r.ingredientId === i.id))
                      .map((i) => (
                        <option key={i.id} value={i.id}>{i.name}</option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div style={{ marginTop: '14px', fontSize: '15px' }}>
              <strong style={{ color: totalColour }}>Total: {total}%</strong>
              {total !== 100 && rows.length > 0 && (
                <span style={{ color: totalColour, marginLeft: '8px', fontSize: '14px' }}>
                  {total > 100 ? `${total - 100}% over` : `${100 - total}% to go`}
                </span>
              )}
              {rows.length > 0 && (
                <p style={{ margin: '6px 0 0', fontSize: '14px', color: '#6b6248' }}>Organic: {organicText()}</p>
              )}
            </div>

            {additives.length > 0 && (
              <div style={{ marginTop: '16px' }}>
                <label style={labelStyle}>Fertiliser and additives (not counted in the percentages)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
                  {additives.map((a) => (
                    <label key={a.id} style={{ fontSize: '14px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        checked={additiveIds.includes(a.id)}
                        onChange={(e) =>
                          setAdditiveIds(e.target.checked ? [...additiveIds, a.id] : additiveIds.filter((x) => x !== a.id))
                        }
                      />
                      {a.name}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '18px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button onClick={saveMix} disabled={!canSave} style={{ ...primaryBtn, opacity: canSave ? 1 : 0.5 }}>
                {saving ? 'Saving…' : 'Save as Untested mix'}
              </button>
              {rows.length > 0 && (
                <button onClick={() => { setRows([]); setAdditiveIds([]) }} style={smallBtn}>Clear</button>
              )}
              {!canSave && rows.length > 0 && (
                <span style={{ fontSize: '13px', color: '#6b6248' }}>
                  {mixName.trim() === '' ? 'Give it a name. ' : ''}
                  {total !== 100 ? 'Percentages must total 100.' : ''}
                </span>
              )}
            </div>
          </div>

          <CommunityMixes />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Ingredient library ({active.length})</h2>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setShowLibrary(!showLibrary)} style={smallBtn}>
                {showLibrary ? 'Hide' : 'Show'}
              </button>
              <button onClick={() => { setNewIng(EMPTY_NEW); setShowLibrary(true) }} style={smallBtn}>+ Add ingredient</button>
            </div>
          </div>

          {newIng && (
            <div style={{ border: '1.5px solid #b9a96a', borderRadius: '12px', padding: '16px', background: '#fffdf3', marginBottom: '14px' }}>
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>Name</label>
                <input type="text" value={newIng.name} onChange={(e) => setNewIng({ ...newIng, name: e.target.value })} style={inputStyle} autoFocus />
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>Category</label>
                <select value={newIng.category} onChange={(e) => setNewIng({ ...newIng, category: e.target.value as Ingredient['category'] })} style={inputStyle}>
                  {CATEGORY_ORDER.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>Organic share (%) - leave blank if not known</label>
                <input type="number" min={0} max={100} value={newIng.organic_percent} onChange={(e) => setNewIng({ ...newIng, organic_percent: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>pH (if tested)</label>
                <input type="text" value={newIng.ph} onChange={(e) => setNewIng({ ...newIng, ph: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>Notes</label>
                <textarea value={newIng.notes} onChange={(e) => setNewIng({ ...newIng, notes: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={saveIngredient} disabled={savingIng || !newIng.name.trim()} style={{ ...primaryBtn, opacity: savingIng || !newIng.name.trim() ? 0.5 : 1 }}>
                  {savingIng ? 'Saving…' : 'Save ingredient'}
                </button>
                <button onClick={() => setNewIng(null)} style={smallBtn}>Cancel</button>
              </div>
            </div>
          )}

          {showLibrary &&
            CATEGORY_ORDER.map((c) => {
              const list = ingredients.filter((i) => i.category === c)
              if (list.length === 0) return null
              return (
                <div key={c} style={{ marginBottom: '18px' }}>
                  <h3 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7f5f', margin: '0 0 8px' }}>{c}</h3>
                  {list.map((i) => (
                    <div
                      key={i.id}
                      style={{ border: '1px solid #e2dac2', borderRadius: '10px', padding: '12px 14px', marginBottom: '8px', background: i.archived ? '#f6f4ec' : '#fffefb', opacity: i.archived ? 0.7 : 1 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '15px' }}>{i.name}</strong>
                        <button onClick={() => setArchived(i, !i.archived)} style={smallBtn}>
                          {i.archived ? 'Restore' : 'Archive'}
                        </button>
                      </div>
                      {i.test_result && <p style={{ margin: '6px 0 0', fontSize: '14px' }}><strong>Result:</strong> {i.test_result}</p>}
                      {i.ph && <p style={{ margin: '4px 0 0', fontSize: '14px' }}><strong>pH:</strong> {i.ph}</p>}
                      {i.notes && <p style={{ margin: '4px 0 0', fontSize: '14px' }}>{i.notes}</p>}
                      {i.source && <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#8a7f5f' }}>Source: {i.source}</p>}
                    </div>
                  ))}
                </div>
              )
            })}

          <p style={{ fontSize: '12px', color: '#8a7f5f', marginTop: '20px' }}>
            Preset blends and results are as reported on AusBonsai by the National Bonsai and Penjing Collection of
            Australia (ash seedlings, 2010 to 2012) and other posters. Not confirmed for any species in this database.
          </p>
        </>
      )}
    </div>
  )
}
