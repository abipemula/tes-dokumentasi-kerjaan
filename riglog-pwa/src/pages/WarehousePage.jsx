import { useState, useMemo, useEffect } from 'react'
import { Images, RefreshCw, Upload, Loader, FolderOpen, FileSpreadsheet } from 'lucide-react'
import ActivityCard from '../components/activity/ActivityCard'
import ActivityFilterBar from '../components/activity/ActivityFilterBar'
import { extractMonthOptions, getMonthKey } from '../utils/activityHelpers'

const PAGE_SIZE = 12

/**
 * WarehousePage (Galeri / Riwayat Dokumentasi):
 * Menampilkan arsip lengkap seluruh dokumentasi (Selesai & Berlangsung)
 * lengkap dengan filter status, etalase kategori alat, filter bulan, dan pagination ringan.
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
  onOpenReport,
}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'completed' | 'ongoing'
  const [activeCategory, setActiveCategory] = useState('All')
  const [activeMonth, setActiveMonth] = useState('All')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const counts = useMemo(() => {
    const ongoing = items.filter((i) => i.status === 'ongoing').length
    const completed = items.length - ongoing
    return { all: items.length, completed, ongoing }
  }, [items])

  const monthOptions = useMemo(() => extractMonthOptions(items), [items])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [search, statusFilter, activeCategory, activeMonth])

  const filteredFiles = useMemo(() => {
    const sorted = [...items].sort(
      (a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0),
    )

    return sorted.filter((f) => {
      if (statusFilter === 'ongoing' && f.status !== 'ongoing') return false
      if (statusFilter === 'completed' && f.status === 'ongoing') return false
      if (
        activeCategory !== 'All' &&
        (f.equipmentCategory || 'Lainnya').toLowerCase() !==
          activeCategory.toLowerCase()
      ) {
        return false
      }
      if (activeMonth !== 'All' && getMonthKey(f.workDate) !== activeMonth) {
        return false
      }
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          (f.name || '').toLowerCase().includes(q) ||
          (f.description || '').toLowerCase().includes(q) ||
          (f.location || '').toLowerCase().includes(q) ||
          (f.duration || '').toLowerCase().includes(q) ||
          (f.equipmentCategory || '').toLowerCase().includes(q) ||
          (f.workDate || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [items, statusFilter, activeCategory, activeMonth, search])

  const visibleItems = filteredFiles.slice(0, visibleCount)
  const hasMore = filteredFiles.length > visibleCount

  return (
    <div className="warehouse-page">
      <section className="masthead">
        <div className="masthead-top-row">
          <div>
            {isAdmin && (
              <span className="status-source-badge">
                <FolderOpen
                  size={13}
                  style={{ verticalAlign: 'middle', marginRight: '5px' }}
                />
                Google Drive: {folderName}
              </span>
            )}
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

            {onOpenReport && (
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={onOpenReport}
              >
                <FileSpreadsheet size={15} /> Rekap / Print
              </button>
            )}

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

        {/* Status Filter Pills */}
        <div className="adv-filter__pills" style={{ marginTop: '14px' }}>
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
      </section>

      {/* Search + Bulan + Etalase Kategori Alat */}
      <div style={{ marginTop: '18px' }}>
        <ActivityFilterBar
          inputId="drive-gallery-search"
          search={search}
          onSearch={setSearch}
          activeCategory={activeCategory}
          onCategory={setActiveCategory}
          monthOptions={monthOptions}
          activeMonth={activeMonth}
          onMonth={setActiveMonth}
        />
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
            <p>Mengambil riwayat dokumentasi…</p>
          </div>
        )}

        {!loading && filteredFiles.length === 0 && (
          <div className="state-box">
            <Images size={36} stroke="var(--steel)" />
            <h3>
              {search ||
              statusFilter !== 'all' ||
              activeCategory !== 'All' ||
              activeMonth !== 'All'
                ? 'Tidak ada dokumentasi yang cocok dengan filter'
                : 'Belum ada dokumentasi tersimpan'}
            </h3>
            <p className="lede">
              {isAdmin
                ? 'Klik tombol "Tambah Dokumentasi" untuk mengunggah foto beserta rincian pengerjaannya.'
                : 'Belum ada foto dokumentasi yang tersimpan.'}
            </p>
          </div>
        )}

        {visibleItems.length > 0 && (
          <>
            <div className="drive-gallery-grid">
              {visibleItems.map((item) => (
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

            {hasMore && (
              <div className="olshop-load-more-wrap">
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  Muat Lebih Banyak ({filteredFiles.length - visibleCount} tersisa)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
