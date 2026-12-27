import { useState, useEffect, useMemo } from 'react'
import { ChevronLeft, ChevronRight, Calendar, ArrowRight } from 'lucide-react'
import {
  MONTH_NAMES_ID,
  toISODate,
  parseISODate,
  formatWorkDate,
  calculateDurationText,
} from '../../utils/activityHelpers'

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

const PRESETS = [
  { id: '1d', label: '1 Hari', type: 'days', value: 1 },
  { id: '3d', label: '3 Hari', type: 'days', value: 3 },
  { id: '1w', label: '1 Minggu', type: 'days', value: 7 },
  { id: '2w', label: '2 Minggu', type: 'days', value: 14 },
  { id: '1m', label: '1 Bulan', type: 'months', value: 1 },
]

const computePresetEnd = (startIso, preset) => {
  const base = parseISODate(startIso) || new Date()
  const endObj = new Date(base.getTime())
  if (preset.type === 'months') {
    endObj.setMonth(endObj.getMonth() + preset.value)
    endObj.setDate(endObj.getDate() - 1)
  } else {
    endObj.setDate(endObj.getDate() + preset.value - 1)
  }
  return toISODate(endObj)
}

/**
 * DateRangeCalendar — Kalender pemilih rentang tanggal pengerjaan yang ringan & cepat:
 * - Menampilkan kotak Tanggal Mulai & Tanggal Selesai secara langsung dan jelas
 * - Saat klik preset (1 Hari .. 1 Bulan), Tanggal Selesai langsung terisi & tampil otomatis
 * - Dropdown Bulan dan Tahun terpisah + panah prev/next
 */
export default function DateRangeCalendar({
  startDate = '',
  endDate = '',
  onChange,
}) {
  const initialRef = parseISODate(startDate) || new Date()
  const [viewYear, setViewYear] = useState(initialRef.getFullYear())
  const [viewMonth, setViewMonth] = useState(initialRef.getMonth())
  const [pickingEnd, setPickingEnd] = useState(false)

  useEffect(() => {
    const parsed = parseISODate(startDate)
    if (parsed) {
      setViewYear(parsed.getFullYear())
      setViewMonth(parsed.getMonth())
    }
  }, [startDate])

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    const list = []
    for (let y = currentYear - 6; y <= currentYear + 8; y++) {
      list.push(y)
    }
    return list
  }, [])

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells = []
    for (let i = 0; i < firstDay; i++) {
      cells.push(null)
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(toISODate(new Date(viewYear, viewMonth, day)))
    }
    return cells
  }, [viewYear, viewMonth])

  const activeEnd = endDate || startDate

  const activePresetId = useMemo(() => {
    if (!startDate || !activeEnd) return ''
    for (const preset of PRESETS) {
      if (computePresetEnd(startDate, preset) === activeEnd) {
        return preset.id
      }
    }
    return ''
  }, [startDate, activeEnd])

  const emitRange = (nextStart, nextEnd) => {
    const resolvedEnd = nextEnd && nextEnd >= nextStart ? nextEnd : nextStart
    const durationText = calculateDurationText(nextStart, resolvedEnd)
    onChange &&
      onChange({
        workDate: nextStart,
        endDate: resolvedEnd,
        duration: durationText,
      })
  }

  const jumpCalendarTo = (iso) => {
    const d = parseISODate(iso)
    if (d) {
      setViewYear(d.getFullYear())
      setViewMonth(d.getMonth())
    }
  }

  const handleDayClick = (iso) => {
    if (!startDate || !pickingEnd) {
      emitRange(iso, iso)
      setPickingEnd(true)
      return
    }

    if (iso < startDate) {
      emitRange(iso, startDate)
    } else {
      emitRange(startDate, iso)
    }
    setPickingEnd(false)
  }

  const handlePresetClick = (preset) => {
    const base = parseISODate(startDate) || new Date()
    const startIso = toISODate(base)
    const endIso = computePresetEnd(startIso, preset)
    setPickingEnd(false)
    emitRange(startIso, endIso)
    // Langsung arahkan tampilan kalender ke bulan Tanggal Selesai agar langsung terlihat!
    jumpCalendarTo(endIso)
  }

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  return (
    <div className="cal-picker">
      {/* Tampilan Eksplisit Tanggal Mulai -> Tanggal Selesai + Durasi */}
      <div className="cal-date-pair">
        <button
          type="button"
          className={`cal-date-box${!pickingEnd ? ' cal-date-box--active' : ''}`}
          onClick={() => {
            setPickingEnd(false)
            jumpCalendarTo(startDate)
          }}
          title="Klik untuk lompat ke bulan Tanggal Mulai"
        >
          <span className="cal-date-box__label">
            <Calendar size={11} /> Tanggal Mulai
          </span>
          <strong className="cal-date-box__val">
            {startDate ? formatWorkDate(startDate) : 'Pilih tanggal'}
          </strong>
        </button>

        <ArrowRight size={15} className="cal-date-pair__arrow" />

        <button
          type="button"
          className={`cal-date-box${pickingEnd ? ' cal-date-box--active' : ''}`}
          onClick={() => {
            setPickingEnd(true)
            jumpCalendarTo(activeEnd)
          }}
          title="Klik untuk lompat ke bulan Tanggal Selesai"
        >
          <span className="cal-date-box__label">
            <Calendar size={11} /> Tanggal Selesai
          </span>
          <strong className="cal-date-box__val">
            {activeEnd ? formatWorkDate(activeEnd) : 'Otomatis / Pilih'}
          </strong>
        </button>
      </div>

      {/* Ringkasan Durasi + Preset Cepat */}
      <div className="cal-picker__summary">
        <span style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 600 }}>
          Pilih cepat durasi:
        </span>
        <span className="cal-picker__dur-badge">
          {calculateDurationText(startDate, activeEnd) || '1 hari'}
        </span>
      </div>

      <div className="cal-picker__presets">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`cal-preset-btn${
              activePresetId === preset.id ? ' cal-preset-btn--active' : ''
            }`}
            onClick={() => handlePresetClick(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Kontrol Bulan & Tahun Terpisah */}
      <div className="cal-picker__nav">
        <button
          type="button"
          className="icon-btn"
          onClick={handlePrevMonth}
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="cal-picker__selects">
          <select
            aria-label="Pilih Bulan"
            className="cal-select"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
          >
            {MONTH_NAMES_ID.map((mName, idx) => (
              <option key={mName} value={idx}>
                {mName}
              </option>
            ))}
          </select>

          <select
            aria-label="Pilih Tahun"
            className="cal-select cal-select--year"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={handleNextMonth}
          aria-label="Bulan berikutnya"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Header Hari */}
      <div className="cal-grid cal-grid--head">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-weekday">
            {w}
          </span>
        ))}
      </div>

      {/* Grid Tanggal */}
      <div className="cal-grid">
        {calendarDays.map((iso, idx) => {
          if (!iso) return <span key={`empty-${idx}`} className="cal-cell-empty" />
          const dayNum = Number(iso.slice(8, 10))
          const isStart = iso === startDate
          const isEnd = iso === activeEnd
          const isInRange =
            startDate && activeEnd && iso > startDate && iso < activeEnd

          return (
            <button
              key={iso}
              type="button"
              className={`cal-day${isStart || isEnd ? ' cal-day--edge' : ''}${
                isInRange ? ' cal-day--range' : ''
              }`}
              onClick={() => handleDayClick(iso)}
            >
              {dayNum}
            </button>
          )
        })}
      </div>

      <p className="cal-picker__hint">
        {pickingEnd
          ? 'Klik tanggal selesai di kalender, atau klik preset (1 Minggu – 1 Bulan) di atas.'
          : 'Klik tanggal mulai di kalender, lalu pilih tanggal selesai atau tombol preset cepat.'}
      </p>
    </div>
  )
}
