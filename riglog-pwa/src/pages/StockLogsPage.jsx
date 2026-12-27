import { useState, useMemo, useEffect } from 'react'
import { Hourglass, Plus, RefreshCw, Loader } from 'lucide-react'
import ActivityCard from '../components/activity/ActivityCard'
import ActivityFilterBar from '../components/activity/ActivityFilterBar'
import { extractMonthOptions, getMonthKey } from '../utils/activityHelpers'

const PAGE_SIZE = 12

/**
 * StockLogsPage (Pengerjaan Berlangsung):
 * Menampilkan daftar pekerjaan status 'ongoing' lengkap dengan filter alat, filter bulan,
 * pagination ringan, dan CRUD Mode Admin.
 */
export default function StockLogsPage({
  items = [],
  loading = false,
  isAdmin = false,
  onRefresh,
  onSelectItem,
  onOpenCreate,
  onEditItem,
  onDeleteItem,
}) {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [activeMonth, setActiveMonth] = useState('All')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const ongoingItems = useMemo(
    () =>
      items
        .filter((f) => f.status === 'ongoing')
        .sort((a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0)),
    [items],
  )

  const monthOptions = useMemo(
    () => extractMonthOptions(ongoingItems),
    [ongoingItems],
  )

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [search, activeCategory, activeMonth])

  const filteredItems = useMemo(() => {
    return ongoingItems.filter((f) => {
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
  }, [ongoingItems, activeCategory, activeMonth, search])

  const visibleItems = filteredItems.slice(0, visibleCount)
  const hasMore = filteredItems.length > visibleCount

  return (
    <div className="logs-page">
      <section className="masthead">
        <div className="masthead-top-row">
          <div>
            <span className="status-source-badge">
              <Hourglass
                size={13}
                style={{ verticalAlign: 'middle', marginRight: '5px' }}
              />
              Aktif di Lapangan ({ongoingItems.length})
            </span>
            <h1 className="display">Pengerjaan Berlangsung</h1>
            <p className="lede">
              Daftar pekerjaan yang masih sedang dikerjakan. Klik kartu untuk melihat detail lengkap atau menandainya selesai.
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
                onClick={() => onOpenCreate && onOpenCreate('ongoing')}
              >
                <Plus size={15} /> Tambah Berlangsung
              </button>
            )}
          </div>
        </div>
      </section>

      <div style={{ marginTop: '20px' }}>
        <ActivityFilterBar
          inputId="ongoing-search"
          placeholder="Cari pekerjaan berlangsung (lokasi, deskripsi, alat, durasi)…"
          search={search}
          onSearch={setSearch}
          activeCategory={activeCategory}
          onCategory={setActiveCategory}
          monthOptions={monthOptions}
          activeMonth={activeMonth}
          onMonth={setActiveMonth}
        />
      </div>

      <section style={{ marginTop: '18px' }}>
        <div className="list-head">
          <h2 className="highlight-heading">
            <Hourglass size={18} /> Sedang Dikerjakan ({filteredItems.length})
          </h2>
          <span className="count">Terbaru → Terlama</span>
        </div>

        {loading && ongoingItems.length === 0 && (
          <div className="state-box">
            <Loader size={28} className="spin" />
            <p>Memuat daftar pengerjaan berlangsung…</p>
          </div>
        )}

        {!loading && filteredItems.length === 0 && (
          <div className="state-box">
            <Hourglass size={36} stroke="var(--steel)" />
            <h3>
              {search || activeCategory !== 'All' || activeMonth !== 'All'
                ? 'Tidak ada pengerjaan berlangsung yang cocok'
                : 'Belum ada pengerjaan berlangsung'}
            </h3>
            <p className="lede">
              {isAdmin
                ? 'Klik "Tambah Berlangsung" untuk mencatat pekerjaan yang sedang berjalan di lapangan.'
                : 'Semua pekerjaan saat ini sudah selesai atau belum ada data baru.'}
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
                  Muat Lebih Banyak ({filteredItems.length - visibleCount} tersisa)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
