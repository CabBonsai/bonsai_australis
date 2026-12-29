'use client'
import { useEffect, useState, Fragment } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

const PAGE_SIZE = 50

export default function SpeciesList() {
  const [species, setSpecies] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [topMode, setTopMode] = useState(false)
  // Top 300 order: grouped by research tier, or one straight ranking by score.
  const [byScore, setByScore] = useState(false)
  const [nativeFilter, setNativeFilter] = useState<'all' | 'native' | 'non-native'>('all')
  const [page, setPage] = useState(0)
  const [totalCount, setTotalCount] = useState<number | null>(null)

  // Reset to page 0 whenever the search term, native filter, or mode changes
  // -- otherwise switching filters while on page 3 would silently keep
  // fetching page 3 of the NEW filtered set, which is almost never what the
  // user wants and can look like "no results" if the new set is smaller.
  useEffect(() => {
    setPage(0)
  }, [search, nativeFilter, topMode, byScore])

  useEffect(() => {
    if (topMode) {
      fetchTop300()
      return
    }
    const timeout = setTimeout(() => {
      fetchSpecies(search, page)
    }, 300)
    return () => clearTimeout(timeout)
  }, [search, topMode, nativeFilter, page, byScore])

  // Ranks confidence tiers so genuinely-researched species surface above
  // genus-wide estimates, regardless of raw score. The vast majority of
  // scored species (~4,100 of ~7,100) are still Genus-inferred bulk
  // defaults — without this, the Top 300 list is dominated by hundreds of
  // identically-scored, unresearched species and buries the small number
  // that have had real individual research.
  function tierPriority(researchStatus: string | null) {
    const s = (researchStatus || '').toLowerCase()
    // startsWith('complete') catches both "Complete" and "Completed" -- the
    // database has both spellings in use (confirmed session 42: 1 row says
    // "Complete", e.g. Brachychiton rupestris sp_no 3944, 2 say "Completed").
    // An exact match on 'completed' alone was silently sorting "Complete"
    // rows to the bottom tier (priority 4, same bucket as "Not Started"),
    // burying genuinely-researched species regardless of their real score.
    if (s === 'verified' || s.startsWith('complete')) return 0
    if (s.startsWith('provisional')) return 1
    if (s === 'in progress' || s === 'data gaps (see below)') return 2
    if (s === 'genus-inferred') return 3
    return 4
  }

  // Display label for the tier boundaries above -- shown as a divider row in
  // the Top 300 list so a jump in raw score (e.g. 66.58 -> 86.24) reads as
  // "new confidence tier started" rather than looking like a broken sort.
  function tierLabel(tier: number) {
    switch (tier) {
      case 0: return 'Verified / Complete'
      case 1: return 'Provisional'
      case 2: return 'In Progress / Data Gaps'
      case 3: return 'Genus-Inferred'
      default: return 'Not Started / Other'
    }
  }

  // One-line plain-English explanation shown under each tier heading, so
  // it's clear what the label actually means without needing to remember
  // the BAMSR sourcing tiers from memory.
  function tierDescription(tier: number) {
    switch (tier) {
      case 0: return 'Individually researched and confirmed by real named sources'
      case 1: return 'Real sourcing found, but only single-source or genus-level so far'
      case 2: return 'Partially researched — some categories still have real gaps'
      case 3: return 'Bulk genus-level default score, not yet researched individually'
      default: return 'No research started — raw default only'
    }
  }

  function compareRanked(a: any, b: any) {
    if (!byScore) {
      const tierDiff = tierPriority(a.research_status) - tierPriority(b.research_status)
      if (tierDiff !== 0) return tierDiff
    }
    return (b.final_bonsai_score ?? 0) - (a.final_bonsai_score ?? 0)
  }

  async function fetchTop300() {
    setLoading(true)
    const cols = 'sp_no, species, common_name, species_family, australian_native, research_status, reference_photo'

    let allowedSpNos: number[] | null = null
    if (nativeFilter !== 'all') {
      let nativeQuery = supabase.from('species').select('sp_no').eq('is_deprecated', false).limit(10000)
      nativeQuery = nativeFilter === 'native'
        ? nativeQuery.eq('australian_native', true)
        : nativeQuery.eq('australian_native', false)
      const { data: nativeRows, error: nativeErr } = await nativeQuery
      if (nativeErr) {
        setError(nativeErr.message)
        setSpecies([])
        setLoading(false)
        return
      }
      allowedSpNos = (nativeRows || []).map(r => r.sp_no)
    }

    // Fetch every scored row (not just the top 300 by raw score) so the
    // confidence-tier sort below can surface genuinely-researched species
    // that a pure-score cutoff would otherwise miss. Explicit high limit —
    // PostgREST silently caps unlimited queries at 1000 rows. The scored
    // pool was ~7,100 species before the session-41 Reconciliation Rule
    // audit correctly nulled 6,941 unreliable scores (rows with a score
    // but not all 10 traits genuinely backing it); it's ~150-200 as of
    // session 42 and will grow again as species are re-completed. The
    // .limit(10000) is intentionally left high rather than tuned to the
    // current count, since it costs nothing and avoids silently truncating
    // results again as the pool regrows.
    let scoreQuery = supabase
      .from('bonsai_suitability')
      .select('sp_no, final_bonsai_score, bonsai_tier, needs_verification, research_status')
      .not('final_bonsai_score', 'is', null)
      .limit(10000)
    if (allowedSpNos !== null) scoreQuery = scoreQuery.in('sp_no', allowedSpNos)
    const { data: allScoreRows, error: scoreErr } = await scoreQuery

    if (scoreErr) {
      setError(scoreErr.message)
      setSpecies([])
      setLoading(false)
      return
    }

    const scoreRows = (allScoreRows || [])
      .sort(compareRanked)
      .slice(0, 300)

    const spNos = (scoreRows || []).map(r => r.sp_no)
    const { data: speciesRows, error: speciesErr } = await supabase
      .from('species')
      .select(cols)
      .eq('is_deprecated', false)
      .in('sp_no', spNos)

    if (speciesErr) {
      setError(speciesErr.message)
      setSpecies([])
      setLoading(false)
      return
    }

    const scoreBySpNo = new Map((scoreRows || []).map(r => [r.sp_no, r]))
    const merged = (speciesRows || [])
      .map(s => ({ ...s, ...scoreBySpNo.get(s.sp_no) }))
      .sort(compareRanked)

    setSpecies(merged)
    setTotalCount(null) // Top 300 is a fixed one-shot list, not paginated
    setError(null)
    setLoading(false)
  }

  async function fetchSpecies(term: string, pageNum: number) {
    setLoading(true)
    const trimmed = term.trim()
    const cols = 'sp_no, species, common_name, species_family, australian_native, research_status, reference_photo'

    // PostgREST's or() combinator can't parse a ::text cast inside a nested logic tree
    // (it works as a standalone filter, but not as one branch of an OR group), so a
    // numeric search term needs its own exact-match query, merged with the text search.
    const isNumeric = trimmed !== '' && /^\d+$/.test(trimmed)

    // Pagination: was a hard .limit(50) with no way to ever request more —
    // out of ~8,400 species this meant the list was permanently stuck on
    // the first 50 results alphabetically, with no Next/Load More control
    // anywhere in the UI. Fixed by requesting a page range instead of a
    // flat limit, and asking Supabase for an exact total count so the Prev/
    // Next controls below know how many pages actually exist.
    const from = pageNum * PAGE_SIZE
    const to = from + PAGE_SIZE - 1

    let textQuery = supabase
      .from('species')
      .select(cols, { count: 'exact' })
      .eq('is_deprecated', false)
      .order('species', { ascending: true })
      .range(from, to)
    if (trimmed) {
      textQuery = textQuery.or(`species.ilike.%${trimmed}%,common_name.ilike.%${trimmed}%,species_genus.ilike.%${trimmed}%`)
    }
    if (nativeFilter === 'native') textQuery = textQuery.eq('australian_native', true)
    if (nativeFilter === 'non-native') textQuery = textQuery.eq('australian_native', false)

    // Exact species-name match (the parent species itself) is fetched separately so it can
    // be listed first, ahead of its subspecies, hybrids and cultivars.
    const exactQuery = trimmed && pageNum === 0 && !isNumeric
      ? supabase.from('species').select(cols).eq('is_deprecated', false).ilike('species', trimmed.replace(/[%_]/g, ' ')).limit(5)
      : Promise.resolve({ data: [] as any[], error: null })

    const [textRes, spNoRes, exactRes] = await Promise.all([
      textQuery,
      isNumeric
        ? supabase.from('species').select(cols).eq('is_deprecated', false).eq('sp_no', Number(trimmed)).limit(50)
        : Promise.resolve({ data: [] as any[], error: null, count: null as number | null }),
      exactQuery,
    ])

    // Cultivars and hybrids live in `variants`, so a search for e.g. "Okame" found nothing here.
    // On the first page of a text search, also look them up and list them as cultivar rows that
    // open their parent species page (where the variant cards live). Commas/parentheses are
    // stripped because they break PostgREST's or() filter syntax.
    let variantRows: any[] = []
    const vTerm = trimmed.replace(/[,()]/g, ' ').trim()
    if (vTerm.length >= 2 && pageNum === 0 && nativeFilter === 'all') {
      // A number is matched against the cultivar's sp_no as well as its names.
      const vFilter = isNumeric
        ? `sp_no.eq.${Number(trimmed)},variant_name.ilike.%${vTerm}%,common_name.ilike.%${vTerm}%`
        : `variant_name.ilike.%${vTerm}%,common_name.ilike.%${vTerm}%`
      const { data: vData } = await supabase
        .from('variants')
        .select('sp_no, variant_name, common_name, parent_sp_no')
        .eq('is_deprecated', false)
        .not('parent_sp_no', 'is', null)
        .or(vFilter)
        .order('variant_name', { ascending: true })
        .limit(25)
      const parentIds = Array.from(new Set((vData || []).map(v => v.parent_sp_no)))
      const { data: parents } = parentIds.length
        ? await supabase.from('species').select('sp_no, species, species_family').in('sp_no', parentIds)
        : { data: [] as any[] }
      const parentBySpNo = new Map((parents || []).map(p => [p.sp_no, p]))
      variantRows = (vData || []).map(v => ({
        sp_no: v.sp_no,
        species: v.variant_name,
        common_name: v.common_name,
        species_family: parentBySpNo.get(v.parent_sp_no)?.species_family ?? null,
        research_status: null,
        _isVariant: true,
        _parentSpNo: v.parent_sp_no,
        _parentName: parentBySpNo.get(v.parent_sp_no)?.species ?? null,
      }))
    }

    if (textRes.error) {
      setError(textRes.error.message)
    } else if (spNoRes.error) {
      setError(spNoRes.error.message)
    } else {
      const merged = [...(spNoRes.data || []), ...((exactRes as any).data || []), ...(textRes.data || []), ...variantRows]
      const seen = new Set<number>()
      const deduped = merged.filter(s => (seen.has(s.sp_no) ? false : (seen.add(s.sp_no), true)))
      setSpecies(deduped)
      setTotalCount(typeof textRes.count === 'number' ? textRes.count : null)
      setError(null)
    }
    setLoading(false)
  }

  // Top 300 mode fetches its full (up to 300-row) result in one go, so
  // pagination there is just client-side slicing of what's already in
  // memory -- no extra network round-trip needed, unlike the search/browse
  // mode above which pages via a real .range() query against Supabase.
  const totalItems = topMode ? species.length : totalCount
  const totalPages = totalItems !== null ? Math.max(1, Math.ceil(totalItems / PAGE_SIZE)) : null
  const visibleSpecies = topMode ? species.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE) : species

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
        <div>
          <Link href="/" style={{ fontSize: '13px', color: '#6b7280', textDecoration: 'none' }}>&larr; Dashboard</Link>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '4px 0 0' }}>Bonsai Australis</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link href="/species/new" style={{ fontSize: '13px', background: '#16a34a', color: 'white', padding: '6px 12px', borderRadius: '6px', textDecoration: 'none' }}>
            + New Species
          </Link>
          <Link href="/image-manager" style={{ fontSize: '13px', background: '#d97706', color: 'white', padding: '6px 12px', borderRadius: '6px', textDecoration: 'none' }}>
            Image Manager
          </Link>
          <Link href="/collection" style={{ fontSize: '13px', background: '#2563eb', color: 'white', padding: '6px 12px', borderRadius: '6px', textDecoration: 'none' }}>
            My Collection
          </Link>
          <button
            onClick={async () => { await fetch('/api/logout', { method: 'POST' }); window.location.href = '/login' }}
            style={{ fontSize: '13px', background: '#e5e7eb', color: '#374151', padding: '6px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer' }}
          >
            Log Out
          </button>
        </div>
      </div>

      <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '16px' }}>Species Admin</p>

      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search species, common name, genus, or sp_no..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          disabled={topMode}
          style={{ flex: 1, minWidth: '180px', border: '1px solid #d1d5db', borderRadius: '8px', padding: '10px 14px', fontSize: '15px', boxSizing: 'border-box', opacity: topMode ? 0.5 : 1 }}
        />
        <div style={{ display: 'flex', border: '1px solid #d1d5db', borderRadius: '8px', overflow: 'hidden' }}>
          {(['all', 'native', 'non-native'] as const).map((opt, i) => (
            <button
              key={opt}
              onClick={() => setNativeFilter(opt)}
              style={{
                fontSize: '13px',
                fontWeight: 600,
                background: nativeFilter === opt ? '#16a34a' : 'white',
                color: nativeFilter === opt ? 'white' : '#374151',
                padding: '10px 12px',
                border: 'none',
                borderLeft: i > 0 ? '1px solid #d1d5db' : 'none',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {opt === 'all' ? 'All' : opt === 'native' ? 'Native' : 'Non-Native'}
            </button>
          ))}
        </div>
        <button
          onClick={() => setTopMode(t => !t)}
          style={{
            fontSize: '13px',
            fontWeight: 600,
            background: topMode ? '#16a34a' : '#f3f4f6',
            color: topMode ? 'white' : '#374151',
            padding: '10px 14px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          🏆 Top 300
        </button>
        {topMode && (
          <div style={{ display: 'flex', border: '1px solid #d1d5db', borderRadius: '8px', overflow: 'hidden' }}>
            {([false, true] as const).map((opt, i) => (
              <button
                key={String(opt)}
                onClick={() => setByScore(opt)}
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  background: byScore === opt ? '#16a34a' : 'white',
                  color: byScore === opt ? 'white' : '#374151',
                  padding: '10px 12px',
                  border: 'none',
                  borderLeft: i > 0 ? '1px solid #d1d5db' : 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt ? 'By score' : 'Grouped'}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <p style={{ color: '#dc2626', marginBottom: '16px' }}>Error: {error}</p>}
      {loading && <p style={{ color: '#9ca3af' }}>Loading...</p>}

      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {visibleSpecies.map((s, localIdx) => {
          // In Top 300 mode, visibleSpecies is a page-sliced view of the full
          // (already-fetched) 300-row array -- idx here needs to be the
          // GLOBAL position (for #1..#300 ranking, and so the tier-divider
          // check can correctly look back at the last item of the PREVIOUS
          // page rather than treating every page's first row as index 0).
          // In normal browse/search mode, species already IS just the
          // current page (fetched via .range() server-side), so idx and
          // globalIdx are the same thing there.
          const idx = topMode ? page * PAGE_SIZE + localIdx : localIdx
          const currentTier = topMode ? tierPriority(s.research_status) : null
          const prevTier = topMode && idx > 0 ? tierPriority(species[idx - 1].research_status) : null
          const showDivider = topMode && !byScore && (idx === 0 || currentTier !== prevTier)
          return (
          <Fragment key={s.sp_no}>
            {showDivider && (
              <li style={{ listStyle: 'none' }}>
                <div style={{ padding: idx === 0 ? '0 0 8px' : '18px 0 8px', borderBottom: '1px solid #e5e7eb' }}>
                  <div style={{
                    fontSize: '11px', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}>
                    {tierLabel(currentTier as number)}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '2px' }}>
                    {tierDescription(currentTier as number)}
                  </div>
                </div>
              </li>
            )}
          <li style={{ borderBottom: '1px solid #e5e7eb' }}>
            <Link href={(s as any)._isVariant ? `/variants/${s.sp_no}` : `/species/${s.sp_no}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', textDecoration: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                {s.reference_photo && (
                  <img
                    src={s.reference_photo}
                    alt={s.species}
                    style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #ddd', flexShrink: 0 }}
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontWeight: '600', color: '#2563eb', margin: 0 }}>{s.species}</p>
                  <p style={{ fontSize: '13px', color: '#6b7280', margin: '2px 0 0 0' }}>
                    {s.common_name !== 'Unknown' ? s.common_name : ''}{s.species_family ? ` · ${s.species_family}` : ''}
                  </p>
                  {(s as any)._isVariant && (
                    <p style={{ fontSize: '12px', color: '#b45309', margin: '2px 0 0 0' }}>
                      Cultivar / hybrid{(s as any)._parentName ? ` of ${(s as any)._parentName}` : ''} · opens parent species
                    </p>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', marginLeft: '8px', flexShrink: 0 }}>
                {topMode && typeof s.final_bonsai_score === 'number' && (
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#374151' }}>
                    #{idx + 1} · {s.final_bonsai_score.toFixed(2)}{s.bonsai_tier ? ` · ${s.bonsai_tier}` : ''}
                  </span>
                )}
                {topMode && s.needs_verification && (
                  <span style={{ fontSize: '11px', background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '999px', whiteSpace: 'nowrap' }}>Needs Verification</span>
                )}
                {s.australian_native && (
                  <span style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '999px', whiteSpace: 'nowrap' }}>AU Native</span>
                )}
                {!(s as any)._isVariant && (
                  <span style={{ fontSize: '11px', background: '#f3f4f6', color: '#6b7280', padding: '2px 8px', borderRadius: '999px', whiteSpace: 'nowrap' }}>
                    {s.research_status || 'Not Started'}
                  </span>
                )}
              </div>
            </Link>
          </li>
          </Fragment>
          )
        })}
      </ul>

      {!loading && species.length === 0 && (
        <p style={{ color: '#9ca3af', textAlign: 'center', padding: '32px 0' }}>
          {topMode ? 'No scored species found.' : 'No species found.'}
        </p>
      )}

      {!loading && species.length > 0 && totalPages !== null && totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '14px', padding: '24px 0' }}>
          <button
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
            style={{
              fontSize: '13px', fontWeight: 600, padding: '8px 16px', borderRadius: '8px',
              border: '1px solid #d1d5db', background: page === 0 ? '#f3f4f6' : 'white',
              color: page === 0 ? '#9ca3af' : '#374151', cursor: page === 0 ? 'default' : 'pointer',
            }}
          >
            &larr; Prev
          </button>
          <span style={{ fontSize: '13px', color: '#6b7280', whiteSpace: 'nowrap' }}>
            Page {page + 1} of {totalPages} &middot; {totalItems} {topMode ? 'scored species' : 'species'}
          </span>
          <button
            onClick={() => setPage(p => p + 1)}
            disabled={page + 1 >= totalPages}
            style={{
              fontSize: '13px', fontWeight: 600, padding: '8px 16px', borderRadius: '8px',
              border: '1px solid #d1d5db', background: page + 1 >= totalPages ? '#f3f4f6' : 'white',
              color: page + 1 >= totalPages ? '#9ca3af' : '#374151', cursor: page + 1 >= totalPages ? 'default' : 'pointer',
            }}
          >
            Next &rarr;
          </button>
        </div>
      )}
    </div>
  )
}
