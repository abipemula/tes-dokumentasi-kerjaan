import { useState, useMemo } from 'react'
import {
  Hourglass,
  Plus,
  RefreshCw,
  Search,
  Loader,
} from 'lucide-react'
import ActivityCard from '../components/activity/ActivityCard'

/**
 * StockLogsPage (diganti menjadi Pengerjaan Berlangsung):
 * Menampilkan daftar pekerjaan dengan status 'ongoing' (sedang berlangsung).
 * Mode Admin dapat menambah, mengedit, menandai selesai (di pop-up detail), atau menghapus.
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

  const ongoingItems = useMemo(
    () =>
      items
        .filter((f) => f.status === 'ongoing')
        .sort((a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0)),
    [items],
  )

  const filteredItems = useMemo(() => {
    if (!search.trim()) return ongoingItems
    const q = search.toLowerCase()
    return ongoingItems.filter(
      (f) =>
        (f.name || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        (f.location || '').toLowerCase().includes(q) ||
        (f.duration || '').toLowerCase().includes(q) ||
        (f.workDate || '').toLowerCase().includes(q) ||
        (f.workTime || '').toLowerCase().includes(q),
    )
  }, [ongoingItems, search])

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

      <div className="adv-filter" style={{ marginTop: '20px' }}>
        <div className="adv-filter__search">
          <Search size={16} className="adv-filter__icon" />
          <input
            id="ongoing-search"
            name="search"
            type="search"
            placeholder="Cari pekerjaan berlangsung (lokasi, deskripsi, durasi, tanggal)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="adv-filter__input"
          />
        </div>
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
              {search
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

        {filteredItems.length > 0 && (
          <div className="drive-gallery-grid">
            {filteredItems.map((item) => (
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
