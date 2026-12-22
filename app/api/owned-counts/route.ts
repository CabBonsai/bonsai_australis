// app/api/owned-counts/route.ts
//
// How many living plants are held of each species and each variant, across the
// collection, tubestock and research tasks. Read-only. Used by the wishlist page.
//
// What is counted (each plant once):
//  - collection rows with in_collection = true that are not marked Deceased/Dead
//  - tubestock.quantity, which only counts plants still in storage (not culled)
//  - research_project_trees rows that came straight from tubestock (project_id set,
//    no collection_id). Those plants are already taken off tubestock.quantity, and a
//    plant that also has a collection record is counted there instead.
//
// A species count includes its cultivars. A variant count is that variant only.

import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

type Counts = Record<number, { collection: number; tubestock: number; total: number }>;

const isDead = (v: string | null) => v === 'Deceased' || v === 'Dead';

export async function GET() {
  const [coll, tube, research] = await Promise.all([
    supabaseServer
      .from('collection')
      .select('sp_no, variant_sp_no, status, health_status, location')
      .eq('in_collection', true),
    supabaseServer.from('tubestock').select('id, sp_no, variant_sp_no, quantity, status'),
    supabaseServer
      .from('research_project_trees')
      .select('id, tubestock_id, tubestock_item_number')
      .not('project_id', 'is', null)
      .not('tubestock_id', 'is', null)
      .is('collection_id', null),
  ]);

  const error = coll.error || tube.error || research.error;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const counts: Counts = {};
  function add(
    row: { sp_no: number | null; variant_sp_no: number | null },
    where: 'collection' | 'tubestock',
    n: number,
  ) {
    // sp_no and variant_sp_no share one number range, so one map holds both.
    // The Set stops a row whose two numbers are the same being counted twice.
    for (const key of new Set([row.sp_no, row.variant_sp_no])) {
      if (key == null) continue;
      if (!counts[key]) counts[key] = { collection: 0, tubestock: 0, total: 0 };
      counts[key][where] += n;
      counts[key].total += n;
    }
  }

  for (const r of coll.data ?? []) {
    if (isDead(r.status) || isDead(r.health_status) || r.location === 'Deceased') continue;
    add(r, 'collection', 1);
  }

  const batches = new Map((tube.data ?? []).map(t => [t.id, t]));
  for (const t of tube.data ?? []) {
    if (t.status !== 'culled' && t.quantity > 0) add(t, 'tubestock', t.quantity);
  }

  // The same plant can sit in more than one research task; count it once.
  const seen = new Set<string>();
  for (const r of research.data ?? []) {
    const batch = batches.get(r.tubestock_id);
    if (!batch) continue;
    const plant = r.tubestock_item_number != null ? `${r.tubestock_id}/${r.tubestock_item_number}` : `row-${r.id}`;
    if (seen.has(plant)) continue;
    seen.add(plant);
    add(batch, 'tubestock', 1);
  }

  return NextResponse.json(counts);
}
