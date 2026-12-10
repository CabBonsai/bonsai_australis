'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

// Core Target: the 300-500 species that make the database launch-ready.
// Membership is species.core_target (boolean). Seeded 2026-12-10 from booklet,
// collection and wishlist species; add or remove more here.
// "Done" = bonsai_suitability row is Verified and not flagged needs_verification.

const TARGET_MIN = 300
const TARGET_MAX = 500

type Row = { sp_no: number; species: string; common_name: string | null; status: string; done: boolean }
type Hit = { sp_no: number; species: string; common_name: string | null; core_target: boolean }

export default function CoreTargetPage() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all')

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data: sp, error: e1 } = await supabase
      .from('species')
      .select('sp_no, species, common_name')
      .eq('core_target', true)
      .order('species')
      .limit(1000)
    if (e1) { setError(e1.message); setLoading(false); return }
    const nos = (sp || []).map((s: any) => s.sp_no)
    const status: Record<number, { s: string; nv: boolean }> = {}
    for (let i = 0; i < nos.length; i += 200) {
      const { data: bs } = await supabase
        .from('bonsai_suitability')
        .select('sp_no, research_status, needs_verification')
        .in('sp_no', nos.slice(i, i + 200))
      ;(bs || []).forEach((b: any) => { status[b.sp_no] = { s: b.research_status || 'Not started', nv: !!b.needs_verification } })
    }
    setRows((sp || []).map((s: any) => {
      const st = status[s.sp_no]
      const done = !!st && st.s === 'Verified' && !st.nv
      return { sp_no: s.sp_no, species: s.species, common_name: s.common_name, status: st?.s || 'Not started', done }
    }))
    setError(null)
    setLoading(false)
  }

  async function search(text: string) {
    setQ(text)
    if (text.trim().length < 3) { setHits([]); return }
    const { data } = await supabase
      .from('species')
      .select('sp_no, species, common_name, core_target')
      .or(`species.ilike.%${text.trim()}%,common_name.ilike.%${text.trim()}%`)
      .order('species')
      .limit(8)
    setHits((data as Hit[]) || [])
  }

  async function setCore(sp_no: number, value: boolean) {
    const { error: e } = await supabase.from('species').update({ core_target: value }).eq('sp_no', sp_no)
    if (e) { setError(e.message); return }
    setHits(h => h.map(x => (x.sp_no === sp_no ? { ...x, core_target: value } : x)))
    load()
  }

  const total = rows.length
  const done = rows.filter(r => r.done).length
  const pct = Math.min(100, Math.round((total / TARGET_MIN) * 100))
  const donePct = total ? Math.round((done / total) * 100) : 0
  const shown = rows.filter(r => filter === 'all' || (filter === 'done' ? r.done : !r.done))

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '4px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>Core Target</h1>
        <Link href="/" style={{ fontSize: '13px', background: '#f3f4f6', color: '#374151', padding: '6px 12px', borderRadius: '6px', textDecoration: 'none' }}>Dashboard</Link>
      </div>
      <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 12px' }}>
        The {TARGET_MIN}&ndash;{TARGET_MAX} species that make the database ready to publish or sell. Done means the suitability record is Verified.
      </p>

      {error && <p style={{ color: '#dc2626' }}>Error: {error}</p>}
      {loading && <p style={{ color: '#9ca3af' }}>Loading...</p>}

      {!loading && (
        <>
          <div style={{ background: '#f6f1e0', border: '1px solid #e0d3a8', borderRadius: '12px', padding: '14px', marginBottom: '16px' }}>
            <p style={{ margin: '0 0 6px', fontSize: '14px', fontWeight: 600, color: '#2e2510' }}>
              List: {total} of {TARGET_MIN} minimum ({pct}%)
            </p>
            <div style={{ height: '8px', background: '#e0d3a8', borderRadius: '999px', overflow: 'hidden', marginBottom: '12px' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: '#55702a' }} />
            </div>
            <p style={{ margin: '0 0 6px', fontSize: '14px', fontWeight: 600, color: '#2e2510' }}>
              Verified: {done} of {total} ({donePct}%)
            </p>
            <div style={{ height: '8px', background: '#e0d3a8', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${donePct}%`, height: '100%', background: '#3f5228' }} />
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <input
              value={q}
              onChange={e => search(e.target.value)}
              placeholder="Add a species: type 3+ letters"
              style={{ width: '100%', padding: '10px 12px', fontSize: '14px', border: '1px solid #e0d3a8', borderRadius: '8px', boxSizing: 'border-box' }}
            />
            {hits.map(h => (
              <div key={h.sp_no} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f0e8c8' }}>
                <span style={{ fontSize: '14px' }}><span style={{ fontSize: '12px', color: '#7a6a3a', marginRight: '6px' }}>#{h.sp_no}</span>{h.species}{h.common_name && h.common_name !== 'Unknown' ? <span style={{ color: '#9ca3af', fontSize: '12px' }}> {h.common_name}</span> : null}</span>
                <button
                  onClick={() => setCore(h.sp_no, !h.core_target)}
                  style={{ fontSize: '12px', padding: '4px 10px', borderRadius: '6px', border: '1px solid #e0d3a8', background: h.core_target ? '#fff' : '#3f5228', color: h.core_target ? '#7a6a3a' : '#fff', cursor: 'pointer' }}
                >
                  {h.core_target ? 'Remove' : 'Add'}
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
            {(['all', 'todo', 'done'] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{ fontSize: '12px', padding: '4px 12px', borderRadius: '999px', border: '1px solid #e0d3a8', background: filter === f ? '#3f5228' : '#fff', color: filter === f ? '#fff' : '#3f5228', cursor: 'pointer' }}>
                {f === 'all' ? `All ${total}` : f === 'todo' ? `To do ${total - done}` : `Done ${done}`}
              </button>
            ))}
          </div>

          {shown.map(r => (
            <Link
              key={r.sp_no}
              href={`/species/${r.sp_no}`}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textDecoration: 'none', color: 'inherit', background: r.done ? '#f0f7e6' : '#fffdf6', border: '1px solid #e0d3a8', borderRadius: '8px', padding: '10px 14px', marginBottom: '6px' }}
            >
              <span style={{ minWidth: 0 }}>
                <span style={{ fontSize: '12px', color: '#7a6a3a', marginRight: '8px', fontVariantNumeric: 'tabular-nums' }}>#{r.sp_no}</span>
                <span style={{ fontWeight: 600, fontSize: '14px' }}>{r.species}</span>
                {r.common_name && r.common_name !== 'Unknown' && <span style={{ fontSize: '12px', color: '#9ca3af', marginLeft: '6px' }}>{r.common_name}</span>}
              </span>
              <span style={{ fontSize: '12px', fontWeight: 700, color: r.done ? '#3f5228' : '#7a6a3a', flexShrink: 0, marginLeft: '12px' }}>
                {r.done ? 'Verified' : r.status}
              </span>
            </Link>
          ))}
        </>
      )}
    </div>
  )
}
