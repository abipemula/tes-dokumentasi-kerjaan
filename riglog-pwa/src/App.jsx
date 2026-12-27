import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import Header from './components/Header.jsx'
import BottomNav from './components/BottomNav.jsx'
import Footer from './components/Footer.jsx'
import CatalogPage from './pages/CatalogPage.jsx'
import StockLogsPage from './pages/StockLogsPage.jsx'
import WarehousePage from './pages/WarehousePage.jsx'
import ServicePage from './pages/ServicePage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import PWABadge from './components/PWABadge.jsx'
import SplashScreen from './components/common/SplashScreen.jsx'
import ActivityDetailModal from './components/activity/ActivityDetailModal.jsx'
import ActivityFormModal from './components/activity/ActivityFormModal.jsx'
import ReportExportModal from './components/activity/ReportExportModal.jsx'
import ConfirmModal from './components/modals/ConfirmModal.jsx'
import authService from './services/authService.js'
import uploadService from './services/uploadService.js'
import serviceLogService from './services/serviceLogService.js'
import {
  hydrateOfflineStore,
  getPendingSyncCount,
  syncPendingOfflineQueue,
} from './services/offlineSyncService.js'
import './App.css'

const VALID_TABS = new Set(['Catalog', 'StockLogs', 'Warehouse', 'Service', 'Profile'])
const TAB_HASH = {
  Catalog: '#beranda',
  StockLogs: '#berlangsung',
  Warehouse: '#galeri',
  Service: '#servis',
  Profile: '#profil',
}

function App() {
  const [showSplash, setShowSplash] = useState(true)
  const [tab, setTab] = useState('Catalog')
  const [detailItemId, setDetailItemId] = useState(null)
  const [isAdmin, setIsAdmin] = useState(() => authService.isLoggedIn())

  // State terpusat untuk semua foto kegiatan (berbagi antar Beranda, Berlangsung, Galeri agar instan & enteng)
  const [activities, setActivities] = useState([])
  const [folderName, setFolderName] = useState('Dokum Alat')
  const [loadingActivities, setLoadingActivities] = useState(true)
  const [toast, setToast] = useState({ type: '', message: '' })

  // State khusus Admin: pencatatan servis alat & modal rekap export (.xlsx / .pdf)
  const [services, setServices] = useState([])
  const [loadingServices, setLoadingServices] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  // Modal CRUD (Create / Edit / Delete / Toggle Status)
  const [formModal, setFormModal] = useState({
    open: false,
    mode: 'create',
    defaultStatus: 'completed',
    item: null,
  })
  const [submittingForm, setSubmittingForm] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingStatus, setTogglingStatus] = useState(false)

  // Riwayat navigasi sinkron untuk Desktop (Alt + Kiri/Kanan) & Mobile (Tombol Kembali)
  const navStackRef = useRef([{ tab: 'Catalog', detailItemId: null, navIndex: 0, epoch: 1 }])
  const navIndexRef = useRef(0)
  const epochRef = useRef(1)
  const resettingHistoryRef = useRef(false)
  const formOpenRef = useRef(false)

  useEffect(() => {
    formOpenRef.current = formModal.open
  }, [formModal.open])

  const showNotice = useCallback((message, type = 'success') => {
    setToast({ type, message })
    setTimeout(() => {
      setToast((curr) => (curr.message === message ? { type: '', message: '' } : curr))
    }, 4000)
  }, [])

  const fetchActivities = useCallback(async () => {
    try {
      setLoadingActivities(true)
      const res = await uploadService.listDriveFiles(100)
      if (res?.success) {
        const sorted = (Array.isArray(res.data) ? res.data : []).sort(
          (a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0),
        )
        setActivities(sorted)
        if (res.folder?.name) setFolderName(res.folder.name)
      }
    } catch (err) {
      showNotice(err.message || 'Gagal memuat foto dari Google Drive.', 'error')
    } finally {
      setLoadingActivities(false)
    }
  }, [showNotice])

  useEffect(() => {
    fetchActivities()
  }, [fetchActivities])

  const fetchServices = useCallback(async () => {
    if (!authService.isLoggedIn()) {
      setServices([])
      return
    }
    try {
      setLoadingServices(true)
      const res = await serviceLogService.list()
      if (res?.success && Array.isArray(res.data)) {
        setServices(res.data)
      }
    } catch {
      // ignore if not admin or offline
    } finally {
      setLoadingServices(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) {
      fetchServices()
    } else {
      setServices([])
      if (tab === 'Service') {
        setTab('Catalog')
      }
    }
  }, [isAdmin, fetchServices, tab])

  useEffect(() => {
    const syncAuth = () => setIsAdmin(authService.isLoggedIn())
    window.addEventListener('riglog-auth-changed', syncAuth)
    authService.verify().then((valid) => setIsAdmin(valid))
    const handleCreateService = async (payload) => {
    try {
      const res = await serviceLogService.create(payload)
      if (res?.success && res?.data) {
        setServices((prev) => [res.data, ...prev])
        showNotice('Catatan servis alat berhasil disimpan!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal menyimpan catatan servis.', 'error')
      throw err
    }
  }

  const handleUpdateService = async (id, payload) => {
    try {
      const res = await serviceLogService.update(id, payload)
      if (res?.success && res?.data) {
        setServices((prev) =>
          prev.map((item) => (item.id === id ? res.data : item)),
        )
        showNotice('Catatan servis alat berhasil diperbarui!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal memperbarui catatan servis.', 'error')
      throw err
    }
  }

  const handleDeleteService = async (id) => {
    try {
      await serviceLogService.remove(id)
      setServices((prev) => prev.filter((item) => item.id !== id))
      showNotice('Catatan servis alat berhasil dihapus.', 'success')
    } catch (err) {
      showNotice(err.message || 'Gagal menghapus catatan servis.', 'error')
      throw err
    }
  }

  return () => window.removeEventListener('riglog-auth-changed', syncAuth)
  }, [])

  useEffect(() => {
    const runSync = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        await syncPendingOfflineQueue()
      }
    }

    hydrateOfflineStore().then(() => {
      runSync()
    })

    const handleOnline = () => {
      setTimeout(runSync, 800)
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') runSync()
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('riglog-auth-changed', runSync)
    document.addEventListener('visibilitychange', handleVisibility)

    const retryTimer = setInterval(() => {
      if (
        typeof navigator !== 'undefined' &&
        navigator.onLine &&
        getPendingSyncCount() > 0
      ) {
        runSync()
      }
    }, 6000)

    const handleCreateService = async (payload) => {
    try {
      const res = await serviceLogService.create(payload)
      if (res?.success && res?.data) {
        setServices((prev) => [res.data, ...prev])
        showNotice('Catatan servis alat berhasil disimpan!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal menyimpan catatan servis.', 'error')
      throw err
    }
  }

  const handleUpdateService = async (id, payload) => {
    try {
      const res = await serviceLogService.update(id, payload)
      if (res?.success && res?.data) {
        setServices((prev) =>
          prev.map((item) => (item.id === id ? res.data : item)),
        )
        showNotice('Catatan servis alat berhasil diperbarui!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal memperbarui catatan servis.', 'error')
      throw err
    }
  }

  const handleDeleteService = async (id) => {
    try {
      await serviceLogService.remove(id)
      setServices((prev) => prev.filter((item) => item.id !== id))
      showNotice('Catatan servis alat berhasil dihapus.', 'success')
    } catch (err) {
      showNotice(err.message || 'Gagal menghapus catatan servis.', 'error')
      throw err
    }
  }

  return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('riglog-auth-changed', runSync)
      document.removeEventListener('visibilitychange', handleVisibility)
      clearInterval(retryTimer)
    }
  }, [])

  // Inisialisasi Browser History API + Listener popstate (Tombol Back HP & Browser) + Alt+Kiri/Kanan Desktop
  useEffect(() => {
    const rootEntry = {
      tab: 'Catalog',
      detailItemId: null,
      navIndex: 0,
      epoch: epochRef.current,
    }
    navStackRef.current = [rootEntry]
    navIndexRef.current = 0
    window.history.replaceState(rootEntry, '', TAB_HASH.Catalog)

    const handlePopState = (event) => {
      if (resettingHistoryRef.current) {
        resettingHistoryRef.current = false
        const freshRoot = {
          tab: 'Catalog',
          detailItemId: null,
          navIndex: 0,
          epoch: epochRef.current,
        }
        navStackRef.current = [freshRoot]
        navIndexRef.current = 0
        window.history.replaceState(freshRoot, '', TAB_HASH.Catalog)
        setTab('Catalog')
        setDetailItemId(null)
        return
      }

      const state = event.state
      if (
        state &&
        state.epoch === epochRef.current &&
        VALID_TABS.has(state.tab)
      ) {
        const idx = typeof state.navIndex === 'number' ? state.navIndex : 0
        navIndexRef.current = idx
        setTab(state.tab)
        setDetailItemId(state.detailItemId || null)
        return
      }

      // Jika riwayat lama (sebelum reset logo), paksa tetap di Beranda tanpa riwayat lama
      const fallbackRoot = {
        tab: 'Catalog',
        detailItemId: null,
        navIndex: 0,
        epoch: epochRef.current,
      }
      navStackRef.current = [fallbackRoot]
      navIndexRef.current = 0
      window.history.replaceState(fallbackRoot, '', TAB_HASH.Catalog)
      setTab('Catalog')
      setDetailItemId(null)
    }

    const handleKeyDown = (e) => {
      if (formOpenRef.current) return
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        if (navIndexRef.current > 0) {
          window.history.back()
        }
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        if (navIndexRef.current < navStackRef.current.length - 1) {
          window.history.forward()
        }
      }
    }

    window.addEventListener('popstate', handlePopState)
    window.addEventListener('keydown', handleKeyDown)
    const handleCreateService = async (payload) => {
    try {
      const res = await serviceLogService.create(payload)
      if (res?.success && res?.data) {
        setServices((prev) => [res.data, ...prev])
        showNotice('Catatan servis alat berhasil disimpan!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal menyimpan catatan servis.', 'error')
      throw err
    }
  }

  const handleUpdateService = async (id, payload) => {
    try {
      const res = await serviceLogService.update(id, payload)
      if (res?.success && res?.data) {
        setServices((prev) =>
          prev.map((item) => (item.id === id ? res.data : item)),
        )
        showNotice('Catatan servis alat berhasil diperbarui!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal memperbarui catatan servis.', 'error')
      throw err
    }
  }

  const handleDeleteService = async (id) => {
    try {
      await serviceLogService.remove(id)
      setServices((prev) => prev.filter((item) => item.id !== id))
      showNotice('Catatan servis alat berhasil dihapus.', 'success')
    } catch (err) {
      showNotice(err.message || 'Gagal menghapus catatan servis.', 'error')
      throw err
    }
  }

  return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Push entry baru ke riwayat navigasi (dipakai saat pindah tab atau buka pop-up detail)
  const pushNavState = useCallback((nextTab, nextDetailId = null, shouldScrollTop = true) => {
    const safeTab = VALID_TABS.has(nextTab) ? nextTab : 'Catalog'
    const curr = navStackRef.current[navIndexRef.current]
    if (
      curr &&
      curr.tab === safeTab &&
      (curr.detailItemId || null) === (nextDetailId || null)
    ) {
      if (shouldScrollTop) window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const trimmed = navStackRef.current.slice(0, navIndexRef.current + 1)
    const nextIndex = trimmed.length
    const entry = {
      tab: safeTab,
      detailItemId: nextDetailId || null,
      navIndex: nextIndex,
      epoch: epochRef.current,
    }
    trimmed.push(entry)
    navStackRef.current = trimmed
    navIndexRef.current = nextIndex

    const hash = nextDetailId
      ? `${TAB_HASH[safeTab]}/detail/${nextDetailId}`
      : TAB_HASH[safeTab]
    window.history.pushState(entry, '', hash)

    setTab(safeTab)
    setDetailItemId(nextDetailId || null)
    if (shouldScrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [])

  const handleNavigateTab = useCallback(
    (targetTab) => {
      pushNavState(targetTab, null, true)
    },
    [pushNavState],
  )

  const handleOpenDetail = useCallback(
    (item) => {
      if (!item?.id) return
      pushNavState(tab, item.id, false)
    },
    [pushNavState, tab],
  )

  const handleCloseDetail = useCallback(() => {
    const curr = navStackRef.current[navIndexRef.current]
    if (curr?.detailItemId && navIndexRef.current > 0) {
      window.history.back()
    } else {
      setDetailItemId(null)
    }
  }, [])

  // Klik Logo kiri atas -> langsung ke Beranda & HAPUS seluruh riwayat navigasi (Desktop & Mobile)
  const handleLogoResetHome = useCallback(() => {
    const stepsBack = navIndexRef.current
    epochRef.current += 1
    const freshRoot = {
      tab: 'Catalog',
      detailItemId: null,
      navIndex: 0,
      epoch: epochRef.current,
    }
    navStackRef.current = [freshRoot]
    navIndexRef.current = 0

    setTab('Catalog')
    setDetailItemId(null)
    setFormModal((f) => ({ ...f, open: false }))
    window.scrollTo({ top: 0, behavior: 'smooth' })

    if (stepsBack > 0) {
      resettingHistoryRef.current = true
      window.history.go(-stepsBack)
    } else {
      window.history.replaceState(freshRoot, '', TAB_HASH.Catalog)
    }
  }, [])

  const activeDetailItem = useMemo(
    () => activities.find((a) => a.id === detailItemId) || null,
    [activities, detailItemId],
  )

  // CRUD Handlers
  const handleOpenCreate = useCallback(
    (defaultStatus = 'completed') => {
      if (!isAdmin) return
      setFormModal({
        open: true,
        mode: 'create',
        defaultStatus,
        item: null,
      })
    },
    [isAdmin],
  )

  const handleOpenEdit = useCallback(
    (item) => {
      if (!isAdmin || !item) return
      setFormModal({
        open: true,
        mode: 'edit',
        defaultStatus: item.status === 'ongoing' ? 'ongoing' : 'completed',
        item,
      })
    },
    [isAdmin],
  )

  const handleCreateActivity = async (selectedFiles, payload) => {
    if (!isAdmin || !selectedFiles.length) return
    setSubmittingForm(true)
    let successCount = 0
    let failCount = 0
    // Satu groupId bersama agar semua foto yang dipilih sekaligus menjadi 1 kartu carousel
    const groupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

    for (let i = 0; i < selectedFiles.length; i++) {
      setUploadProgress(`Mengunggah ${i + 1} / ${selectedFiles.length} foto…`)
      try {
        const res = await uploadService.uploadImage(selectedFiles[i], {
          ...payload,
          groupId,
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

    setSubmittingForm(false)
    setUploadProgress('')

    if (successCount > 0) {
      setFormModal((f) => ({ ...f, open: false }))
      showNotice(
        `${successCount} foto kegiatan berhasil disimpan dalam 1 dokumentasi${failCount > 0 ? ` (${failCount} gagal)` : ''}.`,
        'success',
      )
      fetchActivities()
    } else {
      showNotice('Gagal mengunggah foto. Pastikan koneksi & login Admin aktif.', 'error')
    }
  }

  const handleEditActivity = async (targetItem, payload, extraFiles = []) => {
    if (!isAdmin || !targetItem?.id) return
    const existingPhotos = Array.isArray(targetItem.photos)
      ? targetItem.photos
      : [{ id: targetItem.id }]
    const photoIds = existingPhotos.map((p) => p.id)
    const resolvedGroupId =
      targetItem.groupId ||
      (extraFiles.length > 0 || photoIds.length > 1
        ? `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        : '')

    try {
      setSubmittingForm(true)
      setUploadProgress('Menyimpan perubahan…')
      const res = await uploadService.updateDriveFile(targetItem.id, {
        ...payload,
        ...(resolvedGroupId ? { groupId: resolvedGroupId } : {}),
        photoIds,
      })

      let addedCount = 0
      if (Array.isArray(extraFiles) && extraFiles.length > 0) {
        for (let i = 0; i < extraFiles.length; i++) {
          setUploadProgress(
            `Menambahkan foto ${i + 1} / ${extraFiles.length} ke carousel…`,
          )
          try {
            const up = await uploadService.uploadImage(extraFiles[i], {
              ...payload,
              groupId: resolvedGroupId,
            })
            if (up?.success && !up?.offline) addedCount++
          } catch {
            // lanjut foto berikutnya
          }
        }
      }

      if (res?.success) {
        setFormModal((f) => ({ ...f, open: false }))
        if (addedCount > 0) {
          showNotice(
            `Data kegiatan diperbarui & ${addedCount} foto baru ditambahkan ke carousel!`,
            'success',
          )
          fetchActivities()
        } else {
          setActivities((prev) =>
            prev.map((item) =>
              item.id === targetItem.id
                ? {
                    ...item,
                    workDate: res.data.workDate,
                    endDate: res.data.endDate,
                    workTime: res.data.workTime,
                    location: res.data.location,
                    duration: res.data.duration,
                    equipmentCategory: res.data.equipmentCategory,
                    groupId: resolvedGroupId || item.groupId,
                    description: res.data.description,
                    status: res.data.status,
                  }
                : item,
            ),
          )
          showNotice('Data kegiatan berhasil diperbarui!', 'success')
        }
      }
    } catch (err) {
      showNotice(err.message || 'Gagal memperbarui data kegiatan.', 'error')
    } finally {
      setSubmittingForm(false)
      setUploadProgress('')
    }
  }

  const handleToggleStatus = async (item) => {
    if (!isAdmin || !item) return
    const nextStatus = item.status === 'ongoing' ? 'completed' : 'ongoing'
    const photoIds = Array.isArray(item.photos)
      ? item.photos.map((p) => p.id)
      : [item.id]
    try {
      setTogglingStatus(true)
      const res = await uploadService.updateDriveFile(item.id, {
        workDate: item.workDate || '',
        endDate: item.endDate || item.workDate || '',
        workTime: nextStatus === 'ongoing' ? item.workTime || '' : '',
        location: item.location || '',
        duration: item.duration || '',
        equipmentCategory: item.equipmentCategory || '',
        groupId: item.groupId || '',
        photoIds,
        description: item.description || '',
        status: nextStatus,
      })
      if (res?.success && res?.data) {
        setActivities((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? {
                  ...it,
                  status: res.data.status,
                  workTime: res.data.workTime,
                }
              : it,
          ),
        )
        showNotice(
          nextStatus === 'completed'
            ? 'Pengerjaan ditandai Selesai (pindah ke Beranda).'
            : 'Pengerjaan dipindah ke Berlangsung.',
          'success',
        )
      }
    } catch (err) {
      showNotice(err.message || 'Gagal mengubah status pengerjaan.', 'error')
    } finally {
      setTogglingStatus(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isAdmin) return
    const extraIds = Array.isArray(deleteTarget.photos)
      ? deleteTarget.photos.map((p) => p.id).filter((id) => id !== deleteTarget.id)
      : []
    try {
      setDeleting(true)
      await uploadService.deleteDriveFile(deleteTarget.id, extraIds)
      setActivities((prev) => prev.filter((f) => f.id !== deleteTarget.id))
      if (detailItemId === deleteTarget.id) {
        handleCloseDetail()
      }
      showNotice('Dokumentasi kegiatan berhasil dihapus.', 'success')
      setDeleteTarget(null)
    } catch (err) {
      showNotice(err.message || 'Gagal menghapus dokumentasi.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const handleCreateService = async (payload) => {
    try {
      const res = await serviceLogService.create(payload)
      if (res?.success && res?.data) {
        setServices((prev) => [res.data, ...prev])
        showNotice('Catatan servis alat berhasil disimpan!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal menyimpan catatan servis.', 'error')
      throw err
    }
  }

  const handleUpdateService = async (id, payload) => {
    try {
      const res = await serviceLogService.update(id, payload)
      if (res?.success && res?.data) {
        setServices((prev) =>
          prev.map((item) => (item.id === id ? res.data : item)),
        )
        showNotice('Catatan servis alat berhasil diperbarui!', 'success')
      }
    } catch (err) {
      showNotice(err.message || 'Gagal memperbarui catatan servis.', 'error')
      throw err
    }
  }

  const handleDeleteService = async (id) => {
    try {
      await serviceLogService.remove(id)
      setServices((prev) => prev.filter((item) => item.id !== id))
      showNotice('Catatan servis alat berhasil dihapus.', 'success')
    } catch (err) {
      showNotice(err.message || 'Gagal menghapus catatan servis.', 'error')
      throw err
    }
  }

  return (
    <div className="shell">
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      <Header
        isAdmin={isAdmin}
        onGoHome={handleLogoResetHome}
        onGoProfile={() => handleNavigateTab('Profile')}
        onLogoutAdmin={() => {
          authService.logout()
          setIsAdmin(false)
          setFormModal((f) => ({ ...f, open: false }))
        }}
        onNavigateUpload={() =>
          handleOpenCreate(tab === 'StockLogs' ? 'ongoing' : 'completed')
        }
      />

      <main className="main">
        {toast.message && (
          <div
            className={`toast ${
              toast.type === 'error' ? 'toast--error' : 'toast--success'
            }`}
            style={{ marginBottom: '16px' }}
          >
            {toast.type === 'error' ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}{' '}
            {toast.message}
          </div>
        )}

        {tab === 'Catalog' && (
          <CatalogPage
            items={activities}
            folderName={folderName}
            loading={loadingActivities}
            isAdmin={isAdmin}
            onRefresh={fetchActivities}
            onNavigate={handleNavigateTab}
            onSelectItem={handleOpenDetail}
            onOpenCreate={handleOpenCreate}
            onEditItem={handleOpenEdit}
            onDeleteItem={setDeleteTarget}
            onOpenReport={() => setReportOpen(true)}
          />
        )}

        {tab === 'StockLogs' && (
          <StockLogsPage
            items={activities}
            loading={loadingActivities}
            isAdmin={isAdmin}
            onRefresh={fetchActivities}
            onSelectItem={handleOpenDetail}
            onOpenCreate={handleOpenCreate}
            onEditItem={handleOpenEdit}
            onDeleteItem={setDeleteTarget}
          />
        )}

        {tab === 'Warehouse' && (
          <WarehousePage
            items={activities}
            folderName={folderName}
            loading={loadingActivities}
            isAdmin={isAdmin}
            onRefresh={fetchActivities}
            onSelectItem={handleOpenDetail}
            onOpenCreate={handleOpenCreate}
            onEditItem={handleOpenEdit}
            onDeleteItem={setDeleteTarget}
            onOpenReport={() => setReportOpen(true)}
          />
        )}

        {tab === 'Service' && isAdmin && (
          <ServicePage
            isAdmin={isAdmin}
            services={services}
            loading={loadingServices}
            onRefresh={fetchServices}
            onCreateService={handleCreateService}
            onUpdateService={handleUpdateService}
            onDeleteService={handleDeleteService}
            onOpenReport={() => setReportOpen(true)}
          />
        )}

        {tab === 'Profile' && (
          <ProfilePage
            isAdmin={isAdmin}
            onAuthChange={(loggedIn) => setIsAdmin(loggedIn)}
            onReplaySplash={() => setShowSplash(true)}
          />
        )}
      </main>

      {/* Modal Rekap Bulanan / Rentang Tanggal (Export Excel .xlsx & Cetak PDF) */}
      <ReportExportModal
        open={reportOpen}
        isAdmin={isAdmin}
        activities={activities}
        services={services}
        onClose={() => setReportOpen(false)}
      />

      {/* Pop-up Detail Pengerjaan Scrollable (Bergaya Olshop — bukan halaman terpisah) */}
      <ActivityDetailModal
        item={activeDetailItem}
        isAdmin={isAdmin}
        togglingStatus={togglingStatus}
        onClose={handleCloseDetail}
        onEdit={(item) => handleOpenEdit(item)}
        onDelete={(item) => setDeleteTarget(item)}
        onToggleStatus={handleToggleStatus}
      />

      {/* Modal Form CRUD (Create / Edit) untuk Mode Admin */}
      <ActivityFormModal
        open={formModal.open}
        mode={formModal.mode}
        defaultStatus={formModal.defaultStatus}
        initialItem={formModal.item}
        submitting={submittingForm}
        progressText={uploadProgress}
        onClose={() => !submittingForm && setFormModal((f) => ({ ...f, open: false }))}
        onSubmitCreate={handleCreateActivity}
        onSubmitEdit={handleEditActivity}
      />

      {/* Modal Konfirmasi Hapus */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Dokumentasi dari Google Drive?"
        message={`Foto "${deleteTarget?.name}" akan dihapus permanen dari folder "${folderName}" dan database. Lanjutkan?`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <PWABadge />
      <Footer />

      <BottomNav
        activeTab={tab}
        isAdmin={isAdmin}
        onSelectTab={handleNavigateTab}
      />
    </div>
  )
}

export default App
