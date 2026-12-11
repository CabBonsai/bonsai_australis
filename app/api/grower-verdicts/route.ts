import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

// Grower Verdicts: Steve's own observations per species (Suitable / Not suitable /
// Bonus / Issue, with a reason). Admin-only: middleware gates /api/** on the
// admin_auth cookie and the table has RLS on with no policies (service role only).

const VERDICTS = ['Suitable', 'Not suitable', 'Bonus', 'Issue'];

export async function GET(req: NextRequest) {
  const spNo = req.nextUrl.searchParams.get('sp_no');
  if (!spNo) return NextResponse.json({ error: 'Missing sp_no' }, { status: 400 });
  const { data, error } = await supabaseServer
    .from('grower_verdicts').select('*')
    .eq('sp_no', spNo)
    .order('noted_on', { ascending: false })
    .order('id', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data: data ?? [] });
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
  const row: Record<string, string | number | null> = { sp_no, verdict, reason, tree_ref };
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
