import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Images,
  RefreshCw,
  Upload,
  Loader,
  Search,
  ExternalLink,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  FileText,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Download,
  Calendar,
  Clock,
  MapPin,
  Timer,
  Pencil,
  Save,
  ImagePlus,
} from 'lucide-react'
import uploadService from '../services/uploadService'
import ConfirmModal from '../components/modals/ConfirmModal'
import { formatDateTime } from '../utils/helpers'

const getTodayISO = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const getNowTimeHHMM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const formatFileSize = (bytes) => {
  const n = Number(bytes || 0)
  if (!n) return '-'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

const formatWorkDate = (dateStr) => {
  if (!dateStr) return '-'
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

/**
 * WarehousePage — Galeri & CRUD Foto Kegiatan (Google Drive + Neon DB).
 * Mendukung Create (Upload + Form), Read (Galeri + Lightbox), Update (Edit Form), Delete.
 * Field form kegiatan: Tanggal, Jam, Lokasi, Durasi Pengerjaan, dan Deskripsi.
 */
export default function WarehousePage({ isAdmin = false, openUploadSignal = 0 }) {
  const [files, setFiles] = useState([])
  const [folderName, setFolderName] = useState('Dokum Alat')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  // Form Create (Upload Foto Kegiatan)
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState([])
  const [workDate, setWorkDate] = useState(getTodayISO)
  const [workTime, setWorkTime] = useState(getNowTimeHHMM)
  const [location, setLocation] = useState('')
  const [duration, setDuration] = useState('')
  const [description, setDescription] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [feedback, setFeedback] = useState('')

  // Form Update (Edit Kegiatan pada Foto yang Sudah Ada)
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    workDate: '',
    workTime: '',
    location: '',
    duration: '',
    description: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)

  const [previewIndex, setPreviewIndex] = useState(-1)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fileInputRef = useRef(null)

  useEffect(() => {
    if (openUploadSignal > 0 && isAdmin) {
      setWorkDate(getTodayISO())
      setWorkTime(getNowTimeHHMM())
      setShowUploadForm(true)
    }
  }, [openUploadSignal, isAdmin])

  const fetchFiles = async () => {
    try {
      setLoading(true)
      setError('')
      const res = await uploadService.listDriveFiles(100)
      if (res?.success) {
        const sorted = (Array.isArray(res.data) ? res.data : []).sort(
          (a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0),
        )
        setFiles(sorted)
        if (res.folder?.name) setFolderName(res.folder.name)
      } else {
        setError('Gagal memuat daftar foto dari Google Drive.')
      }
    } catch (err) {
      setError(err.message || 'Gagal terhubung ke Google Drive.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFiles()
  }, [])

  const filteredFiles = useMemo(() => {
    const base = [...files].sort(
      (a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0),
    )
    if (!search.trim()) return base
    const q = search.toLowerCase()
    return base.filter(
      (f) =>
        (f.name || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        (f.location || '').toLowerCase().includes(q) ||
        (f.duration || '').toLowerCase().includes(q) ||
        (f.workDate || '').toLowerCase().includes(q) ||
        (f.workTime || '').toLowerCase().includes(q),
    )
  }, [files, search])

  const activePreview =
    previewIndex >= 0 && previewIndex < filteredFiles.length
      ? filteredFiles[previewIndex]
      : null

  useEffect(() => {
    if (previewIndex < 0) return
    const handleKey = (e) => {
      if (e.key === 'Escape') setPreviewIndex(-1)
      if (e.key === 'ArrowRight' && previewIndex < filteredFiles.length - 1) {
        setPreviewIndex((i) => i + 1)
      }
      if (e.key === 'ArrowLeft' && previewIndex > 0) {
        setPreviewIndex((i) => i - 1)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [previewIndex, filteredFiles.length])

  const handleFileSelection = (e) => {
    const picked = Array.from(e.target.files || [])
    setSelectedFiles(picked)
  }

  const handleToggleUploadForm = () => {
    setShowUploadForm((prev) => {
      const next = !prev
      if (next) {
        setWorkDate(getTodayISO())
        setWorkTime(getNowTimeHHMM())
      }
      return next
    })
  }

  // CREATE: Upload Foto + Form Kegiatan (Tanggal, Jam, Lokasi, Durasi, Deskripsi)
  const handleSubmitUpload = async (e) => {
    e.preventDefault()
    if (!isAdmin || selectedFiles.length === 0) {
      setError('Pilih minimal 1 foto terlebih dahulu.')
      return
    }

    setUploading(true)
    setError('')
    let successCount = 0
    let failCount = 0

    for (let i = 0; i < selectedFiles.length; i++) {
      setUploadProgress(`Mengunggah ${i + 1} / ${selectedFiles.length} foto…`)
      try {
        const res = await uploadService.uploadImage(selectedFiles[i], {
          workDate: workDate || getTodayISO(),
          workTime: workTime || getNowTimeHHMM(),
          location: location.trim(),
          duration: duration.trim(),
          description: description.trim(),
        })
        if (res?.success && !res?.offline) {
          successCount++
        } else {
          failCount++
        }
      } catch {
        failCount++
      }
    }

    setUploading(false)
    setUploadProgress('')

    if (successCount > 0) {
      setSelectedFiles([])
      setWorkDate(getTodayISO())
      setWorkTime(getNowTimeHHMM())
      setLocation('')
      setDuration('')
      setDescription('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      setShowUploadForm(false)
      setFeedback(
        `${successCount} foto kegiatan berhasil disimpan ke Google Drive & Neon DB${
          failCount > 0 ? ` (${failCount} gagal)` : ''
        }.`,
      )
      setTimeout(() => setFeedback(''), 4500)
      fetchFiles()
    } else if (failCount > 0) {
      setError('Gagal mengunggah foto. Pastikan koneksi & login Admin aktif.')
    }
  }

  // UPDATE: Buka modal edit kegiatan untuk foto tertentu
  const handleOpenEdit = (file) => {
    if (!isAdmin || !file) return
    setEditTarget(file)
    setEditForm({
      workDate: file.workDate || getTodayISO(),
      workTime: file.workTime || '',
      location: file.location || '',
      duration: file.duration || '',
      description: file.description || '',
    })
  }

  const handleSubmitEdit = async (e) => {
    e.preventDefault()
    if (!editTarget || !isAdmin) return
    try {
      setSavingEdit(true)
      setError('')
      const res = await uploadService.updateDriveFile(editTarget.id, {
        workDate: editForm.workDate.trim(),
        workTime: editForm.workTime.trim(),
        location: editForm.location.trim(),
        duration: editForm.duration.trim(),
        description: editForm.description.trim(),
      })

      if (res?.success && res?.data) {
        setFiles((prev) =>
          prev.map((item) =>
            item.id === editTarget.id
              ? {
                  ...item,
                  workDate: res.data.workDate,
                  workTime: res.data.workTime,
                  location: res.data.location,
                  duration: res.data.duration,
                  description: res.data.description,
                }
              : item,
          ),
        )
        setEditTarget(null)
        setFeedback('Data kegiatan foto berhasil diperbarui!')
        setTimeout(() => setFeedback(''), 3500)
      }
    } catch (err) {
      setError(err.message || 'Gagal memperbarui data kegiatan foto.')
    } finally {
      setSavingEdit(false)
    }
  }

  // DELETE: Hapus foto kegiatan dari Google Drive + Neon DB
  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isAdmin) return
    try {
      setDeleting(true)
      await uploadService.deleteDriveFile(deleteTarget.id)
      setFiles((prev) => prev.filter((f) => f.id !== deleteTarget.id))
      if (activePreview && activePreview.id === deleteTarget.id) {
        setPreviewIndex(-1)
      }
      setFeedback(`Foto "${deleteTarget.name}" berhasil dihapus dari Google Drive & DB.`)
      setTimeout(() => setFeedback(''), 3500)
      setDeleteTarget(null)
    } catch (err) {
      setError(err.message || 'Gagal menghapus file dari Google Drive.')
    } finally {
      setDeleting(false)
    }
  }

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
            <h1 className="display">Galeri Foto Kegiatan</h1>
            <p className="lede">
              Dokumentasi foto kegiatan lapangan (Tanggal, Jam, Lokasi, Durasi Pengerjaan) tersimpan di folder{' '}
              <strong>{folderName}</strong>, diurutkan dari terbaru ke terlama.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={fetchFiles}
              disabled={loading || uploading}
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Muat Ulang
            </button>

            {isAdmin && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={handleToggleUploadForm}
                disabled={uploading}
              >
                {showUploadForm ? <X size={15} /> : <Upload size={15} />}{' '}
                {showUploadForm ? 'Tutup Form' : 'Tambah Foto Kegiatan'}
              </button>
            )}
          </div>
        </div>
      </section>

      {feedback && (
        <div className="toast toast--success" style={{ marginTop: '18px' }}>
          <CheckCircle2 size={18} /> {feedback}
        </div>
      )}

      {error && (
        <div className="toast toast--error" style={{ marginTop: '18px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* FORM CREATE: Tambah Foto Kegiatan (Tanggal, Jam, Lokasi, Durasi, Deskripsi) */}
      {isAdmin && showUploadForm && (
        <section className="card-box drive-upload-panel" style={{ marginTop: '20px' }}>
          <h2 className="card-box-title">
            <Upload
              size={18}
              style={{ verticalAlign: 'middle', marginRight: '8px' }}
            />
            Form Tambah Foto Kegiatan
          </h2>
          <p className="card-box-desc">
            Isi rincian kegiatan di bawah (Tanggal, Jam, Lokasi, Durasi Pengerjaan, dan Deskripsi), lalu pilih 1 atau beberapa foto. Data bisa diedit atau dihapus kapan saja.
          </p>

          <form onSubmit={handleSubmitUpload} className="entry-form">
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="upload-work-date" className="form-label">
                  Tanggal <span className="req">*</span>
                </label>
                <input
                  id="upload-work-date"
                  name="workDate"
                  type="date"
                  className="form-input"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="upload-work-time" className="form-label">
                  Jam <span className="req">*</span>
                </label>
                <input
                  id="upload-work-time"
                  name="workTime"
                  type="time"
                  className="form-input"
                  value={workTime}
                  onChange={(e) => setWorkTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="upload-location" className="form-label">
                  Lokasi <span className="req">*</span>
                </label>
                <input
                  id="upload-location"
                  name="location"
                  type="text"
                  className="form-input"
                  placeholder="Contoh: Proyek Tol Bawen Seksi 2 / Tambang Ungaran"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="upload-duration" className="form-label">
                  Durasi Pengerjaan <span className="req">*</span>
                </label>
                <input
                  id="upload-duration"
                  name="duration"
                  type="text"
                  className="form-input"
                  placeholder="Contoh: 4 jam / 08:00 - 12:00 (4.5 jam)"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="drive-gallery-upload" className="form-label">
                Pilih Foto Kegiatan <span className="req">*</span>
              </label>
              <label
                htmlFor="drive-gallery-upload"
                className="drive-file-picker-box"
              >
                <ImagePlus size={18} />
                <span>
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} foto dipilih (${selectedFiles
                        .map((f) => f.name)
                        .slice(0, 2)
                        .join(', ')}${selectedFiles.length > 2 ? ', …' : ''})`
                    : 'Klik untuk pilih 1 atau banyak foto…'}
                </span>
                <input
                  ref={fileInputRef}
                  id="drive-gallery-upload"
                  name="photos"
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploading}
                  onChange={handleFileSelection}
                  className="hidden-file-input"
                />
              </label>
            </div>

            <div className="form-group">
              <label htmlFor="upload-description" className="form-label">
                Deskripsi Kegiatan <span className="req">*</span>
              </label>
              <textarea
                id="upload-description"
                name="description"
                rows={3}
                className="form-textarea"
                placeholder="Contoh: Pengerukan saluran drainase menggunakan Excavator PC200..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-actions-bar">
              <button
                type="button"
                className="btn btn--outline"
                disabled={uploading}
                onClick={() => {
                  setShowUploadForm(false)
                  setSelectedFiles([])
                  if (fileInputRef.current) fileInputRef.current.value = ''
                }}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                disabled={uploading || selectedFiles.length === 0}
              >
                {uploading ? (
                  <>
                    <Loader size={15} className="spin" />{' '}
                    {uploadProgress || 'Mengunggah…'}
                  </>
                ) : (
                  <>
                    <Upload size={15} /> Simpan &amp; Upload ke Drive
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search bar */}
      <div className="adv-filter" style={{ marginTop: '20px' }}>
        <div className="adv-filter__search">
          <Search size={16} className="adv-filter__icon" />
          <input
            id="drive-gallery-search"
            name="search"
            type="search"
            placeholder="Cari berdasarkan lokasi, deskripsi, durasi, tanggal, jam, atau nama file…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="adv-filter__input"
          />
        </div>
      </div>

      {/* Daftar Foto Kegiatan (Terbaru ke Terlama) */}
      <section style={{ marginTop: '18px' }}>
        <div className="list-head">
          <h2>
            <Images
              size={18}
              style={{ verticalAlign: 'middle', marginRight: '8px' }}
            />
            Daftar Foto Kegiatan ({filteredFiles.length})
          </h2>
          <span className="count">Urutan: Terbaru → Terlama</span>
        </div>

        {loading && (
          <div className="state-box">
            <Loader size={28} className="spin" />
            <p>Mengambil foto dari folder Google Drive “{folderName}”…</p>
          </div>
        )}

        {!loading && !error && filteredFiles.length === 0 && (
          <div className="state-box">
            <Images size={36} stroke="var(--steel)" />
            <h3>
              {search
                ? 'Tidak ada kegiatan yang cocok dengan pencarian'
                : `Folder "${folderName}" masih kosong`}
            </h3>
            <p className="lede">
              {isAdmin
                ? 'Klik tombol "Tambah Foto Kegiatan" di atas untuk mengunggah foto beserta tanggal, jam, lokasi, durasi, dan deskripsi.'
                : 'Belum ada foto kegiatan yang tersimpan.'}
            </p>
          </div>
        )}

        {!loading && filteredFiles.length > 0 && (
          <div className="drive-gallery-grid">
            {filteredFiles.map((file, idx) => {
              const isImage = (file.mimeType || '').startsWith('image/')
              return (
                <article key={file.id} className="drive-photo-card">
                  <button
                    type="button"
                    className="drive-photo-card__media"
                    onClick={() => setPreviewIndex(idx)}
                    title={`Buka pratinjau ${file.name}`}
                  >
                    {isImage ? (
                      <img
                        src={file.url}
                        alt={file.description || file.name}
                        loading="lazy"
                        className="drive-photo-card__img"
                      />
                    ) : (
                      <div className="drive-photo-card__file-fallback">
                        <FileText size={32} />
                        <span>{file.mimeType}</span>
                      </div>
                    )}
                  </button>

                  <div className="drive-photo-card__body">
                    {/* Tanggal & Jam */}
                    <div className="drive-card-badges">
                      {file.workDate && (
                        <span className="drive-work-date-pill">
                          <Calendar size={11} /> {formatWorkDate(file.workDate)}
                        </span>
                      )}
                      {file.workTime && (
                        <span className="drive-time-pill">
                          <Clock size={11} /> {file.workTime}
                        </span>
                      )}
                    </div>

                    {/* Deskripsi atau Nama File */}
                    {file.description ? (
                      <p className="drive-photo-card__desc">
                        {file.description}
                      </p>
                    ) : (
                      <div className="drive-photo-card__name" title={file.name}>
                        {file.name}
                      </div>
                    )}

                    {/* Rincian Lokasi & Durasi Pengerjaan */}
                    {(file.location || file.duration) && (
                      <div className="drive-activity-meta-list">
                        {file.location && (
                          <div className="drive-activity-meta-item" title={file.location}>
                            <MapPin size={12} />
                            <span>{file.location}</span>
                          </div>
                        )}
                        {file.duration && (
                          <div className="drive-activity-meta-item" title={file.duration}>
                            <Timer size={12} />
                            <span>Durasi: {file.duration}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {file.description && (
                      <div className="drive-photo-card__subname" title={file.name}>
                        {file.name}
                      </div>
                    )}

                    <div className="drive-photo-card__meta">
                      <span>{formatFileSize(file.size)}</span>
                      <span>·</span>
                      <span>
                        {file.createdTime
                          ? formatDateTime(file.createdTime)
                          : '-'}
                      </span>
                    </div>

                    <div className="drive-photo-card__actions">
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn--outline btn--sm"
                        style={{ flex: 1, justifyContent: 'center' }}
                      >
                        <ExternalLink size={13} /> Drive
                      </a>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleOpenEdit(file)}
                            title="Edit rincian kegiatan (Tanggal, Jam, Lokasi, Durasi, Deskripsi)"
                            aria-label={`Edit ${file.name}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setDeleteTarget(file)}
                            title="Hapus foto dari Google Drive"
                            aria-label={`Hapus ${file.name}`}
                            style={{ color: 'var(--accent)' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* MODAL UPDATE: Edit Rincian Kegiatan Foto */}
      {editTarget && (
        <div
          className="modal-backdrop"
          onClick={() => !savingEdit && setEditTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Edit Data Kegiatan Foto"
        >
          <div
            className="modal-box drive-edit-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 className="modal-title display" style={{ margin: 0 }}>
                Edit Data Kegiatan
              </h3>
              <button
                type="button"
                className="icon-btn"
                disabled={savingEdit}
                onClick={() => setEditTarget(null)}
                aria-label="Tutup modal edit"
              >
                <X size={16} />
              </button>
            </div>

            <div className="drive-edit-preview-strip">
              <img
                src={editTarget.url}
                alt={editTarget.name}
                className="drive-edit-preview-thumb"
              />
              <div style={{ minWidth: 0 }}>
                <div className="drive-photo-card__name" title={editTarget.name}>
                  {editTarget.name}
                </div>
                <div className="drive-photo-card__subname">
                  {formatFileSize(editTarget.size)}
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmitEdit} className="entry-form">
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="edit-work-date" className="form-label">
                    Tanggal
                  </label>
                  <input
                    id="edit-work-date"
                    name="workDate"
                    type="date"
                    className="form-input"
                    value={editForm.workDate}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, workDate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-work-time" className="form-label">
                    Jam
                  </label>
                  <input
                    id="edit-work-time"
                    name="workTime"
                    type="time"
                    className="form-input"
                    value={editForm.workTime}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, workTime: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="edit-location" className="form-label">
                    Lokasi
                  </label>
                  <input
                    id="edit-location"
                    name="location"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: Proyek Jl. Pemuda, Semarang"
                    value={editForm.location}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, location: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-duration" className="form-label">
                    Durasi Pengerjaan
                  </label>
                  <input
                    id="edit-duration"
                    name="duration"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: 4 jam"
                    value={editForm.duration}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, duration: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="edit-description" className="form-label">
                  Deskripsi Kegiatan
                </label>
                <textarea
                  id="edit-description"
                  name="description"
                  rows={3}
                  className="form-textarea"
                  placeholder="Catatan pekerjaan..."
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>

              <div className="form-actions-bar">
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={savingEdit}
                  onClick={() => setEditTarget(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={savingEdit}
                >
                  <Save size={15} />{' '}
                  {savingEdit ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Preview Modal */}
      {activePreview && (
        <div
          className="drive-lightbox-backdrop"
          onClick={() => setPreviewIndex(-1)}
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${activePreview.name}`}
        >
          <div
            className="drive-lightbox-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drive-lightbox-head">
              <div className="drive-lightbox-title-wrap">
                <strong className="drive-lightbox-title">
                  {activePreview.description || activePreview.name}
                </strong>
                <span className="drive-lightbox-sub">
                  {activePreview.workDate
                    ? `Tanggal: ${formatWorkDate(activePreview.workDate)}`
                    : ''}
                  {activePreview.workTime ? ` · Jam: ${activePreview.workTime}` : ''}
                  {activePreview.location ? ` · Lokasi: ${activePreview.location}` : ''}
                  {activePreview.duration ? ` · Durasi: ${activePreview.duration}` : ''}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                {isAdmin && (
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => {
                      const target = activePreview
                      setPreviewIndex(-1)
                      handleOpenEdit(target)
                    }}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                )}
                <a
                  href={activePreview.url}
                  download={activePreview.name}
                  className="btn btn--outline btn--sm"
                >
                  <Download size={14} /> Unduh
                </a>
                <a
                  href={activePreview.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--outline btn--sm"
                >
                  <ExternalLink size={14} /> Drive
                </a>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setPreviewIndex(-1)}
                  aria-label="Tutup pratinjau"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="drive-lightbox-stage">
              {previewIndex > 0 && (
                <button
                  type="button"
                  className="drive-lightbox-nav drive-lightbox-nav--prev"
                  onClick={() => setPreviewIndex((i) => i - 1)}
                  aria-label="Foto sebelumnya"
                >
                  <ChevronLeft size={22} />
                </button>
              )}

              {(activePreview.mimeType || '').startsWith('image/') ? (
                <img
                  src={activePreview.url}
                  alt={activePreview.description || activePreview.name}
                  className="drive-lightbox-img"
                />
              ) : (
                <div className="drive-photo-card__file-fallback">
                  <FileText size={48} />
                  <p>{activePreview.name}</p>
                </div>
              )}

              {previewIndex < filteredFiles.length - 1 && (
                <button
                  type="button"
                  className="drive-lightbox-nav drive-lightbox-nav--next"
                  onClick={() => setPreviewIndex((i) => i + 1)}
                  aria-label="Foto berikutnya"
                >
                  <ChevronRight size={22} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Foto dari Google Drive?"
        message={`Foto "${deleteTarget?.name}" akan dihapus permanen dari folder Google Drive "${folderName}" dan database. Lanjutkan?`}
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
