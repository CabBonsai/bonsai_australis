// app/api/shop-items/route.ts
//
// Server-side proxy for `shop_items` (non-collection things for sale on the
// public shop). RLS is enabled with no anon policies; the public site reads
// the `shop_listings` view instead. Admin needs full CRUD incl. drafts, so
// this uses the service role, same pattern as app/api/free-downloads.

import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

const ALLOWED_FIELDS = [
  'title', 'description', 'price', 'category',
  'photo_1', 'photo_2', 'photo_3',
  'status', 'is_published', 'sort_order',
];

function clean(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of ALLOWED_FIELDS) if (k in body) out[k] = body[k];
  out.updated_at = new Date().toISOString();
  return out;
}

export async function GET() {
  const { data, error } = await supabaseServer
    .from('shop_items')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { data, error } = await supabaseServer.from('shop_items').insert(clean(body)).select();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: 'Missing id in request body' }, { status: 400 });
  const { data, error } = await supabaseServer
    .from('shop_items').update(clean(body)).eq('id', body.id).select();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id query param' }, { status: 400 });
  const { error } = await supabaseServer.from('shop_items').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
