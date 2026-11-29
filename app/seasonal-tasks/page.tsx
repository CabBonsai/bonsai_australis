'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MONTHS } from '@/lib/seasonalTasks';

type SpeciesHit = { sp_no: number; species: string; common_name: string | null; kind: 'species' | 'variant' };
type Item = {
  group: string;
  label: string;
  text: string | null;
  match: 'month' | 'season' | null;
  status: string | null;
  trust: 'researched' | 'genus' | 'none';
  data_source: string | null;
  needs_verification: boolean | null;
};
type Result = { species: { sp_no: number; species: string; common_name: string | null }; month: number; season: string; items: Item[] };

export default function SeasonalTasksPage() {
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SpeciesHit[]>([]);
  const [picked, setPicked] = useState<SpeciesHit | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Debounced species typeahead
  useEffect(() => {
    if (picked || q.trim().length < 2) return;
    const t = setTimeout(() => {
      fetch(`/api/research-search?mode=species&q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((d) => setHits((d.results ?? []).filter((x: SpeciesHit) => x.kind === 'species')))
        .catch(() => setHits([]));
    }, 300);
    return () => clearTimeout(t);
  }, [q, picked]);

  // Load tasks whenever species or month changes
  useEffect(() => {
    if (!picked) return;
    let cancelled = false;
    fetch(`/api/seasonal-tasks?sp_no=${picked.sp_no}&month=${month}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setLoading(false);
        if (d.error) {
          setError(d.error);
          setResult(null);
        } else {
          setError('');
          setResult(d);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setError('Could not load tasks');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [picked, month]);

  const choose = (h: SpeciesHit) => {
    setLoading(true);
    setPicked(h);
    setQ(h.species);
    setHits([]);
  };

  const badge = (i: Item) => {
    const base = { padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600 } as const;
    if (i.trust === 'none') return <span style={{ ...base, background: '#eee', color: '#666' }}>Not researched yet</span>;
    const verified = i.status?.toLowerCase().startsWith('verified') || i.status?.toLowerCase().startsWith('completed');
    return (
      <span style={{ ...base, background: verified ? '#dcefdc' : '#fdf0cf', color: verified ? '#2a6a2a' : '#7a5a00' }}>
        {i.status}
        {i.trust === 'genus' ? ' (genus-level)' : ''}
      </span>
    );
  };

  const groups = result ? Array.from(new Set(result.items.map((i) => i.group))) : [];

  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: 20, fontFamily: 'system-ui, sans-serif' }}>
      <Link href="/" style={{ fontSize: 14 }}>← Dashboard</Link>
      <h1 style={{ margin: '12px 0 4px' }}>Seasonal Tasks <span style={{ fontSize: 13, color: '#8a6d00', background: '#fdf0cf', padding: '2px 8px', borderRadius: 10 }}>Trial</span></h1>
      <p style={{ color: '#555', marginTop: 0 }}>Pick a month and a species to see what the database says to do around then.</p>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '16px 0' }}>
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))} style={{ padding: 8, fontSize: 16 }}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPicked(null);
              setResult(null);
            }}
            placeholder="Species or common name"
            style={{ width: '100%', padding: 8, fontSize: 16, boxSizing: 'border-box' }}
          />
          {!picked && hits.length > 0 && (
            <div style={{ position: 'absolute', zIndex: 5, left: 0, right: 0, background: '#fff', border: '1px solid #ccc', maxHeight: 280, overflowY: 'auto' }}>
              {hits.map((h) => (
                <div key={`${h.kind}-${h.sp_no}`} onClick={() => choose(h)} style={{ padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid #eee' }}>
                  <em>{h.species}</em>
                  {h.common_name ? ` · ${h.common_name}` : ''}
                  {h.kind === 'variant' ? ' (variant)' : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {loading && <p>Loading…</p>}
      {error && <p style={{ color: '#a00' }}>{error}</p>}

      {result && (
        <>
          <h2 style={{ marginBottom: 0 }}><em>{result.species.species}</em></h2>
          <p style={{ marginTop: 4, color: '#555' }}>
            {MONTHS[result.month - 1]} falls in {result.season} on the standard Australian calendar. Seasons are temperate-climate: in the tropical north or the cold highlands the timing can differ.
          </p>
          {result.items.length === 0 && <p>No researched seasonal data for this species yet.</p>}
          {groups.map((g) => (
            <section key={g} style={{ margin: '20px 0' }}>
              <h3 style={{ borderBottom: '1px solid #ddd', paddingBottom: 4 }}>{g}</h3>
              {result.items
                .filter((i) => i.group === g)
                .map((i) => (
                  <div
                    key={i.label}
                    style={{
                      padding: 10,
                      margin: '8px 0',
                      borderRadius: 6,
                      border: '1px solid #ddd',
                      borderLeft: `5px solid ${i.match === 'month' ? '#2a8a2a' : i.match === 'season' ? '#c9a227' : '#ddd'}`,
                    }}
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                      <strong>{i.label}</strong>
                      {i.match === 'month' && <span style={{ fontSize: 12, color: '#2a6a2a' }}>names {MONTHS[result.month - 1]}</span>}
                      {i.match === 'season' && <span style={{ fontSize: 12, color: '#7a5a00' }}>names {result.season}</span>}
                      {badge(i)}
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap', color: i.text ? '#222' : '#888' }}>{i.text ?? 'Not researched yet'}</div>
                    {i.data_source && i.text && <div style={{ fontSize: 12, color: '#777', marginTop: 4 }}>Source: {i.data_source}</div>}
                  </div>
                ))}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
