import { useState, useEffect } from 'react'
import {
  Cpu,
  ArrowLeftRight,
  BookmarkCheck,
  Boxes,
  UserCheck,
  Store,
  ClipboardList,
  Heart,
  Warehouse,
  User,
  LayoutGrid,
  History,
  Star,
  Package,
  Shield,
  Hourglass,
  Images,
  Wrench,
} from 'lucide-react'
import settingsService, { readCachedSettings } from '../services/settingsService'

// Peta pilihan ikon bawaan
export const NAV_ICON_CATALOG = {
  LayoutGrid,
  Hourglass,
  Images,
  Wrench,
  UserCheck,
  Cpu,
  Store,
  ArrowLeftRight,
  ClipboardList,
  History,
  BookmarkCheck,
  Heart,
  Star,
  Boxes,
  Warehouse,
  Package,
  User,
  Shield,
}

export const BOTTOM_TABS = [
  { id: 'Catalog', label: 'Beranda', defaultIcon: 'LayoutGrid' },
  { id: 'StockLogs', label: 'Berlangsung', defaultIcon: 'Hourglass' },
  { id: 'Warehouse', label: 'Galeri', defaultIcon: 'Images' },
  { id: 'Service', label: 'Servis', defaultIcon: 'Wrench', adminOnly: true },
  { id: 'Profile', label: 'Profil', defaultIcon: 'UserCheck' },
]

/**
 * BottomNav — Bottom Navigation Bar yang selalu pas di tengah (center).
 * Mode Viewer: 4 tab (Beranda, Berlangsung, Galeri, Profil).
 * Mode Admin: 5 tab (+ Servis Alat).
 */
export default function BottomNav({ activeTab, isAdmin = false, onSelectTab }) {
  const [navIcons, setNavIcons] = useState(
    () => readCachedSettings().navIcons || {},
  )

  useEffect(() => {
    const loadIcons = () => {
      settingsService.getSettings().then((res) => {
        if (res?.success && res.data?.navIcons) {
          setNavIcons(res.data.navIcons)
        }
      })
    }
    loadIcons()
    window.addEventListener('riglog-settings-updated', loadIcons)
    return () =>
      window.removeEventListener('riglog-settings-updated', loadIcons)
  }, [])

  const visibleTabs = BOTTOM_TABS.filter((t) => !t.adminOnly || isAdmin)

  return (
    <nav className="bottom-nav" aria-label="Bottom Navigation Bar">
      <div className="bottom-nav__inner">
        {visibleTabs.map((item) => {
          const customVal = navIcons[item.id]
          const isImageIcon =
            typeof customVal === 'string' &&
            (customVal.startsWith('http') ||
              customVal.startsWith('/') ||
              customVal.startsWith('data:image'))
          const IconComponent =
            (!isImageIcon && customVal && NAV_ICON_CATALOG[customVal]) ||
            NAV_ICON_CATALOG[item.defaultIcon] ||
            LayoutGrid
          const isActive = activeTab === item.id

          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`}
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="bottom-nav__icon-wrap">
                {isImageIcon ? (
                  <img
                    src={customVal}
                    alt={item.label}
                    className="bottom-nav__custom-img"
                  />
                ) : (
                  <IconComponent size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                )}
              </div>
              <span className="bottom-nav__label">{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
