import { useState, useEffect } from 'react'
import Header from './components/Header.jsx'
import BottomNav from './components/BottomNav.jsx'
import Footer from './components/Footer.jsx'
import CatalogPage from './pages/CatalogPage.jsx'
import StockLogsPage from './pages/StockLogsPage.jsx'
import FavoritesPage from './pages/FavoritesPage.jsx'
import WarehousePage from './pages/WarehousePage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import PWABadge from './components/PWABadge.jsx'
import SplashScreen from './components/common/SplashScreen.jsx'
import authService from './services/authService.js'
import {
  hydrateOfflineStore,
  getPendingSyncCount,
  syncPendingOfflineQueue,
} from './services/offlineSyncService.js'
import './App.css'

function App() {
  const [showSplash, setShowSplash] = useState(true)
  const [tab, setTab] = useState('Catalog')
  const [isAdmin, setIsAdmin] = useState(() => authService.isLoggedIn())
  const [uploadSignal, setUploadSignal] = useState(0)

  useEffect(() => {
    const syncAuth = () => setIsAdmin(authService.isLoggedIn())
    window.addEventListener('riglog-auth-changed', syncAuth)
    authService.verify().then((valid) => setIsAdmin(valid))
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

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('riglog-auth-changed', runSync)
      document.removeEventListener('visibilitychange', handleVisibility)
      clearInterval(retryTimer)
    }
  }, [])

  const handleNavigate = (target) => {
    setTab(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="shell">
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      <Header
        isAdmin={isAdmin}
        onGoHome={() => handleNavigate('Catalog')}
        onGoProfile={() => handleNavigate('Profile')}
        onLogoutAdmin={() => {
          authService.logout()
          setIsAdmin(false)
        }}
        onNavigateUpload={() => {
          setUploadSignal((s) => s + 1)
          handleNavigate('Warehouse')
        }}
      />

      <main className="main">
        {tab === 'Catalog' && (
          <CatalogPage
            isAdmin={isAdmin}
            onNavigate={(dest) => handleNavigate(dest)}
          />
        )}

        {tab === 'StockLogs' && <StockLogsPage isAdmin={isAdmin} />}

        {tab === 'Favorites' && <FavoritesPage />}

        {tab === 'Warehouse' && (
          <WarehousePage isAdmin={isAdmin} openUploadSignal={uploadSignal} />
        )}

        {tab === 'Profile' && (
          <ProfilePage
            isAdmin={isAdmin}
            onAuthChange={(loggedIn) => setIsAdmin(loggedIn)}
            onReplaySplash={() => setShowSplash(true)}
          />
        )}
      </main>

      <PWABadge />
      <Footer />

      <BottomNav
        activeTab={tab}
        onSelectTab={(newTab) => handleNavigate(newTab)}
      />
    </div>
  )
}

export default App
