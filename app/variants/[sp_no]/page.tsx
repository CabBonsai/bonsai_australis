'use client'

// Stand-alone page for a cultivar / variant (a row in `variants`).
// Until now a cultivar could only be reached through its parent species page,
// where it sits as a card. This page shows the cultivar on its own: its notes,
// origin, linked collection trees and its own bonsai ratings (bonsai_suitability
// has a row per cultivar), with the parent species' ratings shown alongside.

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { readCollection } from '@/lib/collectionRead'

type Variant = {
  sp_no: number
  parent_sp_no: number | null
  variant_name: string
  common_name: string | null
  variant_type: string | null
  botanical_rank: string | null
  is_hybrid: boolean | null
  hybrid_parent_1: string | null
  hybrid_parent_2: string | null
  notes: string | null
  species_notes: string | null
  species_origin: string | null
  natural_habitat: string | null
  image_url: string | null
  is_deprecated: boolean | null
  canonical_sp_no: number | null
  deprecated_note: string | null
}

const card: React.CSSProperties = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 14, marginBottom: 12 }
const label: React.CSSProperties = { fontSize: 12, color: '#6b7280', marginBottom: 2 }

export default function VariantPage() {
  const params = useParams()
  const spNo = params?.sp_no as string
  const [v, setV] = useState<Variant | null>(null)
  const [parent, setParent] = useState<any>(null)
  const [suit, setSuit] = useState<any>(null)
  const [ownSuit, setOwnSuit] = useState<any>(null)
  const [trees, setTrees] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [speciesNotes, setSpeciesNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!spNo) return
    ;(async () => {
      const res = await fetch(`/api/variants?id=${spNo}`)
      if (!res.ok) { setError('Could not load this cultivar'); setLoading(false); return }
      const data: Variant = await res.json()
      setV(data)
      setNotes(data.notes || '')
      setSpeciesNotes(data.species_notes || '')
      const own = await supabase.from('bonsai_suitability').select('final_bonsai_score, bonsai_tier, difficulty, nodal_pattern').eq('sp_no', data.sp_no).maybeSingle()
      setOwnSuit(own.data)
      if (data.parent_sp_no) {
        const [p, s] = await Promise.all([
          supabase.from('species').select('sp_no, species, common_name').eq('sp_no', data.parent_sp_no).single(),
          supabase.from('bonsai_suitability').select('final_bonsai_score, bonsai_tier, difficulty, nodal_pattern').eq('sp_no', data.parent_sp_no).single(),
        ])
        setParent(p.data)
        setSuit(s.data)
      }
      // collection has no anon SELECT policy, so read it through the admin route
      const t = await readCollection({ select: 'collection_id, display_name, tree_name, image_url, status', variant_sp_no: String(data.sp_no) })
      setTrees(t.data || [])
      setLoading(false)
    })()
  }, [spNo])

  async function save() {
    if (!v) return
    setSaving(true); setSaved(false)
    const res = await fetch('/api/variants', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sp_no: v.sp_no, notes: notes || null, species_notes: speciesNotes || null, updated_at: new Date().toISOString() }),
    })
    setSaving(false)
    if (!res.ok) { const d = await res.json().catch(() => ({})); alert('Save failed: ' + (d.error || res.status)); return }
    setSaved(true)
  }

  if (loading) return <main className="max-w-2xl mx-auto p-4"><p>Loading...</p></main>
  if (error || !v) return <main className="max-w-2xl mx-auto p-4"><Link href="/species">&larr; Species</Link><p className="mt-4">{error || 'Not found'}</p></main>

  const fmt = (r: any) => r ? `Score ${r.final_bonsai_score ?? '—'} · ${r.bonsai_tier ?? 'no tier'} · difficulty ${r.difficulty ?? '—'}${r.nodal_pattern ? ` · ${String(r.nodal_pattern).replace('_', ' ')} nodes` : ''}` : null

  return (
    <main className="max-w-2xl mx-auto p-4">
      <Link href={parent ? `/species/${parent.sp_no}` : '/species'} style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none' }}>
        &larr; {parent ? parent.species : 'Species'}
      </Link>
      <h1 className="text-xl font-semibold mt-3">{v.variant_name}</h1>
      <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 12 }}>
        Cultivar / variant #{v.sp_no}{v.common_name ? ` · ${v.common_name}` : ''}{v.botanical_rank ? ` · ${v.botanical_rank}` : ''}
      </p>

      {v.is_deprecated && (
        <div style={{ ...card, background: '#fef3c7', borderColor: '#fcd34d' }}>
          <b>Retired record.</b> {v.deprecated_note}{' '}
          {v.canonical_sp_no && <Link href={`/variants/${v.canonical_sp_no}`} style={{ color: '#1d4ed8' }}>Open the current record (#{v.canonical_sp_no})</Link>}
        </div>
      )}

      {v.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={v.image_url} alt={v.variant_name} style={{ width: '100%', borderRadius: 10, marginBottom: 12 }} />
      )}

      <div style={card}>
        <p style={label}>Parent species</p>
        {parent ? (
          <Link href={`/species/${parent.sp_no}`} style={{ color: '#1d4ed8' }}>{parent.species}{parent.common_name ? ` (${parent.common_name})` : ''}</Link>
        ) : <span>None recorded</span>}
        {v.is_hybrid && (v.hybrid_parent_1 || v.hybrid_parent_2) && (
          <p style={{ fontSize: 13, marginTop: 6 }}>Hybrid of {[v.hybrid_parent_1, v.hybrid_parent_2].filter(Boolean).join(' × ')}</p>
        )}
        {ownSuit && (
          <div style={{ marginTop: 10, fontSize: 13, color: '#374151' }}>
            <p style={label}>This cultivar&rsquo;s ratings</p>
            {fmt(ownSuit)}
          </div>
        )}
        {suit && (
          <div style={{ marginTop: 10, fontSize: 13, color: '#374151' }}>
            <p style={label}>Parent species ratings</p>
            {fmt(suit)}
          </div>
        )}
      </div>

      {(v.species_origin || v.natural_habitat) && (
        <div style={card}>
          {v.species_origin && <><p style={label}>Origin</p><p style={{ marginBottom: 8 }}>{v.species_origin}</p></>}
          {v.natural_habitat && <><p style={label}>Habitat</p><p>{v.natural_habitat}</p></>}
        </div>
      )}

      <div style={card}>
        <p style={label}>Notes</p>
        <textarea value={notes} onChange={e => { setNotes(e.target.value); setSaved(false) }} rows={10} className="w-full border rounded px-3 py-2 text-sm" />
        <p style={{ ...label, marginTop: 10 }}>Cultivar summary</p>
        <textarea value={speciesNotes} onChange={e => { setSpeciesNotes(e.target.value); setSaved(false) }} rows={8} className="w-full border rounded px-3 py-2 text-sm" />
        <button onClick={save} disabled={saving} className="bg-blue-600 text-white px-4 py-2 rounded text-sm mt-3 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save notes'}
        </button>
        {saved && <span style={{ fontSize: 13, color: '#15803d', marginLeft: 10 }}>Saved</span>}
      </div>

      <div style={card}>
        <p style={label}>Your trees of this cultivar</p>
        {trees.length === 0 && <p style={{ fontSize: 13, color: '#6b7280' }}>None in the collection.</p>}
        {trees.map(t => (
          <Link key={t.collection_id} href={`/collection/${t.collection_id}`} style={{ display: 'block', padding: '8px 0', borderBottom: '1px solid #f3f4f6', color: '#1d4ed8' }}>
            {t.display_name || t.tree_name}{t.status ? ` · ${t.status}` : ''}
          </Link>
        ))}
      </div>
    </main>
  )
}
