import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

// GET /api/how-to-sheet/tasks?sp_no=11380 -> { guides: ['pruning'] } (tasks that have a written guide, species or genus topic)
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const spNo = Number(request.nextUrl.searchParams.get('sp_no'));
  if (!Number.isInteger(spNo) || spNo <= 0) return NextResponse.json({ guides: [] });
  const { data } = await supabaseServer.from('care_guides').select('task').eq('sp_no', spNo);
  const tasks = new Set((data ?? []).map((d) => d.task as string));
  // Topic guides (topic_guides) apply to every species in the listed genera.
  const { data: sp } = await supabaseServer.from('species').select('species_genus').eq('sp_no', spNo).maybeSingle();
  const genus = (sp?.species_genus as string | null) ?? '';
  if (genus) {
    const { data: tg } = await supabaseServer.from('topic_guides').select('task').contains('genera', [genus]);
    for (const t of tg ?? []) tasks.add(t.task as string);
  }
  return NextResponse.json({ guides: Array.from(tasks) });
}
