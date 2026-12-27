import { Search, Calendar, Wrench } from 'lucide-react'
import {
  EQUIPMENT_CATEGORIES,
  formatMonthKeyLabel,
} from '../../utils/activityHelpers'

/**
 * ActivityFilterBar — Bar filter ringan ala olshop:
 * - Pencarian teks + dropdown Filter Bulan
 * - Etalase Kategori Alat (chip horizontal yang bisa di-scroll di HP)
 */
export default function ActivityFilterBar({
  search = '',
  onSearch,
  placeholder = 'Cari lokasi, deskripsi, durasi, atau alat…',
  activeCategory = 'All',
  onCategory,
  monthOptions = [],
  activeMonth = 'All',
  onMonth,
  inputId = 'activity-search',
}) {
  return (
    <div className="adv-filter olshop-filter-bar">
      <div className="olshop-filter-top">
        <div className="adv-filter__search" style={{ flex: 1 }}>
          <Search size={16} className="adv-filter__icon" />
          <input
            id={inputId}
            name="search"
            type="search"
            placeholder={placeholder}
            value={search}
            onChange={(e) => onSearch && onSearch(e.target.value)}
            className="adv-filter__input"
          />
        </div>

        <div className="olshop-month-select-wrap">
          <Calendar size={14} className="olshop-month-icon" />
          <select
            aria-label="Filter Bulan"
            className="olshop-month-select"
            value={activeMonth}
            onChange={(e) => onMonth && onMonth(e.target.value)}
          >
            <option value="All">Semua Bulan</option>
            {monthOptions.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthKeyLabel(mk)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Etalase Kategori Alat (Horizontal Chips ala Olshop) */}
      <div className="olshop-cat-strip" role="tablist" aria-label="Filter kategori alat">
        <button
          type="button"
          className={`pill${activeCategory === 'All' ? ' pill--active' : ''}`}
          onClick={() => onCategory && onCategory('All')}
        >
          Semua Alat
        </button>
        {EQUIPMENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`pill${activeCategory === cat ? ' pill--active' : ''}`}
            onClick={() =>
              onCategory && onCategory(activeCategory === cat ? 'All' : cat)
            }
          >
            <Wrench size={11} style={{ marginRight: '4px', verticalAlign: '-1px' }} />
            {cat}
          </button>
        ))}
      </div>
    </div>
  )
}
