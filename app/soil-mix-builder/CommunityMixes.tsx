'use client'

// Mixes that visitors saved from the public Soil Mix Builder.

import { useEffect, useState } from 'react'

type Part = { name: string; percent: number }

type CommunityMix = {
  id: string
  name: string
  designed_for: string
  ingredients: Part[]
  additives: string[]
  organic_text: string | null
  reviewed: boolean
  created_at: string
}

const btn: React.CSSProperties = {
  background: '#f3f4f6',
  color: '#374151',
  border: '1px solid #d1d5db',
  borderRadius: '6px',
  padding: '6px 12px',
  fontSize: '13px',
  cursor: 'pointer',
}

export default function CommunityMixes() {
  const [mixes, setMixes] = useState<CommunityMix[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function load() {
    try {
      const res = await fetch('/api/community-soil-mixes')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load')
      setMixes(json.mixes)
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    fetch('/api/community-soil-mixes')
      .then(async (res) => {
        const json = await res.json()
        if (cancelled) return
        if (!res.ok) setMsg({ ok: false, text: json.error || 'Failed to load' })
        else setMixes(json.mixes)
      })
      .catch((e) => {
        if (!cancelled) setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function call(method: string, body?: object, query = ''): Promise<boolean> {
    setMsg(null)
    const res = await fetch(`/api/community-soil-mixes${query}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const json = await res.json()
    if (!res.ok) {
      setMsg({ ok: false, text: json.error || 'Failed' })
      return false
    }
    await load()
    return true
  }

  async function adopt(m: CommunityMix) {
    if (await call('POST', { id: m.id })) setMsg({ ok: true, text: `Added "${m.name}" to Soil Mixes as Untested.` })
  }

  async function remove(m: CommunityMix) {
    if (!confirm(`Delete "${m.name}" permanently?`)) return
    await call('DELETE', undefined, `?id=${m.id}`)
  }

  const unreviewed = mixes.filter((m) => !m.reviewed).length

  return (
    <div style={{ marginBottom: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
        <h2 style={{ fontSize: '20px', margin: 0 }}>
          Mixes saved by visitors ({loading ? '…' : mixes.length}
          {unreviewed > 0 ? `, ${unreviewed} new` : ''})
        </h2>
        <button style={btn} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</button>
      </div>

      {msg && (
        <div
          style={{
            background: msg.ok ? '#f3f7ea' : '#fdecec',
            color: msg.ok ? '#3f5228' : '#8a1c1c',
            border: `1px solid ${msg.ok ? '#cdd9b4' : '#e8b4b4'}`,
            borderRadius: '8px',
            padding: '10px 14px',
            marginBottom: '10px',
            fontSize: '14px',
          }}
        >
          {msg.text}
        </div>
      )}

      {open && !loading && mixes.length === 0 && <p style={{ color: '#6b6248', fontSize: '14px' }}>No visitor mixes yet.</p>}

      {open &&
        mixes.map((m) => (
          <div
            key={m.id}
            style={{ border: `1px solid ${m.reviewed ? '#e2dac2' : '#b9a96a'}`, borderRadius: '10px', padding: '12px 14px', marginBottom: '8px', background: m.reviewed ? '#f6f4ec' : '#fffdf3' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '15px' }}>{m.name}</strong>
              <span style={{ fontSize: '12px', color: '#8a7f5f' }}>
                {new Date(m.created_at).toLocaleDateString('en-AU')}
                {m.reviewed ? ' · reviewed' : ' · new'}
              </span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: '14px' }}><strong>Designed for:</strong> {m.designed_for}</p>
            <p style={{ margin: '4px 0 0', fontSize: '14px' }}>
              {m.ingredients.map((p) => `${p.percent}% ${p.name}`).join(', ')}
            </p>
            {m.additives.length > 0 && <p style={{ margin: '4px 0 0', fontSize: '14px' }}><strong>Additives:</strong> {m.additives.join(', ')}</p>}
            {m.organic_text && <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#6b6248' }}>Organic: {m.organic_text}</p>}
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
              <button style={btn} onClick={() => adopt(m)}>Add to my Soil Mixes</button>
              <button style={btn} onClick={() => call('PATCH', { id: m.id, reviewed: !m.reviewed })}>
                {m.reviewed ? 'Mark as new' : 'Mark reviewed'}
              </button>
              <button style={{ ...btn, color: '#8a1c1c' }} onClick={() => remove(m)}>Delete</button>
            </div>
          </div>
        ))}
    </div>
  )
}
