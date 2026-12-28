// Server-side route for the per-plant Tubestock Collection
// (tubestock_plants, tubestock_locations, tubestock_plant_history).
// RLS is on with no anon policies, so this uses the service role key; the
// app's password middleware is the access control.

import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

const EDITABLE = ['location', 'pot_type', 'height_mm', 'notes', 'photo_url', 'drive_folder_url', 'status', 'planted_date', 'feed_log']

const fail = (message: string, status = 500) => NextResponse.json({ error: message }, { status })

function pick(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const k of EDITABLE) if (k in body) out[k] = body[k] === '' ? null : body[k]
  return out
}

async function speciesNames(ids: number[]) {
  const map: Record<number, { species: string; common_name: string | null }> = {}
  if (!ids.length) return map
  const { data } = await supabaseServer.from('species').select('sp_no, species, common_name').in('sp_no', ids)
  for (const s of data ?? []) map[s.sp_no] = s

  // Cultivars and subspecies live in `variants`, not `species`.
  const missing = ids.filter(id => !map[id])
  if (missing.length) {
    const { data: variants } = await supabaseServer.from('variants').select('sp_no, variant_name, common_name, parent_sp_no').in('sp_no', missing)
    const { data: parents } = await supabaseServer.from('species').select('sp_no, species').in('sp_no', (variants ?? []).map(v => v.parent_sp_no).filter(Boolean))
    for (const v of variants ?? []) {
      const parent = parents?.find(x => x.sp_no === v.parent_sp_no)?.species
      // Some variant names are bare ("Mini"); put the species name in front of those.
      const full = !parent || v.variant_name.startsWith(parent.split(' ')[0]) ? v.variant_name : `${parent} '${v.variant_name}'`
      map[v.sp_no] = { species: full, common_name: v.common_name }
    }
  }
  return map
}

// GET            -> every plant plus locations
// GET ?id=12     -> one plant, its history, and locations
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  let query = supabaseServer.from('tubestock_plants').select('*').order('tag')
  if (id) query = query.eq('id', id)
  const spNo = Number(req.nextUrl.searchParams.get('sp_no'))
  if (spNo) query = query.or(`sp_no.eq.${spNo},variant_sp_no.eq.${spNo}`)

  const [plantsRes, locRes] = await Promise.all([
    query,
    supabaseServer.from('tubestock_locations').select('*').order('name'),
  ])
  if (plantsRes.error) return fail(plantsRes.error.message)
  if (locRes.error) return fail(locRes.error.message)

  const rows = plantsRes.data ?? []
  const names = await speciesNames([...new Set(rows.map(p => p.variant_sp_no ?? p.sp_no).filter(Boolean))])
  const plants = rows.map(p => {
    const s = names[p.variant_sp_no ?? p.sp_no]
    return { ...p, species: s?.species ?? p.species_name_text ?? 'Unknown species', common_name: s?.common_name ?? null }
  })

  let history: unknown[] = []
  if (id && plants[0]) {
    const loc = (locRes.data ?? []).find(l => l.name === plants[0].location)
    const filter = loc ? `plant_id.eq.${plants[0].id},location_id.eq.${loc.id}` : `plant_id.eq.${plants[0].id}`
    const { data, error } = await supabaseServer
      .from('tubestock_plant_history')
      .select('*')
      .or(filter)
      .order('entry_date', { ascending: false, nullsFirst: false })
    if (error) return fail(error.message)
    history = data ?? []
  }

  return NextResponse.json({ plants, locations: locRes.data ?? [], history })
}

// POST { type: 'history', plant_id, entry_date, height_mm, note }
// POST { type: 'plant', sp_no, location, source }  -> new TS number, one plant
export async function POST(req: NextRequest) {
  const body = await req.json()

  if (body.type === 'history') {
    if (!body.plant_id) return fail('Missing plant_id', 400)
    const height = body.height_mm ? Number(body.height_mm) : null
    const { error } = await supabaseServer.from('tubestock_plant_history').insert({
      plant_id: body.plant_id,
      entry_date: body.entry_date || null,
      height_mm: height,
      note: body.note || null,
    })
    if (error) return fail(error.message)
    if (height) {
      // Only move the plant's current height forward if no later entry has one.
      const { data: latest } = await supabaseServer
        .from('tubestock_plant_history')
        .select('height_mm')
        .eq('plant_id', body.plant_id)
        .not('height_mm', 'is', null)
        .order('entry_date', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false })
        .limit(1)
      await supabaseServer
        .from('tubestock_plants')
        .update({ height_mm: latest?.[0]?.height_mm ?? height, updated_at: new Date().toISOString() })
        .eq('id', body.plant_id)
    }
    return NextResponse.json({ success: true })
  }

  if (body.type === 'plant') {
    const spNo = Number(body.sp_no)
    if (!spNo) return fail('Enter a species number', 400)
    const names = await speciesNames([spNo])
    if (!names[spNo]) return fail(`No species with number ${spNo}`, 400)

    // Keep one numbering sequence with the old tubestock records.
    const { data: existing, error: exErr } = await supabaseServer.from('tubestock').select('tubestock_number')
    if (exErr) return fail(exErr.message)
    const max = (existing ?? []).reduce((acc, r) => {
      const m = /^TS(\d+)$/.exec((r.tubestock_number ?? '').trim())
      return m ? Math.max(acc, Number(m[1])) : acc
    }, 0)
    const number = `TS${String(max + 1).padStart(4, '0')}`

    const { data: batch, error: bErr } = await supabaseServer
      .from('tubestock')
      .insert({ tubestock_number: number, sp_no: spNo, quantity: 1, status: 'growing_on', location: body.location || null, source: body.source || null })
      .select()
      .single()
    if (bErr) return fail(bErr.message)

    const { data, error } = await supabaseServer
      .from('tubestock_plants')
      .insert({ tag: `${number}/001`, tubestock_id: batch.id, plant_no: 1, sp_no: spNo, location: body.location || null, source: body.source || null })
      .select()
      .single()
    if (error) return fail(error.message)
    return NextResponse.json(data)
  }

  return fail('Unknown request type', 400)
}

// PATCH { id, ...fields }
export async function PATCH(req: NextRequest) {
  const body = await req.json()
  if (!body.id) return fail('Missing id', 400)
  const { data, error } = await supabaseServer
    .from('tubestock_plants')
    .update({ ...pick(body), updated_at: new Date().toISOString() })
    .eq('id', body.id)
    .select()
  if (error) return fail(error.message)
  return NextResponse.json(data)
}
