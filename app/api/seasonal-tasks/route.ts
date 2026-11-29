import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { matchForMonth, seasonForMonth, statusKind, type Match, type StatusKind } from '@/lib/seasonalTasks';

type Item = {
  group: 'Seasonal care' | 'Pruning timing' | 'Repotting and growth';
  label: string;
  text: string | null; // null when the row has not been researched
  match: Match;
  status: string | null;
  trust: StatusKind;
  data_source: string | null;
  needs_verification: boolean | null;
};

const clean = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s && s.toLowerCase() !== 'null' ? s : null;
};

// GET /api/seasonal-tasks?sp_no=123&month=9
export async function GET(req: NextRequest) {
  const sp = Number(req.nextUrl.searchParams.get('sp_no'));
  const month = Number(req.nextUrl.searchParams.get('month'));
  if (!Number.isInteger(sp) || sp <= 0 || !Number.isInteger(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: 'sp_no and month (1-12) are required' }, { status: 400 });
  }
  const season = seasonForMonth(month);

  const [spRes, smRes, cgRes, ppRes] = await Promise.all([
    supabaseServer.from('species').select('sp_no, species, common_name').eq('sp_no', sp).maybeSingle(),
    supabaseServer.from('seasonal_maintenance').select('*').eq('sp_no', sp).maybeSingle(),
    supabaseServer
      .from('care_guide')
      .select('growth_season, growth_season_notes, pruning_season, repotting_season, repotting_freq_yrs, research_status, data_source, needs_verification')
      .eq('sp_no', sp)
      .maybeSingle(),
    supabaseServer
      .from('pruning_protocols')
      .select('structural_pruning_timing, post_flowering_pruning_timing, maintenance_pruning_timing, research_status, data_source, needs_verification')
      .eq('sp_no', sp)
      .maybeSingle(),
  ]);
  for (const r of [spRes, smRes, cgRes, ppRes]) {
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  }
  if (!spRes.data) return NextResponse.json({ error: 'Species not found' }, { status: 404 });

  const items: Item[] = [];
  const add = (
    group: Item['group'],
    label: string,
    value: unknown,
    row: { research_status?: string | null; data_source?: string | null; needs_verification?: boolean | null } | null,
    useMatch: boolean
  ) => {
    if (!row) return;
    const trust = statusKind(row.research_status);
    const raw = clean(value);
    // Rows that were never researched can hold generic filler, so their text is withheld.
    const text = trust === 'none' ? null : raw;
    if (trust !== 'none' && !raw) return; // researched row with nothing in this field: skip
    if (trust === 'none' && !raw) return; // nothing there at all
    items.push({
      group,
      label,
      text,
      match: text && useMatch ? matchForMonth(text, month) : null,
      status: row.research_status ?? null,
      trust,
      data_source: row.data_source ?? null,
      needs_verification: row.needs_verification ?? null,
    });
  };

  const sm = smRes.data as Record<string, unknown> | null;
  if (sm) {
    const seasonLabel = season[0].toUpperCase() + season.slice(1);
    add('Seasonal care', `${seasonLabel} care`, sm[`${season}_care`], sm as never, false);
    add('Seasonal care', `${seasonLabel} maintenance guide`, sm[`${season}_maintenance_guide`], sm as never, false);
    add('Seasonal care', 'General maintenance notes', sm.general_maintenance_notes, sm as never, false);
  }
  const pp = ppRes.data;
  if (pp) {
    add('Pruning timing', 'Structural pruning', pp.structural_pruning_timing, pp, true);
    add('Pruning timing', 'Post-flowering pruning', pp.post_flowering_pruning_timing, pp, true);
    add('Pruning timing', 'Maintenance pruning', pp.maintenance_pruning_timing, pp, true);
  }
  const cg = cgRes.data;
  if (cg) {
    add('Pruning timing', 'Pruning season (care guide)', cg.pruning_season, cg, true);
    add('Repotting and growth', 'Repotting season', cg.repotting_season, cg, true);
    add('Repotting and growth', 'Repotting frequency (years)', cg.repotting_freq_yrs, cg, false);
    add('Repotting and growth', 'Growth season', cg.growth_season, cg, true);
    add('Repotting and growth', 'Growth season notes', cg.growth_season_notes, cg, true);
  }

  // Matches first, then the rest, keeping group order stable
  const rank = (m: Match) => (m === 'month' ? 0 : m === 'season' ? 1 : 2);
  items.sort((a, b) => rank(a.match) - rank(b.match));

  return NextResponse.json({ species: spRes.data, month, season, items });
}
