import { useState, useEffect, useRef } from 'react'
import { X, Upload, Save, Loader, ImagePlus } from 'lucide-react'
import { formatFileSize } from './ActivityCard'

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

/**
 * ActivityFormModal — Modal CRUD (Create & Edit) untuk foto kegiatan (Mode Admin).
 * Field: Status (Selesai / Berlangsung), Tanggal, Jam, Lokasi, Durasi Pengerjaan, Deskripsi, & Pilih Foto (saat create).
 */
export default function ActivityFormModal({
  open = false,
  mode = 'create', // 'create' | 'edit'
  defaultStatus = 'completed',
  initialItem = null,
  submitting = false,
  progressText = '',
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}) {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [status, setStatus] = useState(defaultStatus)
  const [workDate, setWorkDate] = useState(getTodayISO)
  const [workTime, setWorkTime] = useState(getNowTimeHHMM)
  const [location, setLocation] = useState('')
  const [duration, setDuration] = useState('')
  const [description, setDescription] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    if (mode === 'edit' && initialItem) {
      setStatus(initialItem.status === 'ongoing' ? 'ongoing' : 'completed')
      setWorkDate(initialItem.workDate || getTodayISO())
      setWorkTime(initialItem.workTime || '')
      setLocation(initialItem.location || '')
      setDuration(initialItem.duration || '')
      setDescription(initialItem.description || '')
      setSelectedFiles([])
    } else {
      setStatus(defaultStatus === 'ongoing' ? 'ongoing' : 'completed')
      setWorkDate(getTodayISO())
      setWorkTime(getNowTimeHHMM())
      setLocation('')
      setDuration('')
      setDescription('')
      setSelectedFiles([])
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }, [open, mode, initialItem, defaultStatus])

  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose && onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, submitting, onClose])

  if (!open) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    const payload = {
      status,
      workDate: workDate.trim() || getTodayISO(),
      workTime: workTime.trim(),
      location: location.trim(),
      duration: duration.trim(),
      description: description.trim(),
    }

    if (mode === 'edit' && initialItem) {
      onSubmitEdit && onSubmitEdit(initialItem.id, payload)
    } else {
      onSubmitCreate && onSubmitCreate(selectedFiles, payload)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => !submitting && onClose && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? 'Edit Data Kegiatan' : 'Tambah Foto Kegiatan'}
    >
      <div
        className="modal-box drive-edit-modal-box"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <h3 className="modal-title display" style={{ margin: 0 }}>
            {mode === 'edit' ? 'Edit Data Kegiatan' : 'Tambah Foto Kegiatan'}
          </h3>
          <button
            type="button"
            className="icon-btn"
            disabled={submitting}
            onClick={() => onClose && onClose()}
            aria-label="Tutup form"
          >
            <X size={16} />
          </button>
        </div>

        {mode === 'edit' && initialItem && (
          <div className="drive-edit-preview-strip">
            <img
              src={initialItem.url}
              alt={initialItem.name}
              className="drive-edit-preview-thumb"
            />
            <div style={{ minWidth: 0 }}>
              <div className="drive-photo-card__name" title={initialItem.name}>
                {initialItem.name}
              </div>
              <div className="drive-photo-card__subname">
                {formatFileSize(initialItem.size)}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="entry-form">
          <div className="form-group">
            <label htmlFor="act-status" className="form-label">
              Status Pengerjaan <span className="req">*</span>
            </label>
            <select
              id="act-status"
              name="status"
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="completed">Selesai (Tampil di Beranda &amp; Galeri)</option>
              <option value="ongoing">Berlangsung (Tampil di Pengerjaan Berlangsung &amp; Galeri)</option>
            </select>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="act-work-date" className="form-label">
                Tanggal <span className="req">*</span>
              </label>
              <input
                id="act-work-date"
                name="workDate"
                type="date"
                className="form-input"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="act-work-time" className="form-label">
                Jam <span className="req">*</span>
              </label>
              <input
                id="act-work-time"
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
              <label htmlFor="act-location" className="form-label">
                Lokasi <span className="req">*</span>
              </label>
              <input
                id="act-location"
                name="location"
                type="text"
                className="form-input"
                placeholder="Contoh: Proyek Tol Bawen Seksi 2"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="act-duration" className="form-label">
                Durasi Pengerjaan <span className="req">*</span>
              </label>
              <input
                id="act-duration"
                name="duration"
                type="text"
                className="form-input"
                placeholder="Contoh: 4 jam / 08:00 - 12:00"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                required
              />
            </div>
          </div>

          {mode === 'create' && (
            <div className="form-group">
              <label htmlFor="act-photo-input" className="form-label">
                Pilih Foto Kegiatan <span className="req">*</span>
              </label>
              <label
                htmlFor="act-photo-input"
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
                  id="act-photo-input"
                  name="photos"
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={submitting}
                  onChange={(e) =>
                    setSelectedFiles(Array.from(e.target.files || []))
                  }
                  className="hidden-file-input"
                />
              </label>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="act-description" className="form-label">
              Deskripsi Kegiatan <span className="req">*</span>
            </label>
            <textarea
              id="act-description"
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
              disabled={submitting}
              onClick={() => onClose && onClose()}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={submitting || (mode === 'create' && selectedFiles.length === 0)}
            >
              {submitting ? (
                <>
                  <Loader size={15} className="spin" />{' '}
                  {progressText || 'Menyimpan…'}
                </>
              ) : mode === 'edit' ? (
                <>
                  <Save size={15} /> Simpan Perubahan
                </>
              ) : (
                <>
                  <Upload size={15} /> Simpan &amp; Upload
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
