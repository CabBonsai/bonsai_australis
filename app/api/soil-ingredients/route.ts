// app/api/soil-ingredients/route.ts
//
// The ingredient library used by the Soil Mix Builder. Uses the service role
// key (RLS is on, no anon policies), like the other admin routes.
//
// GET    /api/soil-ingredients          -> every ingredient
// POST   /api/soil-ingredients          body: { name, category, ... }
// PATCH  /api/soil-ingredients          body: { id, ...fields }

import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

const TEXT_FIELDS = ['name', 'category', 'ph', 'test_result', 'notes', 'source'] as const;
const CATEGORIES = ['Inorganic', 'Organic', 'Bagged mix', 'Additive'];

function pickFields(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of TEXT_FIELDS) {
    if (f in body) {
      const v = body[f];
      out[f] = typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
    }
  }
  if ('organic_fraction' in body) {
    const v = body.organic_fraction;
    if (v === null || v === '') {
      out.organic_fraction = null;
    } else {
      const n = Number(v);
      out.organic_fraction = Number.isFinite(n) && n >= 0 && n <= 1 ? n : undefined;
    }
  }
  if ('archived' in body) out.archived = body.archived === true;
  return out;
}

export async function GET() {
  const { data, error } = await supabaseServer
    .from('soil_ingredients')
    .select('*')
    .order('archived', { ascending: true })
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ingredients: data ?? [] });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const fields = pickFields(body);

  if (!fields.name) {
    return NextResponse.json({ error: 'An ingredient needs a name' }, { status: 400 });
  }
  if (!fields.category || !CATEGORIES.includes(fields.category as string)) {
    return NextResponse.json({ error: 'Choose a category' }, { status: 400 });
  }
  if ('organic_fraction' in fields && fields.organic_fraction === undefined) {
    return NextResponse.json({ error: 'Organic share must be between 0 and 100%' }, { status: 400 });
  }

  const { data, error } = await supabaseServer
    .from('soil_ingredients')
    .insert(fields)
    .select()
    .single();

  if (error) {
    const msg = error.code === '23505' ? 'An ingredient with that name already exists' : error.message;
    return NextResponse.json({ error: msg }, { status: error.code === '23505' ? 409 : 500 });
  }
  return NextResponse.json({ ingredient: data });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id } = body;

  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const fields = pickFields(body);
  if ('name' in fields && !fields.name) {
    return NextResponse.json({ error: 'An ingredient needs a name' }, { status: 400 });
  }
  if ('category' in fields && !CATEGORIES.includes(fields.category as string)) {
    return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
  }
  if ('organic_fraction' in fields && fields.organic_fraction === undefined) {
    return NextResponse.json({ error: 'Organic share must be between 0 and 100%' }, { status: 400 });
  }

  const { data, error } = await supabaseServer
    .from('soil_ingredients')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    const msg = error.code === '23505' ? 'An ingredient with that name already exists' : error.message;
    return NextResponse.json({ error: msg }, { status: error.code === '23505' ? 409 : 500 });
  }
  return NextResponse.json({ ingredient: data });
}
