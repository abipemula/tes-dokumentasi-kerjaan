import { useState, useEffect } from 'react'
import {
  Shield,
  ShieldCheck,
  Lock,
  LogOut,
  Copy,
  Check,
  Save,
  Camera,
  Play,
  Cpu,
  ImagePlus,
  RotateCcw,
  AlertCircle,
  Link2,
  Navigation,
  Plus,
  Trash2,
} from 'lucide-react'
import userService from '../services/userService'
import authService from '../services/authService'
import settingsService, { readCachedSettings } from '../services/settingsService'
import uploadService from '../services/uploadService'
import { BOTTOM_TABS, NAV_ICON_CATALOG } from '../components/BottomNav'

const NAV_ICON_CHOICES = Object.keys(NAV_ICON_CATALOG)

/**
 * ProfilePage — Profil Pengelola & Kontrol Akses Mode Admin.
 * Semua elemen RigLog, merk/brand, logo brand, dan teks TA telah dihapus.
 * Tautan media sosial dikosongkan dulu dan bisa ditambah/diedit nanti oleh Admin.
 */
export default function ProfilePage({ isAdmin, onAuthChange, onReplaySplash }) {
  const initialSettings = readCachedSettings()
  const [profile, setProfile] = useState(() => ({
    ...initialSettings.profile,
    userId: userService.getUserIdentifier(),
  }))
  const [username, setUsername] = useState(profile.username || 'Admin')
  const [role, setRole] = useState(profile.role || 'Pengelola')
  const [storeBranch, setStoreBranch] = useState(profile.storeBranch || '')
  const [bio, setBio] = useState(profile.bio || '')
  const [avatar, setAvatar] = useState(profile.avatar || null)
  const [navIcons, setNavIcons] = useState(initialSettings.navIcons || {})
  const [socialMedia, setSocialMedia] = useState(
    initialSettings.socialMedia || [],
  )

  const [passwordInput, setPasswordInput] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [saving, setSaving] = useState(false)
  const [savingSocials, setSavingSocials] = useState(false)
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    settingsService.getSettings().then((res) => {
      if (res?.success && res?.data) {
        const p = res.data.profile || {}
        setProfile({ ...p, userId: userService.getUserIdentifier() })
        setUsername(p.username || 'Admin')
        setRole(p.role || 'Pengelola')
        setStoreBranch(p.storeBranch || '')
        setBio(p.bio || '')
        setAvatar(p.avatar || null)
        setNavIcons(res.data.navIcons || {})
        if (Array.isArray(res.data.socialMedia)) {
          setSocialMedia(res.data.socialMedia)
        }
      }
    })
  }, [])

  const showToast = (msg, isError = false) => {
    if (isError) {
      setErrorMsg(msg)
      setTimeout(() => setErrorMsg(''), 3500)
    } else {
      setFeedback(msg)
      setTimeout(() => setFeedback(''), 3500)
    }
  }

  const handleLoginAdmin = async (e) => {
    e.preventDefault()
    setAuthError('')
    try {
      setAuthLoading(true)
      await authService.login(passwordInput)
      setPasswordInput('')
      if (onAuthChange) onAuthChange(true)
      showToast('Berhasil masuk Mode Admin!')
    } catch (err) {
      setAuthError(err.message || 'Password admin salah.')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogoutAdmin = () => {
    authService.logout()
    if (onAuthChange) onAuthChange(false)
    showToast('Keluar dari Mode Admin. Aplikasi kembali ke mode tampilan publik.')
  }

  const handleCopyId = () => {
    if (profile.userId) {
      navigator.clipboard.writeText(profile.userId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleAvatarChange = async (e) => {
    if (!isAdmin) return
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      showToast('Ukuran gambar avatar maksimal 5MB.', true)
      return
    }
    try {
      const uploaded = await uploadService.uploadImage(file)
      const url = uploaded.data?.url
      if (url) {
        setAvatar(url)
        await settingsService.updateSettings({
          profile: { ...profile, avatar: url },
        })
        setProfile((p) => ({ ...p, avatar: url }))
        showToast('Foto profil berhasil diperbarui.')
      }
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah foto profil.', true)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!isAdmin) return
    try {
      setSaving(true)
      const updatedProfile = {
        username: username.trim() || 'Admin',
        role: role.trim() || 'Pengelola',
        storeBranch: storeBranch.trim(),
        bio: bio.trim(),
        avatar,
      }
      const res = await settingsService.updateSettings({
        profile: updatedProfile,
      })
      setProfile({
        ...res.data.profile,
        userId: userService.getUserIdentifier(),
      })
      userService.saveUserProfile(updatedProfile)
      showToast('Profil berhasil disimpan!')
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan profil.', true)
    } finally {
      setSaving(false)
    }
  }

  const handleSelectNavIconPreset = async (tabId, iconName) => {
    if (!isAdmin) return
    try {
      const nextIcons = { ...navIcons, [tabId]: iconName }
      await settingsService.updateSettings({ navIcons: nextIcons })
      setNavIcons(nextIcons)
      showToast(`Ikon navbar "${tabId}" berhasil diperbarui!`)
    } catch (err) {
      showToast(err.message || 'Gagal mengubah ikon navbar.', true)
    }
  }

  const handleUploadNavIcon = async (tabId, e) => {
    if (!isAdmin) return
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 1024 * 1024) {
      showToast('Ukuran ikon navbar maksimal 1MB.', true)
      return
    }
    try {
      const uploaded = await uploadService.uploadImage(file)
      const url = uploaded.data?.url
      if (!url) return
      const nextIcons = { ...navIcons, [tabId]: url }
      await settingsService.updateSettings({ navIcons: nextIcons })
      setNavIcons(nextIcons)
      showToast(`Ikon gambar navbar "${tabId}" berhasil diterapkan!`)
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah ikon navbar.', true)
    }
  }

  const handleResetNavIcon = async (tabId) => {
    if (!isAdmin) return
    try {
      const nextIcons = { ...navIcons }
      delete nextIcons[tabId]
      await settingsService.updateSettings({ navIcons: nextIcons })
      setNavIcons(nextIcons)
      showToast(`Ikon navbar "${tabId}" dikembalikan ke default.`)
    } catch (err) {
      showToast(err.message || 'Gagal mereset ikon navbar.', true)
    }
  }

  const handleSocialChange = (index, field, value) => {
    setSocialMedia((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], [field]: value }
      return copy
    })
  }

  const handleAddSocialRow = () => {
    setSocialMedia((prev) => [
      ...prev,
      { id: `sos-${Date.now()}`, name: '', handle: '', url: '' },
    ])
  }

  const handleRemoveSocialRow = (index) => {
    setSocialMedia((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSaveSocialMedia = async (e) => {
    e.preventDefault()
    if (!isAdmin) return
    try {
      setSavingSocials(true)
      const cleaned = socialMedia.filter(
        (s) => (s.name || '').trim() && (s.url || '').trim(),
      )
      await settingsService.updateSettings({ socialMedia: cleaned })
      setSocialMedia(cleaned)
      showToast('Tautan media sosial berhasil disimpan!')
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan tautan media sosial.', true)
    } finally {
      setSavingSocials(false)
    }
  }

  return (
    <div className="profile-page">
      <section className="masthead">
        <div className="masthead-top-row">
          <div>
            <h1 className="display">Profil &amp; Pengaturan</h1>
            <p className="lede">
              Pengelolaan profil dan akses Mode Admin.
            </p>
          </div>
          {onReplaySplash && (
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={onReplaySplash}
            >
              <Play size={14} /> Putar Ulang Intro
            </button>
          )}
        </div>
      </section>

      {feedback && (
        <div className="toast toast--success">
          <Check size={18} /> {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="toast toast--error">
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* Kartu Profil Pengelola */}
      <div className="profile-card">
        <div className="profile-card-top">
          <div className="avatar-wrap">
            {avatar ? (
              <img
                src={avatar}
                alt={profile.username}
                className="avatar-img"
              />
            ) : (
              <div className="avatar-placeholder">
                <Shield size={36} stroke="var(--accent)" />
              </div>
            )}
            {isAdmin && (
              <label
                htmlFor="avatar-file-input"
                className="avatar-upload-btn"
                title="Unggah foto profil"
              >
                <Camera size={14} />
                <input
                  id="avatar-file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden-file-input"
                />
              </label>
            )}
          </div>

          <div className="profile-identity">
            <h2 className="display">{profile.username || 'Admin'}</h2>
            <p className="type">
              {profile.role || 'Pengelola'}
              {profile.storeBranch ? (
                <>
                  {' '}
                  · <strong>{profile.storeBranch}</strong>
                </>
              ) : null}
            </p>
            {profile.bio && (
              <p className="lede" style={{ fontSize: '0.84rem', marginTop: '4px' }}>
                {profile.bio}
              </p>
            )}
            <div className="profile-id-row">
              <span className="mono-badge">Device ID: {profile.userId}</span>
              <button
                type="button"
                className="icon-btn"
                onClick={handleCopyId}
                title="Salin Device ID"
              >
                {copied ? (
                  <Check size={14} color="var(--accent)" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Panel Otorisasi Admin */}
      {!isAdmin ? (
        <section className="detail-section admin-login-box">
          <h2>
            <Lock size={17} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Login Mode Admin
          </h2>
          <p className="lede" style={{ maxWidth: '100%', marginBottom: '14px' }}>
            Masuk sebagai <strong>Admin</strong> untuk mengunggah atau menghapus foto dokumentasi di Google Drive serta mengubah pengaturan aplikasi.
          </p>

          <form onSubmit={handleLoginAdmin} className="admin-login-form">
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="admin-pass" className="form-label">
                Masukkan Password Admin
              </label>
              <input
                id="admin-pass"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Masukkan password admin..."
                className="form-input"
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={authLoading}
            >
              <ShieldCheck size={16} />{' '}
              {authLoading ? 'Memverifikasi…' : 'Masuk Mode Admin'}
            </button>
          </form>

          {authError && (
            <p
              className="form-error"
              style={{
                marginTop: '8px',
                color: 'var(--accent)',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {authError}
            </p>
          )}
        </section>
      ) : (
        <>
          <div className="admin-badge-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ShieldCheck size={20} color="#059669" />
              <div>
                <strong>Mode Admin Aktif</strong>
                <div style={{ fontSize: '0.8rem', color: 'var(--steel)' }}>
                  Anda dapat mengunggah/menghapus foto dokumentasi serta mengelola profil dan pengaturan aplikasi.
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={handleLogoutAdmin}
            >
              <LogOut size={14} /> Keluar Mode Admin
            </button>
          </div>

          {/* Form Edit Profil */}
          <form onSubmit={handleSaveProfile} className="profile-form">
            <h3 className="section-title">Edit Profil Pengelola</h3>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="prof-name" className="form-label">
                  Nama Lengkap
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="prof-role" className="form-label">
                  Jabatan / Peran
                </label>
                <input
                  id="prof-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="prof-branch" className="form-label">
                Lokasi / Nama Usaha
              </label>
              <input
                id="prof-branch"
                type="text"
                value={storeBranch}
                onChange={(e) => setStoreBranch(e.target.value)}
                placeholder="Opsional"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-bio" className="form-label">
                Catatan / Keterangan
              </label>
              <textarea
                id="prof-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="Opsional"
                className="form-textarea"
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary"
              disabled={saving}
            >
              <Save size={16} /> {saving ? 'Menyimpan…' : 'Simpan Profil'}
            </button>
          </form>

          {/* Pengaturan Ikon Bottom Navbar */}
          <section className="detail-section">
            <h2>
              <Navigation
                size={17}
                style={{ verticalAlign: 'middle', marginRight: '8px' }}
              />
              Pengaturan Ikon Bottom Navbar
            </h2>
            <p className="lede" style={{ maxWidth: '100%', marginBottom: '16px' }}>
              Pilih ikon preset atau unggah gambar ikon kustom untuk setiap tab navigasi di bawah layar.
            </p>

            <div className="nav-icon-picker-grid">
              {BOTTOM_TABS.map((tab) => {
                const currentVal = navIcons[tab.id] || tab.defaultIcon
                const isCustomImg =
                  typeof currentVal === 'string' &&
                  (currentVal.startsWith('http') ||
                    currentVal.startsWith('/') ||
                    currentVal.startsWith('data:image'))
                const PreviewIcon =
                  (!isCustomImg && NAV_ICON_CATALOG[currentVal]) ||
                  NAV_ICON_CATALOG[tab.defaultIcon] ||
                  Cpu
                const navInputId = `nav-icon-upload-${tab.id}`

                return (
                  <div key={tab.id} className="nav-icon-setting-card">
                    <div className="nav-icon-setting-card__head">
                      <span className="nav-icon-preview">
                        {isCustomImg ? (
                          <img
                            src={currentVal}
                            alt={tab.label}
                            className="bottom-nav__custom-img"
                          />
                        ) : (
                          <PreviewIcon size={20} color="var(--accent)" />
                        )}
                      </span>
                      <strong>{tab.label}</strong>
                    </div>

                    <select
                      className="form-select"
                      value={isCustomImg ? tab.defaultIcon : currentVal}
                      onChange={(e) =>
                        handleSelectNavIconPreset(tab.id, e.target.value)
                      }
                    >
                      {NAV_ICON_CHOICES.map((iconKey) => (
                        <option key={iconKey} value={iconKey}>
                          Ikon: {iconKey}
                        </option>
                      ))}
                    </select>

                    <div className="brand-setting-card__actions">
                      <label htmlFor={navInputId} className="btn btn--outline btn--sm">
                        <ImagePlus size={13} /> Upload
                        <input
                          id={navInputId}
                          type="file"
                          accept="image/*"
                          className="hidden-file-input"
                          onChange={(e) => handleUploadNavIcon(tab.id, e)}
                        />
                      </label>
                      {navIcons[tab.id] && (
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => handleResetNavIcon(tab.id)}
                        >
                          <RotateCcw size={13} /> Reset
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Tautan Media Sosial (Dikosongkan dulu, bisa ditambah kapan saja) */}
          <form onSubmit={handleSaveSocialMedia} className="profile-form">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <h3 className="section-title" style={{ margin: 0 }}>
                <Link2
                  size={17}
                  style={{ verticalAlign: 'middle', marginRight: '8px' }}
                />
                Tautan Media Sosial (Footer)
              </h3>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={handleAddSocialRow}
              >
                <Plus size={14} /> Tambah Tautan
              </button>
            </div>

            {socialMedia.length === 0 ? (
              <p className="lede" style={{ maxWidth: '100%' }}>
                Belum ada tautan media sosial. Klik <strong>Tambah Tautan</strong> jika ingin menambahkan nanti.
              </p>
            ) : (
              <div className="multi-rows">
                {socialMedia.map((sos, idx) => (
                  <div key={sos.id || idx} className="social-edit-row">
                    <div className="form-group">
                      <label className="form-label">Nama Platform</label>
                      <input
                        type="text"
                        className="form-input"
                        value={sos.name || ''}
                        onChange={(e) =>
                          handleSocialChange(idx, 'name', e.target.value)
                        }
                        placeholder="Instagram / YouTube / dll."
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Handle / Label</label>
                      <input
                        type="text"
                        className="form-input"
                        value={sos.handle || ''}
                        onChange={(e) =>
                          handleSocialChange(idx, 'handle', e.target.value)
                        }
                        placeholder="@username"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">URL Tautan</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="url"
                          className="form-input"
                          value={sos.url || ''}
                          onChange={(e) =>
                            handleSocialChange(idx, 'url', e.target.value)
                          }
                          placeholder="https://..."
                          required
                        />
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleRemoveSocialRow(idx)}
                          title="Hapus baris"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="btn btn--primary"
              disabled={savingSocials}
            >
              <Save size={16} />{' '}
              {savingSocials ? 'Menyimpan…' : 'Simpan Tautan Media Sosial'}
            </button>
          </form>
        </>
      )}
    </div>
  )
}
