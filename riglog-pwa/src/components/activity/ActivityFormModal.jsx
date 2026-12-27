import { useState, useEffect, useRef } from 'react'
import { X, Upload, Save, Loader, ImagePlus, Wrench } from 'lucide-react'
import DateRangeCalendar from './DateRangeCalendar'
import {
  EQUIPMENT_CATEGORIES,
  getTodayISO,
  getNowTimeHHMM,
  calculateDurationText,
  formatFileSize,
} from '../../utils/activityHelpers'

/**
 * ActivityFormModal — Modal CRUD (Create & Edit) untuk dokumentasi kegiatan (Mode Admin).
 * - Pemilih rentang tanggal kalender (bulan & tahun terpisah + preset 1 Hari..1 Bulan)
 * - Perkiraan Jam Mulai hanya muncul untuk status Berlangsung; Selesai cukup tanggal kalender
 * - Pilihan Kategori / Unit Alat (chips)
 * - Multi-foto otomatis dikelompokkan dalam 1 kartu carousel (groupId)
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
  const [equipmentCategory, setEquipmentCategory] = useState('Excavator')
  const [workDate, setWorkDate] = useState(getTodayISO)
  const [endDate, setEndDate] = useState(getTodayISO)
  const [workTime, setWorkTime] = useState(getNowTimeHHMM)
  const [location, setLocation] = useState('')
  const [duration, setDuration] = useState('1 hari')
  const [description, setDescription] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    if (mode === 'edit' && initialItem) {
      const initStart = initialItem.workDate || getTodayISO()
      const initEnd = initialItem.endDate || initStart
      setStatus(initialItem.status === 'ongoing' ? 'ongoing' : 'completed')
      setEquipmentCategory(initialItem.equipmentCategory || 'Excavator')
      setWorkDate(initStart)
      setEndDate(initEnd)
      setWorkTime(initialItem.workTime || '')
      setLocation(initialItem.location || '')
      setDuration(
        initialItem.duration || calculateDurationText(initStart, initEnd),
      )
      setDescription(initialItem.description || '')
      setSelectedFiles([])
      if (fileInputRef.current) fileInputRef.current.value = ''
    } else {
      const today = getTodayISO()
      setStatus(defaultStatus === 'ongoing' ? 'ongoing' : 'completed')
      setEquipmentCategory('Excavator')
      setWorkDate(today)
      setEndDate(today)
      setWorkTime(getNowTimeHHMM())
      setLocation('')
      setDuration('1 hari')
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

  const isOngoing = status === 'ongoing'

  const handleSubmit = (e) => {
    e.preventDefault()
    const cleanStart = workDate.trim() || getTodayISO()
    const cleanEnd = endDate.trim() || cleanStart
    const payload = {
      status,
      equipmentCategory: equipmentCategory.trim() || 'Lainnya',
      workDate: cleanStart,
      endDate: cleanEnd,
      // Jam hanya dikirim sebagai perkiraan mulai jika status Berlangsung
      workTime: isOngoing ? workTime.trim() : '',
      location: location.trim(),
      duration: duration.trim() || calculateDurationText(cleanStart, cleanEnd),
      description: description.trim(),
    }

    if (mode === 'edit' && initialItem) {
      onSubmitEdit && onSubmitEdit(initialItem, payload, selectedFiles)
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
                {initialItem.description || initialItem.name}
              </div>
              <div className="drive-photo-card__subname">
                {Array.isArray(initialItem.photos) && initialItem.photos.length > 1
                  ? `${initialItem.photos.length} foto dalam kegiatan ini`
                  : formatFileSize(initialItem.size)}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="entry-form">
          {/* Status Pengerjaan */}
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
              <option value="ongoing">
                Berlangsung (Tampil di Pengerjaan Berlangsung &amp; Galeri)
              </option>
            </select>
          </div>

          {/* Kategori / Unit Alat (Chips cepat ala olshop) */}
          <div className="form-group">
            <label className="form-label">
              <Wrench size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
              Unit / Kategori Alat <span className="req">*</span>
            </label>
            <div className="cal-picker__presets" style={{ marginTop: '4px' }}>
              {EQUIPMENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cal-preset-btn${
                    equipmentCategory === cat ? ' cal-preset-btn--active' : ''
                  }`}
                  onClick={() => setEquipmentCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Kalender Rentang Tanggal (Bulan & Tahun terpisah + Preset Durasi) */}
          <div className="form-group">
            <label className="form-label">
              Tanggal &amp; Durasi Pengerjaan (Pilih di Kalender){' '}
              <span className="req">*</span>
            </label>
            <DateRangeCalendar
              startDate={workDate}
              endDate={endDate}
              onChange={({ workDate: s, endDate: e, duration: d }) => {
                setWorkDate(s)
                setEndDate(e)
                setDuration(d)
              }}
            />
          </div>

          {/* Perkiraan Jam Mulai — HANYA saat Berlangsung (Selesai cukup tanggal kalender) */}
          {isOngoing && (
            <div className="form-group">
              <label htmlFor="act-work-time" className="form-label">
                Perkiraan Jam Mulai
              </label>
              <input
                id="act-work-time"
                name="workTime"
                type="time"
                className="form-input"
                value={workTime}
                onChange={(e) => setWorkTime(e.target.value)}
              />
            </div>
          )}

          {/* Lokasi & Durasi (otomatis terisi dari kalender, masih bisa disesuaikan) */}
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
                placeholder="Contoh: Proyek Tol Bawen / Karang"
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
                placeholder="Otomatis dari kalender"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Multi-Foto (Create wajib >=1 foto; Edit opsional untuk tambah foto ekstra ke carousel) */}
          <div className="form-group">
            <label htmlFor="act-photo-input" className="form-label">
              {mode === 'edit'
                ? 'Tambah Foto Tambahan ke Carousel (Opsional)'
                : 'Pilih Foto Kegiatan (Bisa banyak foto sekaligus)'}{' '}
              {mode === 'create' && <span className="req">*</span>}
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
                  : mode === 'edit'
                    ? 'Opsional: klik untuk menambah foto ke kegiatan ini…'
                    : 'Klik untuk pilih 1 atau beberapa foto (otomatis jadi 1 kartu carousel)…'}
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

          {/* Deskripsi Kegiatan */}
          <div className="form-group">
            <label htmlFor="act-description" className="form-label">
              Deskripsi Kegiatan <span className="req">*</span>
            </label>
            <textarea
              id="act-description"
              name="description"
              rows={3}
              className="form-textarea"
              placeholder="Contoh: Pemerataan tanah lapangan menggunakan Excavator PC200..."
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
              disabled={
                submitting ||
                (mode === 'create' && selectedFiles.length === 0)
              }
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
