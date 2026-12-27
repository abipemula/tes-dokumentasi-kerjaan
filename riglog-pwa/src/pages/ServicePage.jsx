import { useState, useMemo, useRef } from 'react'
import {
  Wrench,
  Plus,
  RefreshCw,
  Search,
  Calendar,
  Wallet,
  MapPin,
  User,
  CheckCircle2,
  Hourglass,
  Pencil,
  Trash2,
  X,
  Save,
  Loader,
  ImagePlus,
  FileSpreadsheet,
  Lock,
} from 'lucide-react'
import {
  EQUIPMENT_CATEGORIES,
  getTodayISO,
  formatWorkDate,
  formatRupiah,
  extractMonthOptions,
  getMonthKey,
  formatMonthKeyLabel,
} from '../utils/activityHelpers'
import uploadService from '../services/uploadService'
import ConfirmModal from '../components/modals/ConfirmModal'

/**
 * ServicePage — Halaman Khusus Mode Admin untuk Pencatatan Servis Alat Berat.
 * Mencatat bagian apa yang diservis & biaya servis (tanpa estimasi waktu/durasi).
 */
export default function ServicePage({
  isAdmin = false,
  services = [],
  loading = false,
  onRefresh,
  onCreateService,
  onUpdateService,
  onDeleteService,
  onOpenReport,
}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [activeMonth, setActiveMonth] = useState('All')

  // Modal Form Create / Edit Servis
  const [modalOpen, setModalOpen] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [serviceDate, setServiceDate] = useState(getTodayISO)
  const [equipmentName, setEquipmentName] = useState('')
  const [servicedPart, setServicedPart] = useState('')
  const [cost, setCost] = useState('')
  const [location, setLocation] = useState('')
  const [technician, setTechnician] = useState('')
  const [status, setStatus] = useState('ongoing')
  const [notes, setNotes] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [previewImg, setPreviewImg] = useState(null)
  const fileInputRef = useRef(null)

  const monthOptions = useMemo(() => extractMonthOptions(services), [services])

  const filtered = useMemo(() => {
    return services.filter((s) => {
      if (statusFilter === 'ongoing' && s.status !== 'ongoing') return false
      if (statusFilter === 'completed' && s.status !== 'completed') return false
      if (activeMonth !== 'All' && getMonthKey(s.serviceDate) !== activeMonth) {
        return false
      }
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          (s.equipmentName || '').toLowerCase().includes(q) ||
          (s.servicedPart || '').toLowerCase().includes(q) ||
          (s.location || '').toLowerCase().includes(q) ||
          (s.technician || '').toLowerCase().includes(q) ||
          (s.notes || '').toLowerCase().includes(q) ||
          (s.serviceDate || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [services, statusFilter, activeMonth, search])

  const stats = useMemo(() => {
    const ongoingCount = services.filter((s) => s.status === 'ongoing').length
    const completedCount = services.length - ongoingCount
    const totalCost = filtered.reduce((acc, s) => acc + Number(s.cost || 0), 0)
    return {
      total: services.length,
      ongoingCount,
      completedCount,
      totalCost,
    }
  }, [services, filtered])

  if (!isAdmin) {
    return (
      <div className="state-box" style={{ marginTop: '24px' }}>
        <Lock size={34} stroke="var(--accent)" />
        <h3>Khusus Mode Admin</h3>
        <p className="lede">
          Halaman pencatatan servis alat &amp; biaya hanya dapat diakses oleh Admin.
        </p>
      </div>
    )
  }

  const openCreateModal = () => {
    setEditItem(null)
    setServiceDate(getTodayISO())
    setEquipmentName('')
    setServicedPart('')
    setCost('')
    setLocation('')
    setTechnician('')
    setStatus('ongoing')
    setNotes('')
    setPhotoFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    setModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditItem(item)
    setServiceDate(item.serviceDate || getTodayISO())
    setEquipmentName(item.equipmentName || '')
    setServicedPart(item.servicedPart || '')
    setCost(item.cost ? String(item.cost) : '')
    setLocation(item.location || '')
    setTechnician(item.technician || '')
    setStatus(item.status === 'completed' ? 'completed' : 'ongoing')
    setNotes(item.notes || '')
    setPhotoFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!equipmentName.trim() || !servicedPart.trim()) return

    try {
      setSaving(true)
      let photoFileId = editItem?.photoFileId || ''
      let photoUrl = editItem?.photoUrl || ''

      if (photoFile) {
        const up = await uploadService.uploadImage(photoFile, {
          folderPath: 'Servis_Alat',
          description: `Servis ${equipmentName.trim()}: ${servicedPart.trim()}`,
          workDate: serviceDate || getTodayISO(),
        })
        if (up?.success && up?.data) {
          photoFileId = up.data.fileId || ''
          photoUrl = up.data.url || ''
        }
      }

      const payload = {
        serviceDate: serviceDate || getTodayISO(),
        equipmentName: equipmentName.trim(),
        servicedPart: servicedPart.trim(),
        cost: Number(String(cost).replace(/\D/g, '') || 0),
        location: location.trim(),
        technician: technician.trim(),
        status,
        notes: notes.trim(),
        photoFileId,
        photoUrl,
      }

      if (editItem) {
        await onUpdateService(editItem.id, payload)
      } else {
        await onCreateService(payload)
      }
      setModalOpen(false)
    } finally {
      setSaving(false)
    }
  }

  const handleQuickToggleStatus = async (item) => {
    const nextStatus = item.status === 'completed' ? 'ongoing' : 'completed'
    await onUpdateService(item.id, {
      ...item,
      status: nextStatus,
    })
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      await onDeleteService(deleteTarget.id)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="service-page">
      <section className="masthead">
        <div className="masthead-top-row">
          <div>
            <span className="status-source-badge">
              <Wrench
                size={13}
                style={{ verticalAlign: 'middle', marginRight: '5px' }}
              />
              Khusus Mode Admin · Pencatatan Servis Alat
            </span>
            <h1 className="display">Servis &amp; Perawatan Alat</h1>
            <p className="lede">
              Catat bagian alat yang diservis dan biayanya secara fleksibel tanpa estimasi waktu pengerjaan.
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
                <FileSpreadsheet size={15} /> Rekap / Export
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={openCreateModal}
            >
              <Plus size={15} /> Catat Servis Baru
            </button>
          </div>
        </div>

        {/* Ringkasan Servis & Total Biaya */}
        <div className="kpi-grid" style={{ marginTop: '18px' }}>
          <div className="kpi-card">
            <div className="kpi-icon kpi-icon--blue">
              <Wrench size={19} />
            </div>
            <div>
              <div className="kpi-val">{stats.total} Catatan</div>
              <div className="kpi-label">Total Servis</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon kpi-icon--amber">
              <Hourglass size={19} />
            </div>
            <div>
              <div className="kpi-val">{stats.ongoingCount} Alat</div>
              <div className="kpi-label">Sedang / Menunggu Servis</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon kpi-icon--emerald">
              <CheckCircle2 size={19} />
            </div>
            <div>
              <div className="kpi-val">{stats.completedCount} Selesai</div>
              <div className="kpi-label">Servis Selesai</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon kpi-icon--purple">
              <Wallet size={19} />
            </div>
            <div>
              <div className="kpi-val">{formatRupiah(stats.totalCost)}</div>
              <div className="kpi-label">Total Biaya (Filter Aktif)</div>
            </div>
          </div>
        </div>
      </section>

      {/* Search, Filter Bulan, & Status */}
      <div className="adv-filter olshop-filter-bar" style={{ marginTop: '20px' }}>
        <div className="olshop-filter-top">
          <div className="adv-filter__search" style={{ flex: 1 }}>
            <Search size={16} className="adv-filter__icon" />
            <input
              id="service-search"
              name="search"
              type="search"
              placeholder="Cari nama alat, bagian yang diservis, lokasi, atau mekanik…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="adv-filter__input"
            />
          </div>

          <div className="olshop-month-select-wrap">
            <Calendar size={14} className="olshop-month-icon" />
            <select
              aria-label="Filter Bulan Servis"
              className="olshop-month-select"
              value={activeMonth}
              onChange={(e) => setActiveMonth(e.target.value)}
            >
              <option value="All">Semua Bulan</option>
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKeyLabel(mk)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="adv-filter__pills">
          {[
            { id: 'all', label: `Semua (${stats.total})` },
            { id: 'ongoing', label: `Berlangsung (${stats.ongoingCount})` },
            { id: 'completed', label: `Selesai (${stats.completedCount})` },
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

      {/* Daftar Catatan Servis */}
      <section style={{ marginTop: '18px' }}>
        <div className="list-head">
          <h2 className="highlight-heading">
            <Wrench size={18} /> Riwayat Servis Alat ({filtered.length})
          </h2>
          <span className="count">Terbaru → Terlama</span>
        </div>

        {loading && services.length === 0 && (
          <div className="state-box">
            <Loader size={28} className="spin" />
            <p>Memuat catatan servis alat…</p>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="state-box">
            <Wrench size={36} stroke="var(--steel)" />
            <h3>
              {search || statusFilter !== 'all' || activeMonth !== 'All'
                ? 'Tidak ada catatan servis yang cocok'
                : 'Belum ada catatan servis alat'}
            </h3>
            <p className="lede">
              Klik <strong>Catat Servis Baru</strong> untuk mencatat bagian yang diservis dan biayanya.
            </p>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="service-list">
            {filtered.map((item) => {
              const isDone = item.status === 'completed'
              return (
                <article key={item.id} className="service-card">
                  <div className="service-card__top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        className={`olshop-status-pill ${
                          isDone
                            ? 'olshop-status-pill--done'
                            : 'olshop-status-pill--ongoing'
                        }`}
                      >
                        {isDone ? (
                          <>
                            <CheckCircle2 size={12} /> Selesai
                          </>
                        ) : (
                          <>
                            <Hourglass size={12} /> Menunggu / Dikerjakan
                          </>
                        )}
                      </span>
                      <span className="drive-work-date-pill">
                        <Calendar size={11} /> {formatWorkDate(item.serviceDate)}
                      </span>
                    </div>

                    <strong className="service-card__cost">
                      {formatRupiah(item.cost)}
                    </strong>
                  </div>

                  <div className="service-card__main">
                    {item.photoUrl && (
                      <button
                        type="button"
                        className="service-card__thumb-btn"
                        onClick={() => setPreviewImg(item)}
                        title="Lihat foto nota/kerusakan"
                      >
                        <img
                          src={item.photoUrl}
                          alt={item.equipmentName}
                          loading="lazy"
                        />
                      </button>
                    )}

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 className="service-card__title">
                        {item.equipmentName}
                      </h3>
                      <p className="service-card__part">{item.servicedPart}</p>

                      {(item.location || item.technician) && (
                        <div className="service-card__meta">
                          {item.location && (
                            <span>
                              <MapPin size={12} /> {item.location}
                            </span>
                          )}
                          {item.technician && (
                            <span>
                              <User size={12} /> Mekanik: {item.technician}
                            </span>
                          )}
                        </div>
                      )}

                      {item.notes && (
                        <p className="service-card__notes">
                          Catatan: {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="service-card__actions">
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() => handleQuickToggleStatus(item)}
                    >
                      {isDone ? (
                        <>
                          <Hourglass size={13} /> Set Berlangsung
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={13} /> Tandai Selesai
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() => openEditModal(item)}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setDeleteTarget(item)}
                      title="Hapus catatan servis"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Modal Tambah / Edit Servis Alat */}
      {modalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => !saving && setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editItem ? 'Edit Catatan Servis' : 'Catat Servis Baru'}
        >
          <div
            className="modal-box drive-edit-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 className="modal-title display" style={{ margin: 0 }}>
                {editItem ? 'Edit Catatan Servis' : 'Catat Servis Alat Baru'}
              </h3>
              <button
                type="button"
                className="icon-btn"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal servis"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="entry-form">
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="srv-date" className="form-label">
                    Tanggal Servis <span className="req">*</span>
                  </label>
                  <input
                    id="srv-date"
                    type="date"
                    className="form-input"
                    value={serviceDate}
                    onChange={(e) => setServiceDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="srv-status" className="form-label">
                    Status Servis
                  </label>
                  <select
                    id="srv-status"
                    className="form-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="ongoing">Menunggu / Sedang Dikerjakan</option>
                    <option value="completed">Selesai</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="srv-eq" className="form-label">
                  Unit / Nama Alat <span className="req">*</span>
                </label>
                <div className="cal-picker__presets" style={{ marginBottom: '6px' }}>
                  {EQUIPMENT_CATEGORIES.filter((c) => c !== 'Lainnya').map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className="cal-preset-btn"
                      onClick={() => setEquipmentName(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <input
                  id="srv-eq"
                  type="text"
                  className="form-input"
                  placeholder="Contoh: Excavator PC200-8 / Dump Truck Hino"
                  value={equipmentName}
                  onChange={(e) => setEquipmentName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="srv-part" className="form-label">
                  Deskripsi Bagian yang Diservis <span className="req">*</span>
                </label>
                <textarea
                  id="srv-part"
                  rows={3}
                  className="form-textarea"
                  placeholder="Contoh: Ganti seal silinder boom bocor, ganti oli hidrolik 20L, ganti filter solar..."
                  value={servicedPart}
                  onChange={(e) => setServicedPart(e.target.value)}
                  required
                />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="srv-cost" className="form-label">
                    Biaya Servis (Rp) <span className="req">*</span>
                  </label>
                  <input
                    id="srv-cost"
                    type="number"
                    min="0"
                    step="1000"
                    className="form-input"
                    placeholder="Contoh: 1500000"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    required
                  />
                  {Number(cost || 0) > 0 && (
                    <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700 }}>
                      {formatRupiah(cost)}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="srv-tech" className="form-label">
                    Mekanik / Bengkel (Opsional)
                  </label>
                  <input
                    id="srv-tech"
                    type="text"
                    className="form-input"
                    placeholder="Nama mekanik / bengkel"
                    value={technician}
                    onChange={(e) => setTechnician(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="srv-loc" className="form-label">
                  Lokasi Pengerjaan Servis (Opsional)
                </label>
                <input
                  id="srv-loc"
                  type="text"
                  className="form-input"
                  placeholder="Contoh: Lapangan Karang / Pool Gudang"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="srv-photo" className="form-label">
                  Foto Nota / Bagian Rusak (Opsional)
                </label>
                <label htmlFor="srv-photo" className="drive-file-picker-box">
                  <ImagePlus size={18} />
                  <span>
                    {photoFile
                      ? photoFile.name
                      : editItem?.photoUrl
                        ? 'Klik jika ingin mengganti foto nota/kerusakan…'
                        : 'Opsional: pilih foto nota atau bagian yang diservis…'}
                  </span>
                  <input
                    ref={fileInputRef}
                    id="srv-photo"
                    type="file"
                    accept="image/*"
                    disabled={saving}
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    className="hidden-file-input"
                  />
                </label>
              </div>

              <div className="form-group">
                <label htmlFor="srv-notes" className="form-label">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="srv-notes"
                  rows={2}
                  className="form-textarea"
                  placeholder="Contoh: Menunggu sparepart dari Semarang..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="form-actions-bar">
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader size={15} className="spin" /> Menyimpan…
                    </>
                  ) : (
                    <>
                      <Save size={15} /> Simpan Catatan Servis
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Foto Nota Servis */}
      {previewImg && (
        <div
          className="olshop-popup-backdrop"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="olshop-popup-sheet"
            style={{ maxWidth: '560px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="olshop-popup-header">
              <strong>Foto Servis — {previewImg.equipmentName}</strong>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setPreviewImg(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="olshop-popup-media" style={{ maxHeight: '72vh' }}>
              <img
                src={previewImg.photoUrl}
                alt={previewImg.equipmentName}
                className="olshop-popup-img"
                style={{ maxHeight: '72vh' }}
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Catatan Servis?"
        message={`Catatan servis "${deleteTarget?.equipmentName}" (${formatRupiah(deleteTarget?.cost)}) akan dihapus permanen. Lanjutkan?`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
