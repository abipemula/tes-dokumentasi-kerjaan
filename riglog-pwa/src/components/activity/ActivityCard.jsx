import {
  Calendar,
  Clock,
  MapPin,
  Timer,
  Pencil,
  Trash2,
  FileText,
  CheckCircle2,
  Hourglass,
} from 'lucide-react'

export const formatWorkDate = (dateStr) => {
  if (!dateStr) return '-'
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

export const formatFileSize = (bytes) => {
  const n = Number(bytes || 0)
  if (!n) return '-'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * ActivityCard — Kartu dokumentasi ringan bergaya katalog olshop.
 * Klik kartu membuka pop-up detail pengerjaan yang bisa di-scroll (bukan foto polos).
 */
export default function ActivityCard({
  item,
  isAdmin = false,
  onSelect,
  onEdit,
  onDelete,
}) {
  const isImage = (item.mimeType || '').startsWith('image/')
  const isOngoing = item.status === 'ongoing'

  return (
    <article
      className="drive-photo-card olshop-doc-card"
      onClick={() => onSelect && onSelect(item)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect && onSelect(item)
        }
      }}
      aria-label={`Lihat rincian kegiatan ${item.description || item.name}`}
    >
      <div className="drive-photo-card__media">
        {isImage ? (
          <img
            src={item.url}
            alt={item.description || item.name}
            loading="lazy"
            decoding="async"
            className="drive-photo-card__img"
          />
        ) : (
          <div className="drive-photo-card__file-fallback">
            <FileText size={30} />
            <span>{item.mimeType}</span>
          </div>
        )}

        <span
          className={`olshop-status-tag ${
            isOngoing ? 'olshop-status-tag--ongoing' : 'olshop-status-tag--done'
          }`}
        >
          {isOngoing ? (
            <>
              <Hourglass size={11} /> Berlangsung
            </>
          ) : (
            <>
              <CheckCircle2 size={11} /> Selesai
            </>
          )}
        </span>
      </div>

      <div className="drive-photo-card__body">
        <div className="drive-card-badges">
          {item.workDate && (
            <span className="drive-work-date-pill">
              <Calendar size={11} /> {formatWorkDate(item.workDate)}
            </span>
          )}
          {item.workTime && (
            <span className="drive-time-pill">
              <Clock size={11} /> {item.workTime}
            </span>
          )}
        </div>

        <h3 className="olshop-doc-card__title" title={item.description || item.name}>
          {item.description || item.name}
        </h3>

        <div className="drive-activity-meta-list">
          <div className="drive-activity-meta-item" title={item.location || 'Lokasi belum diisi'}>
            <MapPin size={12} />
            <span>{item.location || 'Lokasi belum diisi'}</span>
          </div>
          {item.duration && (
            <div className="drive-activity-meta-item" title={item.duration}>
              <Timer size={12} />
              <span>Durasi: {item.duration}</span>
            </div>
          )}
        </div>

        <div className="olshop-doc-card__footer">
          <span className="olshop-doc-card__hint">Lihat detail →</span>
          {isAdmin && (
            <div
              className="olshop-doc-card__admin-btns"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="icon-btn"
                onClick={() => onEdit && onEdit(item)}
                title="Edit kegiatan"
                aria-label={`Edit ${item.name}`}
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onDelete && onDelete(item)}
                title="Hapus kegiatan"
                aria-label={`Hapus ${item.name}`}
                style={{ color: 'var(--accent)' }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
