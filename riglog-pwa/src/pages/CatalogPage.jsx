import { useState, useEffect, useCallback } from 'react'
import {
  Images,
  ShieldCheck,
  Lock,
  ArrowRight,
  Shuffle,
  Calendar,
  Clock,
  MapPin,
  Timer,
  Loader,
  ExternalLink,
  X,
} from 'lucide-react'
import uploadService from '../services/uploadService'

const pickRandomPhotos = (list, count = 3) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, count)
}

const formatWorkDate = (dateStr) => {
  if (!dateStr) return ''
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

/**
 * CatalogPage (Beranda) — Menampilkan 3 Highlight Foto Acak dari folder Google Drive
 * serta pintasan cepat menuju Galeri Gudang dan Mode Admin.
 */
export default function CatalogPage({ onNavigate, isAdmin = false }) {
  const [allPhotos, setAllPhotos] = useState([])
  const [highlights, setHighlights] = useState([])
  const [folderName, setFolderName] = useState('Dokum Alat')
  const [loading, setLoading] = useState(true)
  const [previewPhoto, setPreviewPhoto] = useState(null)

  const loadHighlights = useCallback(async () => {
    try {
      setLoading(true)
      const res = await uploadService.listDriveFiles(100)
      if (res?.success && Array.isArray(res.data)) {
        const images = res.data.filter((f) =>
          (f.mimeType || '').startsWith('image/'),
        )
        setAllPhotos(images)
        setHighlights(pickRandomPhotos(images, 3))
        if (res.folder?.name) setFolderName(res.folder.name)
      }
    } catch {
      // tetap tampilkan beranda meski offline
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHighlights()
  }, [loadHighlights])

  const handleReshuffle = () => {
    setHighlights(pickRandomPhotos(allPhotos, 3))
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
                  Mode Admin Aktif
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
            <h1 className="display">Beranda</h1>
            <p className="lede">
              Ringkasan dokumentasi foto pekerjaan dari folder Google Drive{' '}
              <strong>{folderName}</strong>.
            </p>
          </div>
        </div>

        <div
          style={{
            marginTop: '18px',
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate && onNavigate('Warehouse')}
          >
            <Images size={16} /> Buka Semua Foto ({allPhotos.length}){' '}
            <ArrowRight size={15} />
          </button>

          {!isAdmin && (
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => onNavigate && onNavigate('Profile')}
            >
              <Lock size={15} /> Login Mode Admin
            </button>
          )}
        </div>
      </section>

      {/* Highlight Acak 3 Foto */}
      <section style={{ marginTop: '24px' }}>
        <div className="list-head">
          <h2 className="highlight-heading">
            <Images size={19} /> Highlight Dokumentasi (Acak)
          </h2>
          {allPhotos.length > 3 && (
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={handleReshuffle}
            >
              <Shuffle size={14} /> Acak Ulang
            </button>
          )}
        </div>

        {loading && (
          <div className="state-box">
            <Loader size={26} className="spin" />
            <p>Memuat highlight foto dari Google Drive…</p>
          </div>
        )}

        {!loading && highlights.length === 0 && (
          <div className="state-box">
            <Images size={34} stroke="var(--steel)" />
            <h3>Belum ada foto dokumentasi</h3>
            <p className="lede">
              Buka halaman <strong>Gudang</strong> untuk mengunggah foto pertama ke Google Drive.
            </p>
          </div>
        )}

        {!loading && highlights.length > 0 && (
          <div className="beranda-highlight-grid">
            {highlights.map((photo) => (
              <article key={photo.id} className="drive-photo-card">
                <button
                  type="button"
                  className="drive-photo-card__media"
                  onClick={() => setPreviewPhoto(photo)}
                  title={`Lihat foto ${photo.name}`}
                >
                  <img
                    src={photo.url}
                    alt={photo.description || photo.name}
                    loading="lazy"
                    className="drive-photo-card__img"
                  />
                </button>
                <div className="drive-photo-card__body">
                  <div className="drive-card-badges">
                    {photo.workDate && (
                      <span className="drive-work-date-pill">
                        <Calendar size={11} /> {formatWorkDate(photo.workDate)}
                      </span>
                    )}
                    {photo.workTime && (
                      <span className="drive-time-pill">
                        <Clock size={11} /> {photo.workTime}
                      </span>
                    )}
                  </div>
                  <div className="drive-photo-card__name" title={photo.name}>
                    {photo.description || photo.name}
                  </div>
                  {(photo.location || photo.duration) && (
                    <div className="drive-activity-meta-list">
                      {photo.location && (
                        <div className="drive-activity-meta-item" title={photo.location}>
                          <MapPin size={12} />
                          <span>{photo.location}</span>
                        </div>
                      )}
                      {photo.duration && (
                        <div className="drive-activity-meta-item" title={photo.duration}>
                          <Timer size={12} />
                          <span>Durasi: {photo.duration}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {photo.description && (
                    <div className="drive-photo-card__subname" title={photo.name}>
                      {photo.name}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Pratinjau Foto di Beranda */}
      {previewPhoto && (
        <div
          className="drive-lightbox-backdrop"
          onClick={() => setPreviewPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${previewPhoto.name}`}
        >
          <div
            className="drive-lightbox-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drive-lightbox-head">
              <div className="drive-lightbox-title-wrap">
                <strong className="drive-lightbox-title">
                  {previewPhoto.description || previewPhoto.name}
                </strong>
                <span className="drive-lightbox-sub">
                  {previewPhoto.workDate
                    ? `Tanggal: ${formatWorkDate(previewPhoto.workDate)}`
                    : ''}
                  {previewPhoto.workTime ? ` · Jam: ${previewPhoto.workTime}` : ''}
                  {previewPhoto.location ? ` · Lokasi: ${previewPhoto.location}` : ''}
                  {previewPhoto.duration ? ` · Durasi: ${previewPhoto.duration}` : ''}
                  {!previewPhoto.workTime && !previewPhoto.location && !previewPhoto.duration
                    ? ` · ${previewPhoto.name}`
                    : ''}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <a
                  href={previewPhoto.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--outline btn--sm"
                >
                  <ExternalLink size={14} /> Buka Drive
                </a>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setPreviewPhoto(null)}
                  aria-label="Tutup pratinjau"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="drive-lightbox-stage">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.description || previewPhoto.name}
                className="drive-lightbox-img"
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
