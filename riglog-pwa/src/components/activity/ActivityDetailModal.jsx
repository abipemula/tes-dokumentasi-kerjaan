import { useState, useEffect, useMemo } from 'react'
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Timer,
  CheckCircle2,
  Hourglass,
  FileText,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  HardDrive,
  ChevronLeft,
  ChevronRight,
  Share2,
  Copy,
  Check,
  Wrench,
} from 'lucide-react'
import {
  formatDateRangeLabel,
  formatFileSize,
} from '../../utils/activityHelpers'
import { formatDateTime } from '../../utils/helpers'

/**
 * ActivityDetailModal — Pop-up detail pengerjaan bergaya olshop yang bisa di-scroll:
 * - Multi-Foto Carousel (geser/klik thumbnail untuk foto sebelum-proses-sesudah)
 * - Mode Viewer: TIDAK menampilkan info file / link Google Drive
 * - Jam hanya tampil sebagai "Perkiraan Mulai" untuk pengerjaan Berlangsung;
 *   pengerjaan Selesai cukup menampilkan rentang tanggal kalender & durasi.
 * - Tombol Bagikan via WhatsApp & Salin Ringkasan.
 */
export default function ActivityDetailModal({
  item,
  isAdmin = false,
  togglingStatus = false,
  onClose,
  onEdit,
  onDelete,
  onToggleStatus,
}) {
  const [photoIdx, setPhotoIdx] = useState(0)
  const [copiedSummary, setCopiedSummary] = useState(false)

  const photos = useMemo(() => {
    if (!item) return []
    if (Array.isArray(item.photos) && item.photos.length > 0) {
      return item.photos
    }
    return [
      {
        id: item.id,
        name: item.name,
        url: item.url,
        mimeType: item.mimeType,
        size: item.size,
        webViewLink: item.webViewLink,
        createdTime: item.createdTime,
      },
    ]
  }, [item])

  useEffect(() => {
    setPhotoIdx(0)
    setCopiedSummary(false)
  }, [item?.id])

  useEffect(() => {
    if (!item) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose && onClose()
      if (e.key === 'ArrowRight' && !e.altKey && photos.length > 1) {
        setPhotoIdx((i) => (i + 1) % photos.length)
      }
      if (e.key === 'ArrowLeft' && !e.altKey && photos.length > 1) {
        setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [item, photos.length, onClose])

  if (!item) return null

  const activePhoto = photos[Math.min(photoIdx, photos.length - 1)] || photos[0]
  const isImage = (activePhoto?.mimeType || '').startsWith('image/')
  const isOngoing = item.status === 'ongoing'
  const dateLabel = formatDateRangeLabel(item.workDate, item.endDate)

  const buildShareText = () => {
    const lines = [
      `*Dokumentasi Pengerjaan (${isOngoing ? 'Berlangsung' : 'Selesai'})*`,
      item.equipmentCategory ? `• Unit/Alat: ${item.equipmentCategory}` : null,
      `• Tanggal: ${dateLabel}`,
      isOngoing && item.workTime ? `• Perkiraan Mulai: ${item.workTime}` : null,
      item.duration ? `• Durasi: ${item.duration}` : null,
      item.location ? `• Lokasi: ${item.location}` : null,
      item.description ? `• Deskripsi: ${item.description}` : null,
      photos.length > 1 ? `• Jumlah Foto: ${photos.length} foto` : null,
      typeof window !== 'undefined' ? `• Link: ${window.location.href}` : null,
    ].filter(Boolean)
    return lines.join('\n')
  }

  const handleShareWhatsApp = () => {
    const text = buildShareText()
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText())
      setCopiedSummary(true)
      setTimeout(() => setCopiedSummary(false), 2200)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div
      className="olshop-popup-backdrop"
      onClick={() => onClose && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail pengerjaan ${item.description || item.name}`}
    >
      <div
        className="olshop-popup-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header sticky di atas pop-up */}
        <div className="olshop-popup-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
            <span
              className={`olshop-status-pill ${
                isOngoing ? 'olshop-status-pill--ongoing' : 'olshop-status-pill--done'
              }`}
            >
              {isOngoing ? (
                <>
                  <Hourglass size={12} /> Pengerjaan Berlangsung
                </>
              ) : (
                <>
                  <CheckCircle2 size={12} /> Pengerjaan Selesai
                </>
              )}
            </span>

            {item.equipmentCategory && (
              <span className="olshop-cat-pill">
                <Wrench size={11} /> {item.equipmentCategory}
              </span>
            )}
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={() => onClose && onClose()}
            aria-label="Tutup pop-up detail"
          >
            <X size={18} />
          </button>
        </div>

        {/* Konten Pop-up yang bisa di-scroll */}
        <div className="olshop-popup-scroll">
          {/* Carousel Foto Utama (ala olshop) */}
          <div className="olshop-popup-media">
            {isImage ? (
              <img
                src={activePhoto.url}
                alt={item.description || activePhoto.name}
                className="olshop-popup-img"
              />
            ) : (
              <div className="drive-photo-card__file-fallback" style={{ padding: '48px 16px' }}>
                <FileText size={48} />
                <p>{activePhoto?.name}</p>
              </div>
            )}

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  className="olshop-carousel-btn olshop-carousel-btn--prev"
                  onClick={() =>
                    setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)
                  }
                  aria-label="Foto sebelumnya"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  className="olshop-carousel-btn olshop-carousel-btn--next"
                  onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                  aria-label="Foto berikutnya"
                >
                  <ChevronRight size={20} />
                </button>
                <span className="olshop-carousel-counter">
                  {photoIdx + 1} / {photos.length}
                </span>
              </>
            )}
          </div>

          {/* Strip Thumbnail Multi-Foto */}
          {photos.length > 1 && (
            <div className="olshop-thumb-strip">
              {photos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  className={`olshop-thumb-btn${
                    idx === photoIdx ? ' olshop-thumb-btn--active' : ''
                  }`}
                  onClick={() => setPhotoIdx(idx)}
                  aria-label={`Lihat foto ke-${idx + 1}`}
                >
                  <img src={p.url} alt={`Foto ${idx + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* Highlight Informasi Pengerjaan */}
          <div className="olshop-popup-body">
            <h2 className="olshop-popup-title">
              {item.description || 'Dokumentasi Pengerjaan'}
            </h2>

            {/* Grid Highlight Spesifikasi Pengerjaan */}
            <div className="olshop-spec-grid">
              <div className="olshop-spec-item">
                <div className="olshop-spec-label">
                  <Calendar size={14} /> Tanggal Pengerjaan
                </div>
                <div className="olshop-spec-val">{dateLabel}</div>
              </div>

              <div className="olshop-spec-item">
                <div className="olshop-spec-label">
                  <Timer size={14} /> Durasi Pengerjaan
                </div>
                <div className="olshop-spec-val">
                  {item.duration || 'Belum diisi'}
                </div>
              </div>

              <div className="olshop-spec-item">
                <div className="olshop-spec-label">
                  <MapPin size={14} /> Lokasi
                </div>
                <div className="olshop-spec-val">
                  {item.location || 'Belum diisi'}
                </div>
              </div>

              {isOngoing ? (
                <div className="olshop-spec-item">
                  <div className="olshop-spec-label">
                    <Clock size={14} /> Perkiraan Mulai
                  </div>
                  <div className="olshop-spec-val">
                    {item.workTime ? `Pukul ${item.workTime}` : 'Belum ditentukan'}
                  </div>
                </div>
              ) : (
                <div className="olshop-spec-item">
                  <div className="olshop-spec-label">
                    <Wrench size={14} /> Unit / Kategori Alat
                  </div>
                  <div className="olshop-spec-val">
                    {item.equipmentCategory || 'Umum'}
                  </div>
                </div>
              )}
            </div>

            {/* Deskripsi Lengkap */}
            <div className="olshop-popup-section">
              <h3 className="olshop-popup-section-title">Deskripsi Pengerjaan</h3>
              <p className="olshop-popup-desc">
                {item.description || 'Belum ada catatan deskripsi pengerjaan.'}
              </p>
            </div>

            {/* Info File Google Drive — HANYA TAMPIL DI MODE ADMIN (disembunyikan di Mode Viewer) */}
            {isAdmin && activePhoto && (
              <div className="olshop-popup-section olshop-popup-fileinfo">
                <h3 className="olshop-popup-section-title">
                  <HardDrive
                    size={14}
                    style={{ verticalAlign: 'middle', marginRight: '6px' }}
                  />
                  Informasi Arsip Google Drive (Khusus Admin)
                </h3>
                <div className="olshop-fileinfo-rows">
                  <div>
                    <span>Nama File</span>
                    <strong>{activePhoto.name}</strong>
                  </div>
                  <div>
                    <span>Ukuran File</span>
                    <strong>{formatFileSize(activePhoto.size)}</strong>
                  </div>
                  <div>
                    <span>Waktu Upload</span>
                    <strong>
                      {activePhoto.createdTime
                        ? formatDateTime(activePhoto.createdTime)
                        : '-'}
                    </strong>
                  </div>
                  {photos.length > 1 && (
                    <div>
                      <span>Total Foto di Kegiatan Ini</span>
                      <strong>{photos.length} foto</strong>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer aksi sticky di bawah pop-up */}
        <div className="olshop-popup-footer">
          <div className="olshop-popup-footer-group">
            <button
              type="button"
              className="btn btn--wa btn--sm"
              onClick={handleShareWhatsApp}
              title="Bagikan ringkasan dokumentasi via WhatsApp"
            >
              <Share2 size={14} /> Bagikan WA
            </button>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={handleCopySummary}
              title="Salin ringkasan teks"
            >
              {copiedSummary ? <Check size={14} /> : <Copy size={14} />}{' '}
              {copiedSummary ? 'Tersalin' : 'Salin'}
            </button>
            <a
              href={activePhoto?.url}
              download={activePhoto?.name}
              className="btn btn--outline btn--sm"
              title="Unduh foto ini"
            >
              <Download size={14} /> Unduh
            </a>
            {isAdmin && activePhoto?.webViewLink && (
              <a
                href={activePhoto.webViewLink}
                target="_blank"
                rel="noreferrer"
                className="btn btn--outline btn--sm"
              >
                <ExternalLink size={14} /> Drive
              </a>
            )}
          </div>

          {isAdmin && (
            <div className="olshop-popup-footer-group">
              {onToggleStatus && (
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  disabled={togglingStatus}
                  onClick={() => onToggleStatus(item)}
                >
                  {isOngoing ? (
                    <>
                      <CheckCircle2 size={14} />{' '}
                      {togglingStatus ? 'Menyimpan…' : 'Tandai Selesai'}
                    </>
                  ) : (
                    <>
                      <Hourglass size={14} />{' '}
                      {togglingStatus ? 'Menyimpan…' : 'Set Berlangsung'}
                    </>
                  )}
                </button>
              )}
              {onEdit && (
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => onEdit(item)}
                >
                  <Pencil size={14} /> Edit
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onDelete(item)}
                  title="Hapus kegiatan"
                  aria-label="Hapus kegiatan"
                  style={{ color: 'var(--accent)' }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
