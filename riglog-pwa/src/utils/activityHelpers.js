export const EQUIPMENT_CATEGORIES = [
  'Excavator',
  'Bulldozer',
  'Dump Truck',
  'Wheel Loader',
  'Motor Grader',
  'Vibro Roller',
  'Lainnya',
]

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export const toISODate = (date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const getTodayISO = () => toISODate(new Date())

export const getNowTimeHHMM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const parseISODate = (iso) => {
  if (!iso || typeof iso !== 'string') return null
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

export const formatWorkDate = (dateStr) => {
  const d = parseISODate(dateStr)
  if (!d) return dateStr || '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

export const formatDateRangeLabel = (startDate, endDate) => {
  if (!startDate) return '-'
  if (!endDate || endDate === startDate) return formatWorkDate(startDate)
  return `${formatWorkDate(startDate)} – ${formatWorkDate(endDate)}`
}

export const calculateDurationText = (startDate, endDate) => {
  const start = parseISODate(startDate)
  if (!start) return ''
  const end = parseISODate(endDate) || start
  const diffMs = end.getTime() - start.getTime()
  const days = Math.max(1, Math.round(diffMs / 86400000) + 1)

  if (days === 1) return '1 hari'
  if (days === 7) return '1 minggu (7 hari)'
  if (days === 14) return '2 minggu (14 hari)'
  if (days === 21) return '3 minggu (21 hari)'
  if (days >= 28 && days <= 31) return `1 bulan (${days} hari)`
  if (days > 31) {
    const months = Math.floor(days / 30)
    const remDays = days % 30
    if (remDays === 0) return `${months} bulan (${days} hari)`
    return `${months} bulan ${remDays} hari (${days} hari)`
  }
  if (days > 7 && days % 7 === 0) {
    return `${days / 7} minggu (${days} hari)`
  }
  return `${days} hari`
}

export const formatFileSize = (bytes) => {
  const n = Number(bytes || 0)
  if (!n) return '-'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export const getMonthKey = (isoDate) => {
  if (!isoDate || isoDate.length < 7) return ''
  return isoDate.slice(0, 7) // YYYY-MM
}

export const formatMonthKeyLabel = (monthKey) => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey
  const [y, m] = monthKey.split('-').map(Number)
  return `${MONTH_NAMES_ID[m - 1] || m} ${y}`
}

export const extractMonthOptions = (items = []) => {
  const set = new Set()
  items.forEach((item) => {
    const mk = getMonthKey(item.workDate || item.serviceDate)
    if (mk) set.add(mk)
  })
  return Array.from(set).sort((a, b) => b.localeCompare(a))
}

export const formatRupiah = (amount) => {
  const num = Number(amount || 0)
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0)
}
