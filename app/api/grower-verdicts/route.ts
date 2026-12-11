import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

// Grower Verdicts: Steve's own observations per species (Suitable / Not suitable /
// Bonus / Issue, with a reason). Admin-only: middleware gates /api/** on the
// admin_auth cookie and the table has RLS on with no policies (service role only).

const VERDICTS = ['Suitable', 'Not suitable', 'Bonus', 'Issue'];

export async function GET(req: NextRequest) {
  const spNo = req.nextUrl.searchParams.get('sp_no');
  let query = supabaseServer
    .from('grower_verdicts').select('*')
    .order('noted_on', { ascending: false })
    .order('id', { ascending: false });
  if (spNo) query = query.eq('sp_no', spNo);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = data ?? [];
  const vNos = Array.from(new Set(rows.map(r => r.variant_sp_no).filter(Boolean)));
  const vNames: Record<number, string> = {};
  if (vNos.length) {
    const { data: vs } = await supabaseServer.from('variants').select('sp_no, variant_name').in('sp_no', vNos);
    (vs ?? []).forEach(v => { vNames[v.sp_no] = v.variant_name; });
  }
  const withVariant = rows.map(r => ({ ...r, variant_name: r.variant_sp_no ? (vNames[r.variant_sp_no] ?? null) : null }));
  if (spNo) return NextResponse.json({ data: withVariant });
  // Master list: attach species names
  const nos = Array.from(new Set(rows.map(r => r.sp_no)));
  const names: Record<number, { species: string; common_name: string | null }> = {};
  for (let i = 0; i < nos.length; i += 200) {
    const { data: sp } = await supabaseServer
      .from('species').select('sp_no, species, common_name').in('sp_no', nos.slice(i, i + 200));
    (sp ?? []).forEach(s => { names[s.sp_no] = { species: s.species, common_name: s.common_name }; });
  }
  return NextResponse.json({
    data: withVariant.map(r => ({ ...r, species: names[r.sp_no]?.species ?? null, common_name: names[r.sp_no]?.common_name ?? null })),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const sp_no = Number(body.sp_no);
  const verdict = String(body.verdict || '');
  const reason = String(body.reason || '').trim();
  const tree_ref = body.tree_ref ? String(body.tree_ref).trim() : null;
  if (!Number.isInteger(sp_no)) return NextResponse.json({ error: 'Missing sp_no' }, { status: 400 });
  if (!VERDICTS.includes(verdict)) return NextResponse.json({ error: 'Invalid verdict' }, { status: 400 });
  if (!reason) return NextResponse.json({ error: 'A reason is required' }, { status: 400 });
  const variant_sp_no = body.variant_sp_no ? Number(body.variant_sp_no) : null;
  const row: Record<string, string | number | null> = { sp_no, verdict, reason, tree_ref, variant_sp_no };
  if (body.noted_on) row.noted_on = String(body.noted_on);
  const { data, error } = await supabaseServer.from('grower_verdicts').insert(row).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const { error } = await supabaseServer.from('grower_verdicts').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
