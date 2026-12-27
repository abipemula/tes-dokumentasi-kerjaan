import { useState, useMemo, useEffect } from 'react'
import {
  Images,
  ShieldCheck,
  Lock,
  Shuffle,
  Loader,
  Plus,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  FileSpreadsheet,
} from 'lucide-react'
import ActivityCard from '../components/activity/ActivityCard'
import ActivityFilterBar from '../components/activity/ActivityFilterBar'
import { extractMonthOptions, getMonthKey } from '../utils/activityHelpers'

const PAGE_SIZE = 12

const pickRandomPhotos = (list, count = 3) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, count)
}

/**
 * CatalogPage (Beranda — Tab Paling Kiri):
 * Menampilkan dokumentasi pengerjaan yang SUDAH SELESAI bergaya katalog olshop ringan,
 * lengkap dengan Highlight Acak 3 Foto, Etalase Kategori Alat, Filter Bulan, Pagination,
 * serta CRUD langsung saat Mode Admin aktif.
 */
export default function CatalogPage({
  items = [],
  folderName = 'Dokum Alat',
  loading = false,
  isAdmin = false,
  onRefresh,
  onNavigate,
  onSelectItem,
  onOpenCreate,
  onEditItem,
  onDeleteItem,
  onOpenReport,
}) {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [activeMonth, setActiveMonth] = useState('All')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [highlightIds, setHighlightIds] = useState([])

  const completedItems = useMemo(
    () =>
      items
        .filter((f) => f.status !== 'ongoing')
        .sort((a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0)),
    [items],
  )

  const monthOptions = useMemo(
    () => extractMonthOptions(completedItems),
    [completedItems],
  )

  const completedImages = useMemo(
    () =>
      completedItems.filter((f) => (f.mimeType || '').startsWith('image/')),
    [completedItems],
  )

  useEffect(() => {
    setHighlightIds((prev) => {
      const validPrev = prev.filter((id) =>
        completedImages.some((img) => img.id === id),
      )
      if (
        validPrev.length === Math.min(3, completedImages.length) &&
        validPrev.length > 0
      ) {
        return validPrev
      }
      return pickRandomPhotos(completedImages, 3).map((i) => i.id)
    })
  }, [completedImages])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [search, activeCategory, activeMonth])

  const highlights = useMemo(() => {
    const map = new Map(completedImages.map((img) => [img.id, img]))
    return highlightIds.map((id) => map.get(id)).filter(Boolean)
  }, [completedImages, highlightIds])

  const filteredCompleted = useMemo(() => {
    return completedItems.filter((f) => {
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
  }, [completedItems, activeCategory, activeMonth, search])

  const visibleItems = filteredCompleted.slice(0, visibleCount)
  const hasMore = filteredCompleted.length > visibleCount

  const handleReshuffle = () => {
    setHighlightIds(pickRandomPhotos(completedImages, 3).map((i) => i.id))
  }

  return (
    <>
      <section className="masthead">
        <div className="masthead-top-row">
          <div>
            <span className="status-source-badge">
              {isAdmin ? (
                <>
                  <ShieldCheck
                    size={13}
                    style={{ verticalAlign: 'middle', marginRight: '4px' }}
                  />
                  Mode Admin Aktif · {folderName}
                </>
              ) : (
                <>
                  <Lock
                    size={13}
                    style={{ verticalAlign: 'middle', marginRight: '4px' }}
                  />
                  Mode Pengunjung
                </>
              )}
            </span>
            <h1 className="display">Pengerjaan Selesai</h1>
            <p className="lede">
              Dokumentasi pekerjaan yang telah selesai dikerjakan. Klik kartu untuk melihat highlight rincian pengerjaan.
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
                <Plus size={15} /> Tambah Pengerjaan
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Highlight Acak 3 Foto */}
      {!loading && highlights.length > 0 && (
        <section style={{ marginTop: '22px' }}>
          <div className="list-head">
            <h2 className="highlight-heading">
              <Images size={19} /> Highlight Dokumentasi (Acak)
            </h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {completedImages.length > 3 && (
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={handleReshuffle}
                >
                  <Shuffle size={14} /> Acak Ulang
                </button>
              )}
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => onNavigate && onNavigate('Warehouse')}
              >
                Semua Galeri <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="beranda-highlight-grid">
            {highlights.map((item) => (
              <ActivityCard
                key={`hl-${item.id}`}
                item={item}
                isAdmin={isAdmin}
                onSelect={onSelectItem}
                onEdit={onEditItem}
                onDelete={onDeleteItem}
              />
            ))}
          </div>
        </section>
      )}

      {/* Filter Olshop + Daftar Pengerjaan Selesai */}
      <section style={{ marginTop: '26px' }}>
        <div className="list-head">
          <h2 className="highlight-heading">
            <CheckCircle2 size={18} /> Daftar Pengerjaan Selesai ({filteredCompleted.length})
          </h2>
          <span className="count">Terbaru → Terlama</span>
        </div>

        <ActivityFilterBar
          inputId="beranda-search"
          search={search}
          onSearch={setSearch}
          activeCategory={activeCategory}
          onCategory={setActiveCategory}
          monthOptions={monthOptions}
          activeMonth={activeMonth}
          onMonth={setActiveMonth}
        />

        {loading && completedItems.length === 0 && (
          <div className="state-box">
            <Loader size={26} className="spin" />
            <p>Memuat dokumentasi pengerjaan selesai…</p>
          </div>
        )}

        {!loading && filteredCompleted.length === 0 && (
          <div className="state-box">
            <Images size={34} stroke="var(--steel)" />
            <h3>
              {search || activeCategory !== 'All' || activeMonth !== 'All'
                ? 'Tidak ada pengerjaan selesai yang cocok dengan filter'
                : 'Belum ada dokumentasi pengerjaan selesai'}
            </h3>
            <p className="lede">
              {isAdmin
                ? 'Klik tombol "Tambah Pengerjaan" di atas untuk menambahkan dokumentasi baru.'
                : 'Dokumentasi pengerjaan yang selesai akan tampil di sini.'}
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
                  Muat Lebih Banyak ({filteredCompleted.length - visibleCount} tersisa)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}
