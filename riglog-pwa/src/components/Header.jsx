import { useState, useEffect } from 'react'
import { Upload, ShieldCheck, Lock, LogOut, Clock } from 'lucide-react'

const formatRealtimeDate = (date) =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)

const formatRealtimeTime = (date) =>
  new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(/\./g, ':')

/**
 * Header — Top bar ringkas dengan jam & tanggal realtime di bagian atas tengah,
 * kontrol Mode Admin, dan pintasan upload foto.
 */
function Header({
  isAdmin,
  onGoHome,
  onGoProfile,
  onLogoutAdmin,
  onNavigateUpload,
}) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="header header--with-clock">
      <div
        className="header-brand-wrap"
        onClick={onGoHome}
        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}
      >
        <span className="brand display">RIGLOG</span>
      </div>

      {/* Tanggal & Jam Realtime di Bagian Atas Tengah (ringkas & jelas di HP) */}
      <div className="header-clock" aria-live="off" title="Waktu sekarang (realtime)">
        <Clock size={12} className="header-clock__icon" />
        <span className="header-clock__date">{formatRealtimeDate(now)}</span>
        <span className="header-clock__sep">·</span>
        <span className="header-clock__time">{formatRealtimeTime(now)}</span>
      </div>

      <div className="header-right-actions">
        {isAdmin ? (
          <div className="admin-menu-wrap">
            <button
              type="button"
              className="admin-pill admin-pill--active"
              onClick={onGoProfile}
              title="Arahkan kursor untuk keluar Mode Admin"
            >
              <ShieldCheck size={14} /> Admin Aktif
            </button>

            <div className="admin-dropdown-bridge">
              <div className="admin-dropdown-popup">
                <button
                  type="button"
                  className="admin-dropdown-logout-btn"
                  onClick={onLogoutAdmin}
                >
                  <LogOut size={14} /> Keluar Mode Admin
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="admin-pill"
            onClick={onGoProfile}
            title="Mode Pengunjung — Klik untuk login Admin"
          >
            <Lock size={14} /> Login Admin
          </button>
        )}

        {isAdmin && onNavigateUpload && (
          <button
            type="button"
            className="btn btn--primary btn--sm header-cta"
            onClick={onNavigateUpload}
            title="Upload Foto ke Google Drive"
          >
            <Upload size={15} /> Upload Foto
          </button>
        )}
      </div>
    </header>
  )
}

export default Header
