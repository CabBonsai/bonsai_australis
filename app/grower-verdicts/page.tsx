'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

// Master list of Grower Verdicts across all species. Add and edit on each species page.

type Row = {
  id: number
  sp_no: number
  species: string | null
  common_name: string | null
  verdict: string
  reason: string
  noted_on: string
  tree_ref: string | null
  variant_name: string | null
}

const TAGS = ['Suitable', 'Not suitable', 'Bonus', 'Issue']
const COLOURS: Record<string, { bg: string; fg: string }> = {
  'Suitable': { bg: '#e3f0d8', fg: '#2f5a1a' },
  'Not suitable': { bg: '#f6dcd8', fg: '#8a2a1f' },
  'Bonus': { bg: '#dfeaf5', fg: '#1f4a78' },
  'Issue': { bg: '#faecc8', fg: '#7a5a0a' },
}

export default function GrowerVerdictsPage() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<string>('all')
  const [q, setQ] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch('/api/grower-verdicts')
      .then(async res => ({ ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) }))
      .then(r => {
        if (cancelled) return
        if (!r.ok) setError(r.json.error || `Request failed (${r.status})`)
        else setRows(r.json.data || [])
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const count = (t: string) => rows.filter(r => r.verdict === t).length
  const needle = q.trim().toLowerCase()
  const shown = rows.filter(r =>
    (filter === 'all' || r.verdict === filter) &&
    (!needle || `${r.species ?? ''} ${r.variant_name ?? ''} ${r.common_name ?? ''} ${r.reason} ${r.tree_ref ?? ''}`.toLowerCase().includes(needle))
  )

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '4px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>Grower Verdicts</h1>
        <Link href="/" style={{ fontSize: '13px', background: '#f3f4f6', color: '#374151', padding: '6px 12px', borderRadius: '6px', textDecoration: 'none' }}>Dashboard</Link>
      </div>
      <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 12px' }}>
        Your own observations on species. Add them from a species page (Grower Verdicts section). Not sourced research.
      </p>

      {error && <p style={{ color: '#dc2626' }}>Error: {error}</p>}
      {loading && <p style={{ color: '#9ca3af' }}>Loading...</p>}

      {!loading && !error && (
        <>
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search species, reason or tree"
            style={{ width: '100%', padding: '10px 12px', fontSize: '14px', border: '1px solid #e0d3a8', borderRadius: '8px', boxSizing: 'border-box', marginBottom: '10px' }}
          />
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {['all', ...TAGS].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{ fontSize: '12px', padding: '4px 12px', borderRadius: '999px', border: '1px solid #e0d3a8', background: filter === f ? '#3f5228' : '#fff', color: filter === f ? '#fff' : '#3f5228', cursor: 'pointer' }}>
                {f === 'all' ? `All ${rows.length}` : `${f} ${count(f)}`}
              </button>
            ))}
          </div>

          {shown.length === 0 && <p style={{ color: '#9ca3af', fontSize: '14px' }}>{rows.length === 0 ? 'No verdicts yet.' : 'Nothing matches.'}</p>}

          {shown.map(r => (
            <Link
              key={r.id}
              href={`/species/${r.sp_no}`}
              style={{ display: 'block', border: '1px solid #ded4bd', borderRadius: '10px', padding: '10px 12px', background: '#fff', marginBottom: '8px', textDecoration: 'none', color: 'inherit' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '15px', fontWeight: 600 }}>
                  <span style={{ fontSize: '12px', color: '#7a6a3a', marginRight: '6px' }}>#{r.sp_no}</span>{r.species ?? 'Unknown species'}{r.variant_name ? <span style={{ fontWeight: 400, color: '#6b6b5a' }}> · {r.variant_name}</span> : null}
                </span>
                <span style={{ background: COLOURS[r.verdict]?.bg, color: COLOURS[r.verdict]?.fg, borderRadius: '999px', padding: '3px 10px', fontSize: '13px', fontWeight: 600 }}>{r.verdict}</span>
              </div>
              <div style={{ marginTop: '6px', fontSize: '14px', whiteSpace: 'pre-wrap' }}>{r.reason}</div>
              <div style={{ marginTop: '4px', fontSize: '12px', color: '#8a8a7a' }}>{r.noted_on}{r.tree_ref ? ` · ${r.tree_ref}` : ''}</div>
            </Link>
          ))}
        </>
      )}
    </div>
  )
}
