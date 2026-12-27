import { useEffect } from 'react'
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
} from 'lucide-react'
import { formatWorkDate, formatFileSize } from './ActivityCard'
import { formatDateTime } from '../../utils/helpers'

/**
 * ActivityDetailModal — Pop-up detail pengerjaan bergaya olshop yang bisa di-scroll.
 * Menampilkan foto + highlight rincian pengerjaan (Status, Tanggal, Jam, Lokasi,
 * Durasi Pengerjaan, Deskripsi, serta info file) tanpa pindah halaman.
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
  useEffect(() => {
    if (!item) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose && onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [item, onClose])

  if (!item) return null

  const isImage = (item.mimeType || '').startsWith('image/')
  const isOngoing = item.status === 'ongoing'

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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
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
          {/* Foto utama */}
          <div className="olshop-popup-media">
            {isImage ? (
              <img
                src={item.url}
                alt={item.description || item.name}
                className="olshop-popup-img"
              />
            ) : (
              <div className="drive-photo-card__file-fallback" style={{ padding: '48px 16px' }}>
                <FileText size={48} />
                <p>{item.name}</p>
              </div>
            )}
          </div>

          {/* Highlight Informasi Pengerjaan */}
          <div className="olshop-popup-body">
            <h2 className="olshop-popup-title">
              {item.description || item.name}
            </h2>

            {/* Grid Highlight Spesifikasi Pengerjaan */}
            <div className="olshop-spec-grid">
              <div className="olshop-spec-item">
                <div className="olshop-spec-label">
                  <Calendar size={14} /> Tanggal
                </div>
                <div className="olshop-spec-val">
                  {formatWorkDate(item.workDate)}
                </div>
              </div>

              <div className="olshop-spec-item">
                <div className="olshop-spec-label">
                  <Clock size={14} /> Jam
                </div>
                <div className="olshop-spec-val">
                  {item.workTime || '-'}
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

              <div className="olshop-spec-item">
                <div className="olshop-spec-label">
                  <Timer size={14} /> Durasi Pengerjaan
                </div>
                <div className="olshop-spec-val">
                  {item.duration || 'Belum diisi'}
                </div>
              </div>
            </div>

            {/* Deskripsi Lengkap */}
            <div className="olshop-popup-section">
              <h3 className="olshop-popup-section-title">Deskripsi Pengerjaan</h3>
              <p className="olshop-popup-desc">
                {item.description || 'Belum ada catatan deskripsi pengerjaan.'}
              </p>
            </div>

            {/* Info File Google Drive */}
            <div className="olshop-popup-section olshop-popup-fileinfo">
              <h3 className="olshop-popup-section-title">
                <HardDrive size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Informasi Arsip Google Drive
              </h3>
              <div className="olshop-fileinfo-rows">
                <div>
                  <span>Nama File</span>
                  <strong>{item.name}</strong>
                </div>
                <div>
                  <span>Ukuran File</span>
                  <strong>{formatFileSize(item.size)}</strong>
                </div>
                <div>
                  <span>Waktu Upload</span>
                  <strong>
                    {item.createdTime ? formatDateTime(item.createdTime) : '-'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer aksi sticky di bawah pop-up */}
        <div className="olshop-popup-footer">
          <div className="olshop-popup-footer-group">
            <a
              href={item.url}
              download={item.name}
              className="btn btn--outline btn--sm"
            >
              <Download size={14} /> Unduh
            </a>
            <a
              href={item.webViewLink}
              target="_blank"
              rel="noreferrer"
              className="btn btn--outline btn--sm"
            >
              <ExternalLink size={14} /> Drive
            </a>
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
