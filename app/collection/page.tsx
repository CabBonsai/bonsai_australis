'use client'

import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { readCollection } from '@/lib/collectionRead'
import { supabase } from '@/lib/supabase'
import { zoneLetter } from '@/lib/wateringZones'
import { displayPhoto } from '@/lib/treePhoto'

// Starter suggestions only, shown even before any tree has a location set.
// The real dropdown list is built dynamically from whatever locations are
// already in use across the collection (see locationOptions below), plus
// these seeds, plus a "+ Add new location..." option -- no code edit needed
// to add a location, ever.
const SEED_LOCATIONS = [
  'Courtyard',
  'Carport',
  'Shadehouse',
  'Patio',
  'Rear Garden',
]
const ADD_NEW = '__add_new__'

export default function CollectionPage() {
  // useSearchParams() (used below to seed view state from the URL) requires
  // a Suspense boundary around it for Next.js static prerendering -- without
  // this wrapper the production build fails at "Generating static pages"
  // with "useSearchParams() should be wrapped in a suspense boundary".
  return (
    <Suspense fallback={<main style={{ maxWidth: '1100px', width: '100%', margin: '0 auto', padding: '16px' }}><p style={{ color: '#9ca3af', textAlign: 'center', padding: '40px' }}>Loading...</p></main>}>
      <CollectionPageInner />
    </Suspense>
  )
}

function CollectionPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [trees, setTrees] = useState<any[]>([])
  const [overdueTreeNumbers, setOverdueTreeNumbers] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [speciesSearch, setSpeciesSearch] = useState('')
  const [speciesResults, setSpeciesResults] = useState<any[]>([])
  const [speciesLoading, setSpeciesLoading] = useState(false)
  const [selectedSpecies, setSelectedSpecies] = useState<any>(null)
  const [adding, setAdding] = useState(false)
  const searchRef = useRef<any>(null)

  // --- View state, seeded from the URL on first load so a link back to this
  // exact page (with query string) restores the same search/group/filters
  // instead of always resetting to defaults. Kept in sync back to the URL
  // below so any future link to this page (e.g. from the detail page's
  // "Back to Collection") carries the current view with it. ---
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [groupBy, setGroupBy] = useState<'species' | 'location' | 'number'>(
    () => (searchParams.get('group') as any) || 'number'
  )
  const [showFilters, setShowFilters] = useState(false)
  const [filterGenus, setFilterGenus] = useState(() => searchParams.get('genus') || '')
  const [filterOrigin, setFilterOrigin] = useState<'all' | 'native' | 'exotic'>(
    () => (searchParams.get('origin') as any) || 'all'
  )
  const [filterFrost, setFilterFrost] = useState<'all' | 'required'>(
    () => (searchParams.get('frost') as any) || 'all'
  )

  const [filterOverdue, setFilterOverdue] = useState<'all' | 'overdue'>(
    () => (searchParams.get('overdue') === '1' ? 'overdue' : 'all')
  )

  // Deceased trees stay in the collection but are hidden by default. The
  // "Deceased" filter below shows them (the URL carries deceased=1 so the view
  // is shareable like the other filters).
  const [showDeceased, setShowDeceased] = useState(() => searchParams.get('deceased') === '1')

  const [favouritesOnly, setFavouritesOnly] = useState(() => searchParams.get('fav') === '1')

  useEffect(() => { fetchTrees() }, [])

  // Keep the URL query string in sync with the current view so it's always
  // shareable/bookmarkable and so the detail page can send people back to
  // exactly this view rather than a blank default list.
  useEffect(() => {
    const qs = new URLSearchParams()
    if (search.trim()) qs.set('q', search.trim())
    if (groupBy !== 'number') qs.set('group', groupBy)
    if (filterGenus) qs.set('genus', filterGenus)
    if (filterOrigin !== 'all') qs.set('origin', filterOrigin)
    if (filterFrost !== 'all') qs.set('frost', filterFrost)
    if (filterOverdue !== 'all') qs.set('overdue', '1')
    if (showDeceased) qs.set('deceased', '1')
    if (favouritesOnly) qs.set('fav', '1')
    const query = qs.toString()
    router.replace(query ? `/collection?${query}` : '/collection', { scroll: false })
  }, [search, groupBy, filterGenus, filterOrigin, filterFrost, filterOverdue, showDeceased, favouritesOnly])

  useEffect(() => {
    if (!showAddModal) {
      setSpeciesSearch('')
      setSpeciesResults([])
      setSelectedSpecies(null)
    } else {
      setTimeout(() => searchRef.current?.focus(), 100)
    }
  }, [showAddModal])

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (speciesSearch.trim().length > 1) searchSpecies()
      else setSpeciesResults([])
    }, 300)
    return () => clearTimeout(timeout)
  }, [speciesSearch])

  async function searchSpecies() {
    setSpeciesLoading(true)
    const { data } = await supabase
      .from('species')
      .select('sp_no, species, common_name')
      .or(`species.ilike.%${speciesSearch}%,common_name.ilike.%${speciesSearch}%,species_genus.ilike.%${speciesSearch}%`)
      .order('species', { ascending: true })
      .limit(20)
    setSpeciesResults(data || [])
    setSpeciesLoading(false)
  }

  async function fetchTrees() {
    setLoading(true)
    const { data } = await readCollection({ active_or_deceased: '1', order: 'tree_number', asc: '0' })

    const rows = data || []
    const spNos = [...new Set(rows.map((t: any) => t.sp_no).filter(Boolean))]
    const variantSpNos = [...new Set(rows.map((t: any) => t.variant_sp_no).filter(Boolean))]
    let speciesMap: Record<number, any> = {}
    let variantMap: Record<number, any> = {}

    if (spNos.length > 0) {
      const { data: spData } = await supabase
        .from('species')
        .select('sp_no, species, common_name, species_genus, species_origin')
        .in('sp_no', spNos)
      ;(spData || []).forEach((s: any) => {
        speciesMap[s.sp_no] = s
      })
    }

    if (variantSpNos.length > 0) {
      const { data: varData } = await supabase
        .from('variants')
        .select('sp_no, variant_name, common_name, parent_sp_no')
        .in('sp_no', variantSpNos)
      ;(varData || []).forEach((v: any) => {
        variantMap[v.sp_no] = v
      })

      const parentSpNos = [...new Set(
        Object.values(variantMap).map((v: any) => v.parent_sp_no).filter(Boolean)
      )]
      const missingParents = parentSpNos.filter((id: any) => !speciesMap[id])
      if (missingParents.length > 0) {
        const { data: parentData } = await supabase
          .from('species')
          .select('sp_no, species, common_name, species_genus, species_origin')
          .in('sp_no', missingParents)
        ;(parentData || []).forEach((s: any) => { speciesMap[s.sp_no] = s })
      }
    }

    // Collect the "reference" sp_no (species itself, or the variant's parent) for every tree,
    // so we can pull frost data from regional_suitability in one batched query.
    const referenceSpNos = [...new Set(
      rows.map((t: any) => {
        if (t.variant_sp_no && variantMap[t.variant_sp_no]) {
          return variantMap[t.variant_sp_no].parent_sp_no
        }
        return t.sp_no
      }).filter(Boolean)
    )]

    let regionalMap: Record<number, any> = {}
    if (referenceSpNos.length > 0) {
      const { data: regionalData } = await supabase
        .from('regional_suitability')
        .select('sp_no, cold_risk, cold_suitability')
        .in('sp_no', referenceSpNos)
      ;(regionalData || []).forEach((r: any) => { regionalMap[r.sp_no] = r })
    }

    setTrees(rows.map((t: any) => {
      let speciesLabel = ''
      let genus = ''
      let origin = ''
      let referenceSpNo: number | null = null

      if (t.variant_sp_no && variantMap[t.variant_sp_no]) {
        const v = variantMap[t.variant_sp_no]
        speciesLabel = v.variant_name + (v.common_name && v.common_name !== 'Unknown' ? ' \u2014 ' + v.common_name : '')
        const parent = v.parent_sp_no ? speciesMap[v.parent_sp_no] : null
        genus = parent?.species_genus || ''
        origin = parent?.species_origin || ''
        referenceSpNo = v.parent_sp_no || null
      } else if (t.sp_no && speciesMap[t.sp_no]) {
        const s = speciesMap[t.sp_no]
        speciesLabel = s.species + (s.common_name && s.common_name !== 'Unknown' ? ' \u2014 ' + s.common_name : '')
        genus = s.species_genus || ''
        origin = s.species_origin || ''
        referenceSpNo = t.sp_no
      }

      const regional = referenceSpNo ? regionalMap[referenceSpNo] : null
      const frostProtectionRequired = !!(regional?.cold_risk || '').includes('Requires frost protection')

      return { ...t, speciesLabel, genus, origin, frostProtectionRequired }
    }))

    // Overdue flag now comes from care_schedule (pending events with a
    // due_date in the past) instead of the retired flat due-date columns.
    const { data: careData } = await supabase
      .from('care_schedule')
      .select('tree_number, due_date')
      .is('completed_date', null)
      .not('due_date', 'is', null)
      .lt('due_date', new Date().toISOString().slice(0, 10))
    setOverdueTreeNumbers(new Set((careData || []).map((c: any) => c.tree_number)))

    setLoading(false)
  }

  async function handleAddTree() {
    setAdding(true)
    const insertData: any = { display_name: selectedSpecies ? selectedSpecies.species : 'New Tree', in_collection: false }
    if (selectedSpecies) insertData.sp_no = selectedSpecies.sp_no
    const res = await fetch('/api/collection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(insertData),
    })
    const data = await res.json()
    setAdding(false)
    if (!res.ok) { alert('Error: ' + data.error); return }
    window.location.href = `/collection/${data.collection_id}`
  }

  async function updateLocation(collectionId: string, newLocation: string) {
    let finalLocation = newLocation
    if (newLocation === ADD_NEW) {
      const entered = window.prompt('New location name:')
      if (!entered || !entered.trim()) return
      finalLocation = entered.trim()
    }
    // Optimistic update -- reflect the change immediately in the list, no
    // reload, so it's fast to use while walking around the garden.
    setTrees(prev => prev.map(t => t.collection_id === collectionId ? { ...t, location: finalLocation || null } : t))
    // Routed through the service-role API route, not the anon `supabase` client directly --
    // the `collection` table's RLS has no anon UPDATE policy (session 13 lockdown), so a
    // direct anon write here silently affects 0 rows with no thrown error. That's why this
    // dropdown looked like it saved (optimistic UI update) but never actually persisted.
    const res = await fetch('/api/collection', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection_id: collectionId, location: finalLocation || null }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      alert('Could not save location: ' + (data?.error || res.statusText))
      fetchTrees() // revert to real state on failure
    }
  }

  // Merged "location notes" field -- repurposes the bench_position column
  // (previously near-unused, along with display_status which is no longer
  // surfaced) as a single free-text note for anything the location dropdown
  // doesn't capture, e.g. "back-left corner, on the brick ledge".
  async function updateLocationNotes(collectionId: string, notes: string) {
    setTrees(prev => prev.map(t => t.collection_id === collectionId ? { ...t, bench_position: notes || null } : t))
    // Same fix as updateLocation above -- routed through the service-role API route since
    // `collection` has no anon UPDATE policy.
    const res = await fetch('/api/collection', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection_id: collectionId, bench_position: notes || null }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      alert('Could not save location notes: ' + (data?.error || res.statusText))
      fetchTrees()
    }
  }

  const genusOptions = useMemo(() => {
    const set = new Set<string>()
    trees.forEach(t => { if (t.genus) set.add(t.genus) })
    return Array.from(set).sort()
  }, [trees])

  // Dynamic location dropdown options: whatever's already in real use across
  // the collection, plus the starter seeds, deduped and sorted. Grows on its
  // own as locations get added via the "+ Add new location..." option --
  // never needs a code change.
  const locationOptions = useMemo(() => {
    const set = new Set<string>(SEED_LOCATIONS)
    trees.forEach(t => { if (t.location) set.add(t.location) })
    return Array.from(set).sort()
  }, [trees])

  function isNative(origin: string) {
    return (origin || '').toLowerCase().includes('australia')
  }

  function isDeceased(t: any) {
    return ['Deceased', 'Dead'].includes(t.status) || ['Deceased', 'Dead'].includes(t.health_status) || t.location === 'Deceased'
  }

  const filtered = trees.filter(t => {
    if (!showDeceased && isDeceased(t)) return false
    if (favouritesOnly && !t.is_favourite) return false
    const matchesSearch = !search.trim() ||
      (t.display_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.tree_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.species || '').toLowerCase().includes(search.toLowerCase())

    const matchesGenus = !filterGenus || t.genus === filterGenus

    const matchesOrigin =
      filterOrigin === 'all' ||
      (filterOrigin === 'native' && isNative(t.origin)) ||
      (filterOrigin === 'exotic' && !isNative(t.origin))

    const matchesFrost = filterFrost === 'all' || (filterFrost === 'required' && t.frostProtectionRequired)

    const matchesOverdue = filterOverdue === 'all' || overdueTreeNumbers.has(t.tree_number)

    return matchesSearch && matchesGenus && matchesOrigin && matchesFrost && matchesOverdue
  })

  const activeFilterCount = (filterGenus ? 1 : 0) + (filterOrigin !== 'all' ? 1 : 0) + (filterFrost !== 'all' ? 1 : 0) + (filterOverdue !== 'all' ? 1 : 0) + (showDeceased ? 1 : 0) + (favouritesOnly ? 1 : 0)

  // Group the filtered list either by species (alphabetical, default) or by
  // physical location (for walking the garden with a specific area in mind).
  // "Unassigned" collects anything with no location set yet.
  const grouped = useMemo(() => {
    const groups: { key: string; trees: typeof filtered }[] = []
    if (groupBy === 'species') {
      const sorted = [...filtered].sort((a, b) => (a.speciesLabel || '').localeCompare(b.speciesLabel || ''))
      const map = new Map<string, typeof filtered>()
      sorted.forEach(t => {
        const key = t.speciesLabel || 'Unknown species'
        if (!map.has(key)) map.set(key, [])
        map.get(key)!.push(t)
      })
      map.forEach((trees, key) => groups.push({ key, trees }))
    } else if (groupBy === 'location') {
      const map = new Map<string, typeof filtered>()
      filtered.forEach(t => {
        const key = t.location || 'Unassigned'
        if (!map.has(key)) map.set(key, [])
        map.get(key)!.push(t)
      })
      const keys = Array.from(map.keys()).sort((a, b) => {
        if (a === 'Unassigned') return 1
        if (b === 'Unassigned') return -1
        return a.localeCompare(b)
      })
      keys.forEach(key => groups.push({ key, trees: map.get(key)! }))
    } else {
      // Flat list sorted by tree_number, matching the printed numerical
      // checklist -- no sub-grouping, just one ordered list. Trees with no
      // tree_number assigned sort to the end.
      const sorted = [...filtered].sort((a, b) => {
        if (a.tree_number == null) return 1
        if (b.tree_number == null) return -1
        return b.tree_number - a.tree_number
      })
      groups.push({ key: 'All trees, by collection number', trees: sorted })
    }
    return groups
  }, [filtered, groupBy])

  // Flat, in-order list of collection_ids across every group exactly as
  // currently displayed (respecting search/group/filters). Written to
  // sessionStorage so the detail page can walk Next/Previous through this
  // exact sequence, and so "Back to Collection" can return to this exact
  // view (URL includes the query string synced above).
  useEffect(() => {
    if (loading) return
    const ids = grouped.flatMap(g => g.trees.map((t: any) => t.collection_id))
    const qs = new URLSearchParams()
    if (search.trim()) qs.set('q', search.trim())
    if (groupBy !== 'number') qs.set('group', groupBy)
    if (filterGenus) qs.set('genus', filterGenus)
    if (filterOrigin !== 'all') qs.set('origin', filterOrigin)
    if (filterFrost !== 'all') qs.set('frost', filterFrost)
    if (filterOverdue !== 'all') qs.set('overdue', '1')
    if (showDeceased) qs.set('deceased', '1')
    if (favouritesOnly) qs.set('fav', '1')
    const query = qs.toString()
    const backUrl = query ? `/collection?${query}` : '/collection'
    try {
      sessionStorage.setItem('collectionNav', JSON.stringify({ ids, backUrl }))
    } catch (e) {
      // sessionStorage can throw in rare private-browsing edge cases -- Next/Previous
      // and Back just fall back to their defaults on the detail page if this fails.
    }
  }, [grouped, loading, search, groupBy, filterGenus, filterOrigin, filterFrost, filterOverdue, showDeceased, favouritesOnly])

  const healthColor: Record<string, string> = {
    'Excellent': '#16a34a', 'Good': '#65a30d', 'Stressed': '#d97706',
    'Recovering': '#9333ea', 'Critical': '#dc2626',
  }
  const statusColor: Record<string, string> = {
    'Developing': '#3b82f6', 'Roots': '#92400e', 'Trunk': '#b45309',
    'Branches': '#0d9488', 'Ramification': '#0891b2', 'Refining': '#8b5cf6',
    'Show Ready': '#16a34a', 'Maintenance': '#6b7280',
  }

  return (
    <main style={{ maxWidth: '1100px', width: '100%', margin: '0 auto', padding: '16px', boxSizing: 'border-box' }}>

      {/* Add Species Modal */}
      {showAddModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
        }}>
          <div style={{
            background: '#fff', borderRadius: '12px', padding: '24px',
            width: '100%', maxWidth: '480px', boxShadow: '0 8px 32px rgba(0,0,0,0.18)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: '700', margin: 0 }}>Add to Collection</h2>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#6b7280' }}>&#x2715;</button>
            </div>

            {!selectedSpecies ? (
              <>
                <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '12px' }}>Search for a species to add:</p>
                <input
                  ref={searchRef}
                  type="text"
                  placeholder="Search species or common name..."
                  value={speciesSearch}
                  onChange={e => setSpeciesSearch(e.target.value)}
                  style={{
                    width: '100%', border: '1px solid #e2e8f0', borderRadius: '8px',
                    padding: '10px 14px', fontSize: '14px', boxSizing: 'border-box', marginBottom: '8px'
                  }}
                />
                {speciesLoading && <p style={{ fontSize: '13px', color: '#9ca3af', textAlign: 'center', padding: '12px' }}>Searching...</p>}
                {!speciesLoading && speciesResults.length > 0 && (
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                    {speciesResults.map((s, i) => (
                      <button
                        key={s.sp_no}
                        onClick={() => setSelectedSpecies(s)}
                        style={{
                          width: '100%', textAlign: 'left', padding: '10px 14px',
                          background: 'none', border: 'none', cursor: 'pointer',
                          borderBottom: i < speciesResults.length - 1 ? '1px solid #f1f5f9' : 'none',
                        }}
                      >
                        <p style={{ fontSize: '14px', fontStyle: 'italic', fontWeight: '500', color: '#111827', margin: '0 0 2px' }}>{s.species}</p>
                        {s.common_name && s.common_name !== 'Unknown' && (
                          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>{s.common_name}</p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {!speciesLoading && speciesSearch.trim().length > 1 && speciesResults.length === 0 && (
                  <p style={{ fontSize: '13px', color: '#9ca3af', textAlign: 'center', padding: '12px' }}>No species found</p>
                )}
                <button
                  onClick={() => { setSelectedSpecies(null); handleAddTree() }}
                  style={{ marginTop: '16px', width: '100%', padding: '10px', background: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '13px', color: '#6b7280', cursor: 'pointer' }}
                >
                  Skip species &mdash; add blank tree
                </button>
              </>
            ) : (
              <>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '14px 16px', marginBottom: '16px' }}>
                  <p style={{ fontSize: '13px', color: '#6b7280', margin: '0 0 4px' }}>Selected species:</p>
                  <p style={{ fontSize: '16px', fontStyle: 'italic', fontWeight: '600', color: '#111827', margin: '0 0 2px' }}>{selectedSpecies.species}</p>
                  {selectedSpecies.common_name && selectedSpecies.common_name !== 'Unknown' && (
                    <p style={{ fontSize: '13px', color: '#6b7280', margin: 0 }}>{selectedSpecies.common_name}</p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => setSelectedSpecies(null)}
                    style={{ flex: 1, padding: '10px', background: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '14px', color: '#6b7280', cursor: 'pointer' }}
                  >
                    Back
                  </button>
                  <button
                    onClick={handleAddTree}
                    disabled={adding}
                    style={{ flex: 2, padding: '10px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}
                  >
                    {adding ? 'Adding...' : 'Add to Collection'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div>
          <a href="/" style={{ fontSize: '13px', color: '#6b7280', textDecoration: 'none' }}>&larr; Admin Home</a>
          <h1 style={{ fontSize: '24px', fontWeight: '700', margin: '4px 0 0' }}>My Bonsai Collection</h1>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          style={{ background: '#16a34a', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 16px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}
        >
          + Add Tree
        </button>
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
        <input
          type="text"
          placeholder="Search trees..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px', fontSize: '15px', boxSizing: 'border-box' }}
        />
        <button
          onClick={() => setShowFilters(v => !v)}
          style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            border: '1px solid ' + (activeFilterCount > 0 ? '#16a34a' : '#e2e8f0'),
            background: activeFilterCount > 0 ? '#f0fdf4' : '#fff',
            color: activeFilterCount > 0 ? '#16a34a' : '#374151',
            borderRadius: '8px', padding: '0 16px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap'
          }}
        >
          &#9881; Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>
      </div>

      {showFilters && (
        <div style={{
          background: '#f9fafb', border: '1px solid #e2e8f0', borderRadius: '10px',
          padding: '16px', marginBottom: '12px', display: 'flex', flexWrap: 'wrap', gap: '20px'
        }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#6b7280', marginBottom: '6px' }}>Genus</label>
            <select
              value={filterGenus}
              onChange={e => setFilterGenus(e.target.value)}
              style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px', fontSize: '13px', minWidth: '160px' }}
            >
              <option value="">All genera</option>
              {genusOptions.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#6b7280', marginBottom: '6px' }}>Origin</label>
            <div style={{ display: 'flex', gap: '6px' }}>
              {(['all', 'native', 'exotic'] as const).map(opt => (
                <button
                  key={opt}
                  onClick={() => setFilterOrigin(opt)}
                  style={{
                    border: '1px solid ' + (filterOrigin === opt ? '#16a34a' : '#e2e8f0'),
                    background: filterOrigin === opt ? '#16a34a' : '#fff',
                    color: filterOrigin === opt ? '#fff' : '#374151',
                    borderRadius: '6px', padding: '6px 12px', fontSize: '13px', cursor: 'pointer', textTransform: 'capitalize'
                  }}
                >
                  {opt === 'all' ? 'All' : opt === 'native' ? 'AU Native' : 'Exotic'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#6b7280', marginBottom: '6px' }}>Frost Protection</label>
            <div style={{ display: 'flex', gap: '6px' }}>
              {(['all', 'required'] as const).map(opt => (
                <button
                  key={opt}
                  onClick={() => setFilterFrost(opt)}
                  style={{
                    border: '1px solid ' + (filterFrost === opt ? '#16a34a' : '#e2e8f0'),
                    background: filterFrost === opt ? '#16a34a' : '#fff',
                    color: filterFrost === opt ? '#fff' : '#374151',
                    borderRadius: '6px', padding: '6px 12px', fontSize: '13px', cursor: 'pointer', textTransform: 'capitalize'
                  }}
                >
                  {opt === 'all' ? 'All' : 'Required'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#6b7280', marginBottom: '6px' }}>Care Tasks</label>
            <div style={{ display: 'flex', gap: '6px' }}>
              {(['all', 'overdue'] as const).map(opt => (
                <button
                  key={opt}
                  onClick={() => setFilterOverdue(opt)}
                  style={{
                    border: '1px solid ' + (filterOverdue === opt ? '#16a34a' : '#e2e8f0'),
                    background: filterOverdue === opt ? '#16a34a' : '#fff',
                    color: filterOverdue === opt ? '#fff' : '#374151',
                    borderRadius: '6px', padding: '6px 12px', fontSize: '13px', cursor: 'pointer'
                  }}
                >
                  {opt === 'all' ? 'All' : 'Overdue'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#6b7280', marginBottom: '6px' }}>Favourites</label>
            <div style={{ display: 'flex', gap: '6px' }}>
              {([false, true] as const).map(opt => (
                <button
                  key={String(opt)}
                  onClick={() => setFavouritesOnly(opt)}
                  style={{
                    border: '1px solid ' + (favouritesOnly === opt ? '#16a34a' : '#e2e8f0'),
                    background: favouritesOnly === opt ? '#16a34a' : '#fff',
                    color: favouritesOnly === opt ? '#fff' : '#374151',
                    borderRadius: '6px', padding: '6px 12px', fontSize: '13px', cursor: 'pointer'
                  }}
                >
                  {opt ? 'Favourites only' : 'All'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#6b7280', marginBottom: '6px' }}>Deceased trees</label>
            <div style={{ display: 'flex', gap: '6px' }}>
              {([false, true] as const).map(opt => (
                <button
                  key={String(opt)}
                  onClick={() => setShowDeceased(opt)}
                  style={{
                    border: '1px solid ' + (showDeceased === opt ? '#16a34a' : '#e2e8f0'),
                    background: showDeceased === opt ? '#16a34a' : '#fff',
                    color: showDeceased === opt ? '#fff' : '#374151',
                    borderRadius: '6px', padding: '6px 12px', fontSize: '13px', cursor: 'pointer'
                  }}
                >
                  {opt ? 'Show' : 'Hide'}
                </button>
              ))}
            </div>
          </div>

          {activeFilterCount > 0 && (
            <button
              onClick={() => { setFilterGenus(''); setFilterOrigin('all'); setFilterFrost('all'); setFilterOverdue('all'); setShowDeceased(false); setFavouritesOnly(false) }}
              style={{ alignSelf: 'flex-end', background: 'none', border: 'none', color: '#dc2626', fontSize: '13px', cursor: 'pointer', textDecoration: 'underline' }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
        <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>{filtered.length} tree{filtered.length !== 1 ? 's' : ''}</p>
        <div style={{ display: 'flex', gap: '6px', background: '#f1f5f9', borderRadius: '8px', padding: '3px' }}>
          {(['species', 'location', 'number'] as const).map(g => (
            <button
              key={g}
              onClick={() => setGroupBy(g)}
              style={{
                fontSize: '12.5px', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, border: 'none',
                background: groupBy === g ? '#fff' : 'transparent',
                color: groupBy === g ? '#374151' : '#6b7280',
                boxShadow: groupBy === g ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              By {g === 'species' ? 'Species' : g === 'location' ? 'Location' : 'Number'}
            </button>
          ))}
        </div>
      </div>

      {loading && <p style={{ color: '#9ca3af', textAlign: 'center', padding: '40px' }}>Loading...</p>}

      {!loading && grouped.map(group => (
        <div key={group.key} style={{ marginBottom: '20px' }}>
          <h2 style={{ fontSize: '14px', fontWeight: 700, color: '#374151', margin: '0 0 8px', paddingBottom: '4px', borderBottom: '1.5px solid #e2e8f0' }}>
            {group.key} <span style={{ fontWeight: 400, color: '#9ca3af' }}>({group.trees.length})</span>
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '10px' }}>
      {group.trees.map(t => {
        const overdue = overdueTreeNumbers.has(t.tree_number)
        return (
          <Link key={t.collection_id} href={`/collection/${t.collection_id}`} style={{ display: 'block', textDecoration: 'none', color: 'inherit', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'stretch' }}>
              {displayPhoto(t, t.image_url) ? (
                <img src={displayPhoto(t, t.image_url) as string} alt={t.display_name} style={{ width: '90px', height: '90px', objectFit: 'cover', flexShrink: 0 }} />
              ) : (
                <div style={{ width: '90px', height: '90px', background: '#f1f5f9', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px' }}>&#127807;</div>
              )}
              <div style={{ flex: 1, padding: '10px 12px 10px 0', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontWeight: '700', fontSize: '16px' }}>{t.display_name}</span>
                    {t.tree_number && <span style={{ fontSize: '12px', color: '#9ca3af', marginLeft: '8px' }}>#{t.tree_number}</span>}
                    {zoneLetter(t.watering_zone) && <span title={t.watering_zone} style={{ fontSize: '11px', fontWeight: 700, color: '#3f5228', background: '#f3f7ea', border: '1px solid #cdd9b4', borderRadius: '6px', padding: '1px 6px', marginLeft: '8px' }}>Zone {zoneLetter(t.watering_zone)}</span>}
                  </div>
                  {overdue && <span style={{ fontSize: '11px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '6px', padding: '2px 6px', flexShrink: 0 }}>&#9888; Overdue</span>}
                </div>
                {t.tree_name && <p style={{ fontSize: '13px', color: '#6b7280', margin: '2px 0', fontStyle: 'italic' }}>"{t.tree_name}"</p>}
                {t.speciesLabel && <p style={{ fontSize: '13px', color: '#374151', margin: '2px 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.speciesLabel}</p>}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px', alignItems: 'center' }}>
                  {t.status && <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '20px', background: (statusColor[t.status] || '#6b7280') + '22', color: statusColor[t.status] || '#6b7280' }}>{t.status}</span>}
                  {t.health_status && <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '20px', background: (healthColor[t.health_status] || '#6b7280') + '22', color: healthColor[t.health_status] || '#6b7280' }}>{t.health_status}</span>}
                  {t.frostProtectionRequired && <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '20px', background: '#eff6ff', color: '#2563eb' }}>&#10052; Frost Protection</span>}
                  {t.origin_tubestock_tag && <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '20px', background: '#f0fdf4', color: '#16a34a' }}>&#127793; {t.origin_tubestock_tag}</span>}
                  {t.is_favourite && <span style={{ fontSize: '12px' }}>&#10084;</span>}
                </div>
                {/* Location dropdown + notes -- stopPropagation AND preventDefault so interacting doesn't
                    trigger the card's own <Link> navigation to the detail page. stopPropagation alone
                    isn't enough: the browser's native anchor-click default action fires on any click
                    inside an <a>/<Link> regardless of React event propagation, so preventDefault is
                    required too (session 43/44 finding). */}
                <div onClick={e => { e.stopPropagation(); e.preventDefault() }} style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <select
                    value={t.location || ''}
                    onChange={e => updateLocation(t.collection_id, e.target.value)}
                    style={{
                      fontSize: '12px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #d1d5db',
                      background: t.location ? '#f0fdf4' : '#fff', color: t.location ? '#16a34a' : '#6b7280',
                      width: '100%', maxWidth: '220px',
                    }}
                  >
                    <option value="">— Set location —</option>
                    {locationOptions.map(loc => <option key={loc} value={loc}>{loc}</option>)}
                    <option value={ADD_NEW}>+ Add new location...</option>
                  </select>
                  <input
                    type="text"
                    defaultValue={t.bench_position || ''}
                    placeholder="Location notes (e.g. back-left corner)..."
                    onBlur={e => { if (e.target.value !== (t.bench_position || '')) updateLocationNotes(t.collection_id, e.target.value) }}
                    style={{
                      fontSize: '12px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0',
                      width: '100%', maxWidth: '220px', color: '#374151',
                    }}
                  />
                </div>
              </div>
            </div>
         </Link>
        )
      })}
      </div>
        </div>
      ))}
    </main>
  )
}