// app/api/community-soil-mixes/route.ts
//
// Mixes that visitors built on the public Soil Mix Builder. Visitors can only
// add rows (checked by a database trigger); this admin route reads and manages
// them with the service role key.
//
// GET    /api/community-soil-mixes             -> newest first
// PATCH  /api/community-soil-mixes             body: { id, reviewed }
// POST   /api/community-soil-mixes             body: { id } -> copy into soil_mixes as Untested
// DELETE /api/community-soil-mixes?id=x

import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

type Part = { name: string; percent: number };

export async function GET() {
  const { data, error } = await supabaseServer
    .from('community_soil_mixes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ mixes: data ?? [] });
}

export async function PATCH(req: NextRequest) {
  const { id, reviewed } = await req.json();
  if (!id || typeof reviewed !== 'boolean') {
    return NextResponse.json({ error: 'Missing id or reviewed' }, { status: 400 });
  }
  const { error } = await supabaseServer.from('community_soil_mixes').update({ reviewed }).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function POST(req: NextRequest) {
  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const { data: mix, error } = await supabaseServer
    .from('community_soil_mixes')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !mix) return NextResponse.json({ error: error?.message ?? 'Not found' }, { status: 404 });

  const parts = (mix.ingredients as Part[]).map((p) => `${p.percent}% ${p.name}`).join(', ');
  const additives: string[] = mix.additives ?? [];
  const recipe = additives.length ? `${parts} (by volume). Additives: ${additives.join(', ')}` : `${parts} (by volume)`;

  const { error: insertError } = await supabaseServer.from('soil_mixes').insert({
    name: mix.name,
    recipe,
    organic_percent: mix.organic_text,
    intended_for: mix.designed_for,
    status: 'Untested',
    rationale: 'Built by a website visitor in the public Soil Mix Builder.',
  });

  if (insertError) {
    const msg =
      insertError.code === '23505'
        ? `You already have a mix called "${mix.name}". Rename one of them first.`
        : insertError.message;
    return NextResponse.json({ error: msg }, { status: insertError.code === '23505' ? 409 : 500 });
  }

  await supabaseServer.from('community_soil_mixes').update({ reviewed: true }).eq('id', id);
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id query param' }, { status: 400 });
  const { error } = await supabaseServer.from('community_soil_mixes').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
