import { useState, useMemo } from 'react'
import {
  Images,
  RefreshCw,
  Upload,
  Loader,
  Search,
  FolderOpen,
} from 'lucide-react'
import ActivityCard from '../components/activity/ActivityCard'

/**
 * WarehousePage (diganti menjadi Galeri / Riwayat Dokumentasi):
 * Menampilkan seluruh riwayat dokumentasi foto (Selesai + Berlangsung) dari Google Drive
 * dengan filter cepat status, pencarian, urutan terbaru -> terlama, dan CRUD Mode Admin.
 */
export default function WarehousePage({
  items = [],
  folderName = 'Dokum Alat',
  loading = false,
  isAdmin = false,
  onRefresh,
  onSelectItem,
  onOpenCreate,
  onEditItem,
  onDeleteItem,
}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'completed' | 'ongoing'

  const counts = useMemo(() => {
    const ongoing = items.filter((i) => i.status === 'ongoing').length
    const completed = items.length - ongoing
    return { all: items.length, completed, ongoing }
  }, [items])

  const filteredFiles = useMemo(() => {
    const sorted = [...items].sort(
      (a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0),
    )

    const byStatus =
      statusFilter === 'all'
        ? sorted
        : sorted.filter((f) =>
            statusFilter === 'ongoing'
              ? f.status === 'ongoing'
              : f.status !== 'ongoing',
          )

    if (!search.trim()) return byStatus
    const q = search.toLowerCase()
    return byStatus.filter(
      (f) =>
        (f.name || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        (f.location || '').toLowerCase().includes(q) ||
        (f.duration || '').toLowerCase().includes(q) ||
        (f.workDate || '').toLowerCase().includes(q) ||
        (f.workTime || '').toLowerCase().includes(q),
    )
  }, [items, statusFilter, search])

  return (
    <div className="warehouse-page">
      <section className="masthead">
        <div className="masthead-top-row">
          <div>
            <span className="status-source-badge">
              <FolderOpen
                size={13}
                style={{ verticalAlign: 'middle', marginRight: '5px' }}
              />
              Google Drive: {folderName}
            </span>
            <h1 className="display">Galeri &amp; Riwayat Dokumentasi</h1>
            <p className="lede">
              Arsip lengkap seluruh dokumentasi pengerjaan (Selesai &amp; Berlangsung), diurutkan dari terbaru ke terlama.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={onRefresh}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Muat Ulang
            </button>

            {isAdmin && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onOpenCreate && onOpenCreate('completed')}
              >
                <Upload size={15} /> Tambah Dokumentasi
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Search & Filter Status */}
      <div className="adv-filter" style={{ marginTop: '20px' }}>
        <div className="adv-filter__search">
          <Search size={16} className="adv-filter__icon" />
          <input
            id="drive-gallery-search"
            name="search"
            type="search"
            placeholder="Cari lokasi, deskripsi, durasi, tanggal, jam, atau nama file…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="adv-filter__input"
          />
        </div>

        <div className="adv-filter__pills">
          {[
            { id: 'all', label: `Semua (${counts.all})` },
            { id: 'completed', label: `Selesai (${counts.completed})` },
            { id: 'ongoing', label: `Berlangsung (${counts.ongoing})` },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              className={`pill${statusFilter === pill.id ? ' pill--active' : ''}`}
              onClick={() => setStatusFilter(pill.id)}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Galeri */}
      <section style={{ marginTop: '18px' }}>
        <div className="list-head">
          <h2 className="highlight-heading">
            <Images size={18} /> Riwayat Dokumentasi ({filteredFiles.length})
          </h2>
          <span className="count">Urutan: Terbaru → Terlama</span>
        </div>

        {loading && items.length === 0 && (
          <div className="state-box">
            <Loader size={28} className="spin" />
            <p>Mengambil riwayat dokumentasi dari Google Drive “{folderName}”…</p>
          </div>
        )}

        {!loading && filteredFiles.length === 0 && (
          <div className="state-box">
            <Images size={36} stroke="var(--steel)" />
            <h3>
              {search || statusFilter !== 'all'
                ? 'Tidak ada dokumentasi yang cocok dengan filter'
                : `Folder "${folderName}" masih kosong`}
            </h3>
            <p className="lede">
              {isAdmin
                ? 'Klik tombol "Tambah Dokumentasi" untuk mengunggah foto beserta rincian pengerjaannya.'
                : 'Belum ada foto dokumentasi yang tersimpan.'}
            </p>
          </div>
        )}

        {filteredFiles.length > 0 && (
          <div className="drive-gallery-grid">
            {filteredFiles.map((item) => (
              <ActivityCard
                key={item.id}
                item={item}
                isAdmin={isAdmin}
                onSelect={onSelectItem}
                onEdit={onEditItem}
                onDelete={onDeleteItem}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
