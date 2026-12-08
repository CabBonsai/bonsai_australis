'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { uploadPhoto } from '@/lib/uploadPhoto'

const inputClass = "w-full border rounded px-4 py-3 text-base min-h-[48px]"

type ShopItem = {
  id: string
  title: string
  description: string | null
  price: number | null
  category: string | null
  photo_1: string | null
  photo_2: string | null
  photo_3: string | null
  status: 'available' | 'reserved' | 'sold'
  is_published: boolean
  sort_order: number
}

export default function ShopAdmin() {
  const [items, setItems] = useState<ShopItem[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)

  useEffect(() => { fetchItems() }, [])

  async function fetchItems() {
    setLoading(true)
    const res = await fetch('/api/shop-items')
    const data = res.ok ? await res.json() : []
    setItems(data || [])
    setLoading(false)
  }

  if (loading) return <main className="max-w-2xl mx-auto p-4"><p>Loading...</p></main>

  if (editingId !== null) {
    const item = editingId === 'new' ? null : items.find(i => i.id === editingId) || null
    return <ShopEditor item={item} onDone={() => { setEditingId(null); fetchItems() }} />
  }

  return (
    <main className="max-w-2xl mx-auto p-4">
      <Link href="/" style={{ display: 'inline-block', fontSize: 14, color: '#6b7280', marginBottom: 16, textDecoration: 'none' }}>
        &larr; Dashboard
      </Link>
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-xl font-semibold">Shop</h1>
        <button onClick={() => setEditingId('new')} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">+ New Item</button>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        Non-collection items (pots, soil, tools, tubestock…) are added here. Collection trees appear on the shop
        automatically when you tick <b>For sale</b> on the tree (set a sale price and customer-facing wording too).
      </p>
      <div className="space-y-2">
        {items.map(item => (
          <button
            key={item.id}
            onClick={() => setEditingId(item.id)}
            className="w-full flex justify-between items-center border rounded-lg p-3 text-left"
          >
            <div>
              <p className="font-medium text-sm">{item.title}</p>
              <p className="text-xs text-gray-400">
                {item.price != null ? `$${Number(item.price).toFixed(2)}` : 'Price on request'}
                {item.category ? ` · ${item.category}` : ''} · {item.status}
              </p>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full ${item.is_published ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
              {item.is_published ? 'Published' : 'Draft'}
            </span>
          </button>
        ))}
        {items.length === 0 && <p className="text-sm text-gray-400">No items yet.</p>}
      </div>
    </main>
  )
}

function ShopEditor({ item, onDone }: { item: ShopItem | null, onDone: () => void }) {
  const [title, setTitle] = useState(item?.title || '')
  const [description, setDescription] = useState(item?.description || '')
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : '')
  const [category, setCategory] = useState(item?.category || '')
  const [photos, setPhotos] = useState<string[]>([item?.photo_1 || '', item?.photo_2 || '', item?.photo_3 || ''])
  const [status, setStatus] = useState<ShopItem['status']>(item?.status || 'available')
  const [isPublished, setIsPublished] = useState(item?.is_published ?? false)
  const [sortOrder, setSortOrder] = useState(String(item?.sort_order ?? 0))
  const [saving, setSaving] = useState(false)
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null)

  async function handleUpload(idx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingIdx(idx)
    try {
      const url = await uploadPhoto(file, 'tree-photos', 'shop/')
      setPhotos(p => p.map((v, i) => (i === idx ? url : v)))
    } catch (err: any) {
      alert('Upload failed: ' + err.message)
    } finally {
      setUploadingIdx(null)
      e.target.value = ''
    }
  }

  async function handleSave() {
    if (!title.trim()) { alert('Title is required.'); return }
    const priceNum = price.trim() === '' ? null : Number(price)
    if (priceNum !== null && (Number.isNaN(priceNum) || priceNum < 0)) { alert('Price must be a number.'); return }
    setSaving(true)
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      price: priceNum,
      category: category.trim() || null,
      photo_1: photos[0] || null,
      photo_2: photos[1] || null,
      photo_3: photos[2] || null,
      status,
      is_published: isPublished,
      sort_order: Number(sortOrder) || 0,
    }
    const res = await fetch('/api/shop-items', {
      method: item ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item ? { id: item.id, ...payload } : payload),
    })
    setSaving(false)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      alert('Save failed: ' + (data.error || res.status))
      return
    }
    onDone()
  }

  async function handleDelete() {
    if (!item) return
    if (!confirm('Delete this shop item permanently?')) return
    const res = await fetch(`/api/shop-items?id=${item.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      alert('Delete failed: ' + (data.error || res.status))
      return
    }
    onDone()
  }

  return (
    <main className="max-w-2xl mx-auto p-4">
      <button onClick={onDone} className="text-sm text-gray-500 mb-4">&larr; Back to list</button>
      <h1 className="text-xl font-semibold mb-4">{item ? 'Edit Item' : 'New Item'}</h1>

      <label className="block text-sm mb-3">
        <span className="text-gray-500 block mb-1">Title</span>
        <input type="text" value={title} onChange={e => setTitle(e.target.value)} className={inputClass} />
      </label>

      <label className="block text-sm mb-3">
        <span className="text-gray-500 block mb-1">Description</span>
        <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} className={inputClass} />
      </label>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="block text-sm">
          <span className="text-gray-500 block mb-1">Price ($, blank = price on request)</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} className={inputClass} />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500 block mb-1">Category (e.g. Pots, Tubestock)</span>
          <input type="text" value={category} onChange={e => setCategory(e.target.value)} className={inputClass} />
        </label>
      </div>

      <div className="mb-3">
        <span className="text-gray-500 block mb-2 text-sm">Photos (first is the main photo)</span>
        <div className="grid grid-cols-3 gap-2">
          {photos.map((url, idx) => (
            <div key={idx} className="text-center">
              {url ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="w-full h-24 object-cover rounded border mb-1" />
                  <button type="button" onClick={() => setPhotos(p => p.map((v, i) => (i === idx ? '' : v)))} className="text-red-500 text-xs">✕ Remove</button>
                </>
              ) : (
                <label className="flex items-center justify-center h-24 bg-gray-100 border rounded text-xs cursor-pointer">
                  {uploadingIdx === idx ? 'Uploading...' : '📷 Add'}
                  <input type="file" accept="image/*" onChange={e => handleUpload(idx, e)} className="hidden" disabled={uploadingIdx !== null} />
                </label>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="block text-sm">
          <span className="text-gray-500 block mb-1">Status</span>
          <select value={status} onChange={e => setStatus(e.target.value as ShopItem['status'])} className={inputClass}>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="sold">Sold</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-500 block mb-1">Sort order (lower = first)</span>
          <input type="number" value={sortOrder} onChange={e => setSortOrder(e.target.value)} className={inputClass} />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm mb-6">
        <input type="checkbox" checked={isPublished} onChange={e => setIsPublished(e.target.checked)} />
        Published (visible on public shop)
      </label>

      <button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white px-6 py-4 rounded-lg font-semibold w-full text-lg disabled:opacity-50 mb-3">
        {saving ? 'Saving...' : 'Save'}
      </button>

      {item && (
        <button onClick={handleDelete} className="text-red-500 text-sm w-full text-center">Delete this item</button>
      )}
    </main>
  )
}
