'use client'

// Dashboard navigation: grouped tiles with a quick filter, replacing the old
// flat row of ~28 coloured buttons. Every destination is unchanged; this only
// changes how the links are laid out.

import { useState } from 'react'
import Link from 'next/link'

type Tile = { label: string; href: string; desc: string; keywords?: string; badge?: string; external?: boolean }
type Group = { title: string; tiles: Tile[] }

const c = {
  olive: '#3f5228',
  oliveSoft: '#55702a',
  ink: '#2e2510',
  muted: '#7a6a3a',
  line: '#e0d3a8',
  card: '#fffdf6',
  wash: '#f6f1e0',
  amber: '#b45309',
}

export default function DashboardNav({ overdueCount, promisingCount, loading }: { overdueCount: number; promisingCount: number; loading: boolean }) {
  const [q, setQ] = useState('')

  const groups: Group[] = [
    {
      title: 'Today',
      tiles: [
        { label: 'Reminders', href: '/reminders', desc: 'Dated reminders', keywords: 'todo alerts' },
        { label: 'Overdue', href: '/overdue', desc: 'Tasks past their date', badge: !loading && overdueCount > 0 ? String(overdueCount) : undefined },
        { label: 'Seasonal Tasks', href: '/seasonal-tasks', desc: 'What to do this season' },
      ],
    },
    {
      title: 'My Collection',
      tiles: [
        { label: 'My Collection', href: '/collection', desc: 'Your trees', keywords: 'trees bonsai' },
        { label: 'Tubestock', href: '/tubestock-collection', desc: 'Every young plant, by location', keywords: 'seedlings pods research' },
        { label: 'Old Tubestock Records', href: '/tubestock-admin', desc: 'Earlier batch list' },
        { label: 'Research Projects', href: '/research-projects', desc: 'Research pods and journals', keywords: 'pods' },
        { label: 'Placement Plotter', href: '/placement-plotter', desc: 'Where trees sit' },
        { label: 'Watering Zones', href: '/watering-zones', desc: 'Water and misting plan' },
        { label: 'Fertiliser Walk', href: '/fertiliser-walk', desc: 'Feeding round', keywords: 'feed' },
        { label: 'Soil Mixes', href: '/soil-mixes', desc: 'Your potting mixes' },
        { label: 'Soil Mix Builder', href: '/soil-mix-builder', desc: 'Build mixes; visitor mixes', keywords: 'community' },
        { label: 'Bonsai-Elite Candidates', href: '/elite-candidates', desc: 'Top prospects', badge: !loading && promisingCount > 0 ? String(promisingCount) : undefined },
      ],
    },
    {
      title: 'Species & Research',
      tiles: [
        { label: 'Species Database', href: '/species', desc: 'Search every species', keywords: 'cultivar variant search' },
        { label: '+ New Species', href: '/species/new', desc: 'Add a species' },
        { label: 'Genus Browser', href: '/genus-browser', desc: 'Browse by genus' },
        { label: 'Research Search', href: '/research-search', desc: 'Search research notes' },
        { label: 'Review Queue', href: '/review', desc: 'Names to check' },
        { label: 'Core Target', href: '/core-target', desc: 'Species to launch with', keywords: 'publish sell launch 300 500 progress' },
        { label: 'Data Gaps', href: '/data-gaps', desc: 'Species still to research' },
        { label: 'Bulk Edit', href: '/bulk-edit', desc: 'Edit many at once' },
        { label: 'Wishlist', href: '/wishlist', desc: 'Species you want' },
        { label: 'Grower Notes', href: '/grower-notes', desc: 'Technique notes' },
        { label: 'Grower Verdicts', href: '/grower-verdicts', desc: 'Suitable or not, with reasons', keywords: 'suitable not suitable bonus issue observations comments' },
      ],
    },
    {
      title: 'Publishing & Shop',
      tiles: [
        { label: 'Shop', href: '/shop-admin', desc: 'Items for sale', keywords: 'sell' },
        { label: 'Booklet Studio', href: '/booklets', desc: 'Species booklets', keywords: 'pdf' },
        { label: 'Downloads Admin', href: '/downloads-admin', desc: 'Free downloads' },
        { label: 'Blog Admin', href: '/blog-admin', desc: 'Blog posts' },
        { label: 'Gallery Admin', href: '/gallery-admin', desc: 'Public gallery' },
        { label: 'Species of the Week', href: '/species-of-the-week', desc: 'Weekly feature' },
        { label: 'Community Submissions', href: '/community-submissions', desc: 'From website visitors' },
        { label: 'Image Manager', href: '/image-manager', desc: 'Photos' },
        { label: 'Care Sheet Settings', href: '/care-sheet-settings', desc: 'Care sheet options' },
        { label: 'Site Analytics', href: 'https://vercel.com/dashboard', desc: 'Visitors (opens Vercel)', keywords: 'vercel visitors traffic stats', external: true },
      ],
    },
  ]

  const term = q.trim().toLowerCase()
  const visible = groups
    .map(g => ({
      ...g,
      tiles: term ? g.tiles.filter(t => `${t.label} ${t.desc} ${t.keywords ?? ''}`.toLowerCase().includes(term)) : g.tiles,
    }))
    .filter(g => g.tiles.length > 0)

  return (
    <div style={{ marginBottom: '28px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
        <div>
          <h1 style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '28px', fontWeight: 600, color: c.ink, margin: 0, letterSpacing: '-0.01em' }}>
            Bonsai Australis
          </h1>
          <p style={{ fontSize: '13px', color: c.muted, margin: '2px 0 0' }}>Care Dashboard</p>
        </div>
        <button
          onClick={async () => { await fetch('/api/logout', { method: 'POST' }); window.location.href = '/login' }}
          style={{ fontSize: '13px', background: 'transparent', color: c.muted, padding: '7px 14px', borderRadius: '999px', border: `1px solid ${c.line}`, cursor: 'pointer' }}
        >
          Log out
        </button>
      </div>

      <input
        type="search"
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Find a page, e.g. soil, shop, reminders"
        aria-label="Find a dashboard page"
        style={{ width: '100%', boxSizing: 'border-box', fontSize: '16px', padding: '12px 16px', borderRadius: '12px', border: `1px solid ${c.line}`, background: '#fff', color: c.ink, marginBottom: '18px', outline: 'none' }}
      />

      {visible.length === 0 && <p style={{ fontSize: '14px', color: c.muted }}>No page matches &ldquo;{q}&rdquo;.</p>}

      {visible.map(g => (
        <section key={g.title} style={{ marginBottom: '20px' }}>
          <h2 style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: c.oliveSoft, margin: '0 0 8px', paddingBottom: '6px', borderBottom: `1px solid ${c.line}` }}>
            {g.title}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
            {g.tiles.map(t => (
              <Link
                key={t.href}
                href={t.href}
                {...(t.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                style={{ position: 'relative', display: 'block', textDecoration: 'none', background: c.card, border: `1px solid ${c.line}`, borderRadius: '12px', padding: '12px 14px', boxShadow: '0 1px 2px rgba(46,37,16,0.04)' }}
              >
                <span style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: c.ink, lineHeight: 1.25 }}>{t.label}</span>
                <span style={{ display: 'block', fontSize: '12px', color: c.muted, marginTop: '3px', lineHeight: 1.3 }}>{t.desc}</span>
                {t.badge && (
                  <span style={{ position: 'absolute', top: 10, right: 10, background: c.amber, color: '#fff', fontSize: '11px', fontWeight: 700, borderRadius: '999px', padding: '1px 7px' }}>{t.badge}</span>
                )}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
