'use client'

// Tubestock Collection: one record per plant, laid out like My Collection.
// One photo is kept here; all other photos live in the plant's Drive folder.

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { uploadPhoto } from '@/lib/uploadPhoto'

type Plant = {
  id: number
  tag: string
  species: string
  common_name: string | null
  location: string | null
  pot_type: string | null
  height_mm: number | null
  notes: string | null
  photo_url: string | null
  drive_folder_url: string | null
  status: string
  planted_date: string | null
  source: string | null
}
type Location = { id: number; name: string; notes: string | null }
type Entry = { id: number; plant_id: number | null; entry_date: string | null; height_mm: number | null; caliper_mm: number | null; note: string | null; photo_url: string | null }
type Data = { plants: Plant[]; locations: Location[]; history: Entry[] }

const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #e0d3a8', borderRadius: '10px', padding: '10px 12px', fontSize: '16px', background: '#fff', color: '#2e2510' }
const button: React.CSSProperties = { background: '#3f5228', color: '#fdfaf3', border: 'none', borderRadius: '10px', padding: '10px 16px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' }
const card: React.CSSProperties = { background: '#fffdf6', border: '1px solid #e0d3a8', borderRadius: '12px', padding: '12px 14px', marginBottom: '10px' }
const muted: React.CSSProperties = { fontSize: '13px', color: '#7a6a3a', margin: '2px 0 0' }
const label: React.CSSProperties = { display: 'block', fontSize: '12px', fontWeight: 700, color: '#55702a', margin: '12px 0 4px', textTransform: 'uppercase' }

const today = () => new Date().toLocaleDateString('en-CA')
const showDate = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date')

async function send(method: string, body: unknown) {
  const res = await fetch('/api/tubestock-plants', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'Save failed')
  return json
}

export default function Page() {
  return (
    <Suspense fallback={<main style={{ padding: 16 }}>Loading...</main>}>
      <TubestockCollection />
    </Suspense>
  )
}

function TubestockCollection() {
  const id = useSearchParams().get('id')
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/tubestock-plants${id ? `?id=${id}` : ''}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Could not load')
      setData(json)
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [id])

  useEffect(() => {
    setData(null)
    load()
  }, [load])

  return (
    <main style={{ maxWidth: '700px', margin: '0 auto', padding: '16px' }}>
      <p style={{ margin: '0 0 8px', fontSize: '14px' }}>
        <Link href={id ? '/tubestock-collection' : '/'} style={{ color: '#55702a' }}>
          &larr; {id ? 'All tubestock' : 'Dashboard'}
        </Link>
      </p>
      {error && <p style={{ color: '#dc2626' }}>{error}</p>}
      {!data && !error && <p style={muted}>Loading...</p>}
      {data && !id && <List data={data} open={plantId => router.push(`/tubestock-collection?id=${plantId}`)} />}
      {data && id && data.plants[0] && <Detail key={data.plants[0].id} data={data} reload={load} />}
      {data && id && !data.plants[0] && <p style={muted}>Plant not found.</p>}
    </main>
  )
}

function List({ data, open }: { data: Data; open: (id: number) => void }) {
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('all')
  const [showAll, setShowAll] = useState(false)
  const [adding, setAdding] = useState(false)
  const [fresh, setFresh] = useState({ sp_no: '', location: '', source: '' })
  const [error, setError] = useState<string | null>(null)

  const term = search.trim().toLowerCase()
  const shown = data.plants.filter(
    p =>
      (showAll || p.status === 'growing_on') &&
      (location === 'all' || (p.location ?? '') === location) &&
      (!term || `${p.tag} ${p.species} ${p.common_name ?? ''}`.toLowerCase().includes(term)),
  )
  const chosen = data.locations.find(l => l.name === location)

  async function add() {
    try {
      const plant = await send('POST', { type: 'plant', ...fresh })
      open(plant.id)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '24px', margin: '0 0 12px', color: '#2e2510' }}>Tubestock Collection</h1>
      <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find by TS number or species" style={{ ...input, marginBottom: 8 }} />
      <select value={location} onChange={e => setLocation(e.target.value)} style={{ ...input, marginBottom: 8 }} aria-label="Location">
        <option value="all">All locations</option>
        {data.locations.map(l => (
          <option key={l.id} value={l.name}>{l.name}</option>
        ))}
        <option value="">No location set</option>
      </select>
      {chosen?.notes && (
        <details style={card}>
          <summary style={{ fontSize: '14px', cursor: 'pointer' }}>About this location</summary>
          <p style={{ ...muted, whiteSpace: 'pre-wrap' }}>{chosen.notes}</p>
        </details>
      )}
      <label style={{ ...muted, display: 'block', marginBottom: 8 }}>
        <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Include promoted, culled and dead
      </label>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <p style={muted}>{shown.length} plants</p>
        <button type="button" style={button} onClick={() => setAdding(a => !a)}>+ Add plant</button>
      </div>
      {adding && (
        <div style={card}>
          <label style={label}>Species number (sp_no)</label>
          <input inputMode="numeric" value={fresh.sp_no} onChange={e => setFresh({ ...fresh, sp_no: e.target.value })} style={input} />
          <label style={label}>Location</label>
          <input list="ts-locations" value={fresh.location} onChange={e => setFresh({ ...fresh, location: e.target.value })} style={input} />
          <label style={label}>Source</label>
          <input value={fresh.source} onChange={e => setFresh({ ...fresh, source: e.target.value })} style={input} />
          {error && <p style={{ color: '#dc2626', fontSize: 13 }}>{error}</p>}
          <button type="button" style={{ ...button, marginTop: 10 }} onClick={add}>Save new plant</button>
        </div>
      )}
      <datalist id="ts-locations">
        {data.locations.map(l => (
          <option key={l.id} value={l.name} />
        ))}
      </datalist>
      {shown.map(p => (
        <button key={p.id} type="button" onClick={() => open(p.id)} style={{ ...card, display: 'flex', gap: 12, width: '100%', textAlign: 'left', cursor: 'pointer' }}>
          {p.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.photo_url} alt="" loading="lazy" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
          ) : (
            <span style={{ width: 64, height: 64, borderRadius: 8, background: '#f6f1e0', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#7a6a3a' }}>No photo</span>
          )}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 700, fontSize: 14, color: '#2e2510' }}>{p.tag}</span>
            <span style={{ display: 'block', fontSize: 14, fontStyle: 'italic', color: '#2e2510' }}>{p.species}</span>
            <span style={{ display: 'block', ...muted }}>
              {[p.location, p.height_mm ? `${p.height_mm} mm` : null, p.status !== 'growing_on' ? p.status : null].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
      ))}
    </>
  )
}

function Detail({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const plant = data.plants[0]
  const [form, setForm] = useState({
    location: plant.location ?? '',
    pot_type: plant.pot_type ?? '',
    notes: plant.notes ?? '',
    drive_folder_url: plant.drive_folder_url ?? '',
    status: plant.status,
  })
  const [entry, setEntry] = useState({ entry_date: today(), height_mm: '', note: '' })
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function run(what: string, fn: () => Promise<void>) {
    setBusy(what)
    setMessage(null)
    try {
      await fn()
      await reload()
      setMessage(`${what} saved`)
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const changePhoto = (file: File) =>
    run('Photo', async () => {
      const url = await uploadPhoto(file, 'tree-photos', 'tubestock/', 1200)
      await send('PATCH', { id: plant.id, photo_url: url })
    })

  return (
    <>
      <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '22px', margin: 0, color: '#2e2510' }}>{plant.tag}</h1>
      <p style={{ margin: '2px 0 12px', fontStyle: 'italic' }}>
        {plant.species}
        {plant.common_name ? <span style={muted}> ({plant.common_name})</span> : null}
      </p>

      {plant.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={plant.photo_url} alt={plant.tag} style={{ width: '100%', borderRadius: 12, marginBottom: 8 }} />
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <label style={button}>
          {busy === 'Photo' ? 'Uploading...' : plant.photo_url ? 'Change photo' : 'Add photo'}
          <input type="file" accept="image/*" hidden disabled={!!busy} onChange={e => { const f = e.target.files?.[0]; if (f) changePhoto(f) }} />
        </label>
        {plant.drive_folder_url && (
          <a href={plant.drive_folder_url} target="_blank" rel="noopener noreferrer" style={button}>Photos in Drive</a>
        )}
      </div>
      {message && <p style={{ fontSize: 13, color: '#55702a' }}>{message}</p>}

      <div style={{ ...card, marginTop: 14 }}>
        <strong style={{ fontSize: 14 }}>Add growth record{plant.height_mm ? ` (now ${plant.height_mm} mm)` : ''}</strong>
        <label style={label}>Date</label>
        <input type="date" value={entry.entry_date} onChange={e => setEntry({ ...entry, entry_date: e.target.value })} style={input} />
        <label style={label}>Height (mm)</label>
        <input inputMode="numeric" value={entry.height_mm} onChange={e => setEntry({ ...entry, height_mm: e.target.value })} style={input} />
        <label style={label}>Visual assessment</label>
        <textarea rows={3} value={entry.note} onChange={e => setEntry({ ...entry, note: e.target.value })} style={input} />
        <button
          type="button"
          style={{ ...button, marginTop: 10 }}
          disabled={!!busy || (!entry.height_mm && !entry.note.trim())}
          onClick={() => run('Record', async () => {
            await send('POST', { type: 'history', plant_id: plant.id, ...entry })
            setEntry({ entry_date: today(), height_mm: '', note: '' })
          })}
        >
          Save record
        </button>
      </div>

      <div style={card}>
        <strong style={{ fontSize: 14 }}>Details</strong>
        <label style={label}>Location</label>
        <input list="ts-locations" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} style={input} />
        <datalist id="ts-locations">
          {data.locations.map(l => (
            <option key={l.id} value={l.name} />
          ))}
        </datalist>
        <label style={label}>Pot type</label>
        <input value={form.pot_type} onChange={e => setForm({ ...form, pot_type: e.target.value })} style={input} />
        <label style={label}>Status</label>
        <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} style={input}>
          <option value="growing_on">Growing on</option>
          <option value="promoted">Promoted to My Collection</option>
          <option value="culled">Culled</option>
          <option value="dead">Dead</option>
        </select>
        <label style={label}>Notes</label>
        <textarea rows={4} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} style={input} />
        <label style={label}>Drive folder link</label>
        <input value={form.drive_folder_url} onChange={e => setForm({ ...form, drive_folder_url: e.target.value })} style={input} />
        <button type="button" style={{ ...button, marginTop: 10 }} disabled={!!busy} onClick={() => run('Details', async () => { await send('PATCH', { id: plant.id, ...form }) })}>
          Save details
        </button>
      </div>

      <h2 style={{ fontSize: 16, margin: '18px 0 8px' }}>History</h2>
      {data.history.length === 0 && <p style={muted}>No records yet.</p>}
      {data.history.map(h => (
        <div key={h.id} style={card}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>
            {showDate(h.entry_date)}
            {h.height_mm ? ` · ${h.height_mm} mm high` : ''}
            {h.caliper_mm ? ` · ${h.caliper_mm} mm caliper` : ''}
            {h.plant_id == null ? ' · whole location' : ''}
          </p>
          {h.note && <p style={{ ...muted, whiteSpace: 'pre-wrap' }}>{h.note}</p>}
          {h.photo_url && (
            <a href={h.photo_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13 }}>View photo</a>
          )}
        </div>
      ))}
    </>
  )
}
