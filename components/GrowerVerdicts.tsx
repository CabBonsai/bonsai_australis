'use client'

import { useCallback, useEffect, useState } from 'react'

// Grower Verdicts: your own observations on a species, tagged Suitable / Not suitable /
// Bonus / Issue with a reason. These are personal observations, not sourced research.

type Verdict = {
  id: number
  sp_no: number
  verdict: 'Suitable' | 'Not suitable' | 'Bonus' | 'Issue'
  reason: string
  noted_on: string
  tree_ref: string | null
  variant_sp_no: number | null
  variant_name: string | null
}

type VariantOpt = { sp_no: number; variant_name: string }

const TAGS: Verdict['verdict'][] = ['Suitable', 'Not suitable', 'Bonus', 'Issue']
const COLOURS: Record<string, { bg: string; fg: string }> = {
  'Suitable': { bg: '#e3f0d8', fg: '#2f5a1a' },
  'Not suitable': { bg: '#f6dcd8', fg: '#8a2a1f' },
  'Bonus': { bg: '#dfeaf5', fg: '#1f4a78' },
  'Issue': { bg: '#faecc8', fg: '#7a5a0a' },
}

export default function GrowerVerdicts({ spNo }: { spNo: string | number }) {
  const [items, setItems] = useState<Verdict[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<Verdict['verdict']>('Suitable')
  const [reason, setReason] = useState('')
  const [treeRef, setTreeRef] = useState('')
  const [variants, setVariants] = useState<VariantOpt[]>([])
  const [variantNo, setVariantNo] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/variants?parent_sp_no=${spNo}`)
      .then(r => r.json().catch(() => []))
      .then(d => { if (!cancelled && Array.isArray(d)) setVariants(d.filter((v: VariantOpt & { is_deprecated?: boolean }) => !v.is_deprecated)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [spNo])

  const load = useCallback(async () => {
    const res = await fetch(`/api/grower-verdicts?sp_no=${spNo}`)
    const json = await res.json().catch(() => ({}))
    if (!res.ok) setError(json.error || `Request failed (${res.status})`)
    else { setItems(json.data || []); setError(null) }
    setLoading(false)
  }, [spNo])

  useEffect(() => {
    let cancelled = false
    fetch(`/api/grower-verdicts?sp_no=${spNo}`)
      .then(async res => ({ ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) }))
      .then(r => {
        if (cancelled) return
        if (!r.ok) setError(r.json.error || `Request failed (${r.status})`)
        else setItems(r.json.data || [])
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [spNo])

  async function add() {
    if (!reason.trim()) { setError('Please add a reason.'); return }
    setSaving(true)
    const res = await fetch('/api/grower-verdicts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sp_no: Number(spNo), verdict, reason, tree_ref: treeRef, variant_sp_no: variantNo || null }),
    })
    const json = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) { setError(json.error || `Request failed (${res.status})`); return }
    setReason(''); setTreeRef(''); setVariantNo(''); setError(null)
    load()
  }

  async function remove(id: number) {
    if (!confirm('Delete this verdict?')) return
    const res = await fetch(`/api/grower-verdicts?id=${id}`, { method: 'DELETE' })
    if (!res.ok) { const j = await res.json().catch(() => ({})); setError(j.error || 'Delete failed'); return }
    load()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <p style={{ margin: 0, fontSize: '13px', color: '#6b6b5a' }}>
        Your own observations on this species. They are not sourced research and are kept separate from the care data.
      </p>

      <div style={{ border: '1px solid #ded4bd', borderRadius: '10px', padding: '12px', background: '#fbf8ef', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {TAGS.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setVerdict(t)}
              style={{
                padding: '8px 12px', borderRadius: '999px', fontSize: '14px', cursor: 'pointer',
                border: verdict === t ? `2px solid ${COLOURS[t].fg}` : '1px solid #ccc',
                background: verdict === t ? COLOURS[t].bg : '#fff', color: COLOURS[t].fg, fontWeight: 600,
              }}
            >{t}</button>
          ))}
        </div>
        <select
          value={variantNo}
          onChange={e => setVariantNo(e.target.value)}
          style={{ width: '100%', border: '1px solid #ccc', borderRadius: '8px', padding: '8px', fontSize: '15px', background: '#fff' }}
        >
          <option value="">Applies to: whole species</option>
          {variants.map(v => <option key={v.sp_no} value={v.sp_no}>Variation / cultivar: {v.variant_name}</option>)}
        </select>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="Reason (what you saw, what happened, what to watch for)"
          rows={3}
          style={{ width: '100%', border: '1px solid #ccc', borderRadius: '8px', padding: '8px', fontSize: '15px' }}
        />
        <input
          type="text"
          value={treeRef}
          onChange={e => setTreeRef(e.target.value)}
          placeholder="Which tree or tubestock (optional, e.g. tree 107)"
          style={{ width: '100%', border: '1px solid #ccc', borderRadius: '8px', padding: '8px', fontSize: '15px' }}
        />
        <button
          type="button"
          onClick={add}
          disabled={saving}
          style={{ alignSelf: 'flex-start', padding: '10px 16px', borderRadius: '8px', background: '#3f5228', color: '#fff', border: 'none', fontSize: '15px', cursor: 'pointer' }}
        >{saving ? 'Saving...' : 'Add verdict'}</button>
      </div>

      {error && <div style={{ color: '#8a2a1f', fontSize: '14px' }}>{error}</div>}
      {loading && <div style={{ color: '#6b6b5a', fontSize: '14px' }}>Loading...</div>}
      {!loading && items.length === 0 && <div style={{ color: '#6b6b5a', fontSize: '14px' }}>No verdicts yet for this species.</div>}

      {items.map(v => (
        <div key={v.id} style={{ border: '1px solid #ded4bd', borderRadius: '10px', padding: '10px 12px', background: '#fff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ background: COLOURS[v.verdict]?.bg, color: COLOURS[v.verdict]?.fg, borderRadius: '999px', padding: '3px 10px', fontSize: '13px', fontWeight: 600 }}>{v.verdict}</span>
            <span style={{ fontSize: '12px', color: '#8a8a7a' }}>{v.variant_name ? `${v.variant_name} · ` : ''}{v.noted_on}{v.tree_ref ? ` · ${v.tree_ref}` : ''}</span>
          </div>
          <div style={{ marginTop: '6px', fontSize: '15px', whiteSpace: 'pre-wrap' }}>{v.reason}</div>
          <button type="button" onClick={() => remove(v.id)} style={{ marginTop: '6px', background: 'none', border: 'none', color: '#8a2a1f', fontSize: '12px', cursor: 'pointer', padding: 0 }}>Delete</button>
        </div>
      ))}
    </div>
  )
}
