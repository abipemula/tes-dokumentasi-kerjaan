import { useState, useMemo, useEffect } from 'react'
import { X, FileSpreadsheet, Printer, Calendar } from 'lucide-react'
import DateRangeCalendar from './DateRangeCalendar'
import {
  MONTH_NAMES_ID,
  toISODate,
  formatWorkDate,
  formatDateRangeLabel,
  formatRupiah,
} from '../../utils/activityHelpers'

const getMonthRange = (year, monthIndex) => {
  const start = new Date(year, monthIndex, 1)
  const end = new Date(year, monthIndex + 1, 0)
  return {
    start: toISODate(start),
    end: toISODate(end),
  }
}

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/**
 * ReportExportModal — Rekap Bulanan (Akhir Bulan) atau Rentang Tanggal Kustom.
 * Menghasilkan dokumen Excel (.xlsx) dan dokumen PDF (Print-to-PDF format A4 rapi).
 */
export default function ReportExportModal({
  open = false,
  isAdmin = false,
  activities = [],
  services = [],
  onClose,
}) {
  const now = new Date()
  const [periodMode, setPeriodMode] = useState('monthly') // 'monthly' | 'range'
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth())
  const [selectedYear, setSelectedYear] = useState(now.getFullYear())
  const [customStart, setCustomStart] = useState(
    () => getMonthRange(now.getFullYear(), now.getMonth()).start,
  )
  const [customEnd, setCustomEnd] = useState(
    () => getMonthRange(now.getFullYear(), now.getMonth()).end,
  )
  const [statusFilter, setStatusFilter] = useState('all')
  const [includeServices, setIncludeServices] = useState(true)

  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose && onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const yearOptions = useMemo(() => {
    const cy = new Date().getFullYear()
    const list = []
    for (let y = cy - 5; y <= cy + 5; y++) list.push(y)
    return list
  }, [])

  const activeRange = useMemo(() => {
    if (periodMode === 'monthly') {
      return getMonthRange(selectedYear, selectedMonth)
    }
    return {
      start: customStart,
      end: customEnd || customStart,
    }
  }, [periodMode, selectedYear, selectedMonth, customStart, customEnd])

  const periodTitle = useMemo(() => {
    if (periodMode === 'monthly') {
      return `Bulan ${MONTH_NAMES_ID[selectedMonth]} ${selectedYear} (${formatDateRangeLabel(activeRange.start, activeRange.end)})`
    }
    return `Periode ${formatDateRangeLabel(activeRange.start, activeRange.end)}`
  }, [periodMode, selectedMonth, selectedYear, activeRange])

  // Filter dokumentasi pekerjaan berdasarkan rentang tanggal (beririsan dengan start..end)
  const matchedActivities = useMemo(() => {
    return activities
      .filter((item) => {
        if (statusFilter === 'completed' && item.status === 'ongoing') return false
        if (statusFilter === 'ongoing' && item.status !== 'ongoing') return false
        const itemStart = item.workDate || (item.createdTime || '').slice(0, 10)
        const itemEnd = item.endDate || itemStart
        if (!itemStart) return false
        return itemStart <= activeRange.end && itemEnd >= activeRange.start
      })
      .sort((a, b) => (a.workDate || '').localeCompare(b.workDate || ''))
  }, [activities, statusFilter, activeRange])

  // Filter catatan servis alat (khusus Admin)
  const matchedServices = useMemo(() => {
    if (!isAdmin || !includeServices) return []
    return services
      .filter((srv) => {
        const d = srv.serviceDate || ''
        if (!d) return false
        return d >= activeRange.start && d <= activeRange.end
      })
      .sort((a, b) => (a.serviceDate || '').localeCompare(b.serviceDate || ''))
  }, [isAdmin, includeServices, services, activeRange])

  const totalServiceCost = useMemo(
    () => matchedServices.reduce((sum, s) => sum + Number(s.cost || 0), 0),
    [matchedServices],
  )

  if (!open) return null

  const fileSlug =
    periodMode === 'monthly'
      ? `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`
      : `${activeRange.start}_sd_${activeRange.end}`

  // EXPORT EXCEL (.xlsx) — dynamic import agar bundle awal web tetap super enteng!
  const handleExportXlsx = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()

    const workRows = matchedActivities.map((item, idx) => ({
      No: idx + 1,
      Status: item.status === 'ongoing' ? 'Berlangsung' : 'Selesai',
      'Unit / Alat': item.equipmentCategory || 'Umum',
      'Tanggal Mulai': formatWorkDate(item.workDate),
      'Tanggal Selesai': formatWorkDate(item.endDate || item.workDate),
      'Perkiraan Mulai': item.status === 'ongoing' ? item.workTime || '-' : '-',
      'Durasi Pengerjaan': item.duration || '-',
      Lokasi: item.location || '-',
      'Deskripsi Pengerjaan': item.description || '-',
      'Jumlah Foto': Array.isArray(item.photos) ? item.photos.length : 1,
    }))

    const wsWork = XLSX.utils.json_to_sheet(
      workRows.length > 0
        ? workRows
        : [{ Info: `Tidak ada dokumentasi pengerjaan pada ${periodTitle}` }],
    )
    wsWork['!cols'] = [
      { wch: 5 },
      { wch: 14 },
      { wch: 16 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 20 },
      { wch: 24 },
      { wch: 42 },
      { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, wsWork, 'Dokumentasi Kerja')

    if (isAdmin && includeServices) {
      const srvRows = matchedServices.map((srv, idx) => ({
        No: idx + 1,
        Tanggal: formatWorkDate(srv.serviceDate),
        Status: srv.status === 'completed' ? 'Selesai' : 'Menunggu / Dikerjakan',
        'Unit / Nama Alat': srv.equipmentName,
        'Bagian yang Diservis': srv.servicedPart,
        'Biaya (Rp)': Number(srv.cost || 0),
        'Mekanik / Bengkel': srv.technician || '-',
        Lokasi: srv.location || '-',
        Catatan: srv.notes || '-',
      }))

      if (srvRows.length > 0) {
        srvRows.push({
          No: '',
          Tanggal: '',
          Status: '',
          'Unit / Nama Alat': '',
          'Bagian yang Diservis': 'TOTAL BIAYA SERVIS',
          'Biaya (Rp)': totalServiceCost,
          'Mekanik / Bengkel': '',
          Lokasi: '',
          Catatan: '',
        })
      }

      const wsSrv = XLSX.utils.json_to_sheet(
        srvRows.length > 0
          ? srvRows
          : [{ Info: `Tidak ada catatan servis pada ${periodTitle}` }],
      )
      wsSrv['!cols'] = [
        { wch: 5 },
        { wch: 15 },
        { wch: 22 },
        { wch: 22 },
        { wch: 40 },
        { wch: 16 },
        { wch: 20 },
        { wch: 20 },
        { wch: 28 },
      ]
      XLSX.utils.book_append_sheet(wb, wsSrv, 'Servis Alat')
    }

    XLSX.writeFile(wb, `Rekap_Dokumentasi_Kerja_${fileSlug}.xlsx`)
  }

  // EXPORT PDF (Print-to-PDF bersih format A4)
  const handleExportPdf = () => {
    const doneCount = matchedActivities.filter((i) => i.status !== 'ongoing').length
    const ongoingCount = matchedActivities.length - doneCount

    const workTableRows =
      matchedActivities.length > 0
        ? matchedActivities
            .map(
              (item, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${item.status === 'ongoing' ? 'Berlangsung' : 'Selesai'}</td>
            <td>${escapeHtml(item.equipmentCategory || 'Umum')}</td>
            <td>${escapeHtml(formatDateRangeLabel(item.workDate, item.endDate))}${
              item.status === 'ongoing' && item.workTime
                ? `<br/><small>Mulai ~${escapeHtml(item.workTime)}</small>`
                : ''
            }</td>
            <td>${escapeHtml(item.duration || '-')}</td>
            <td>${escapeHtml(item.location || '-')}</td>
            <td>${escapeHtml(item.description || '-')}</td>
          </tr>`,
            )
            .join('')
        : `<tr><td colspan="7" style="text-align:center;color:#64748b;padding:14px;">Tidak ada data pengerjaan pada periode ini.</td></tr>`

    const serviceSectionHtml =
      isAdmin && includeServices
        ? `
      <h2 style="margin-top:26px;">Rekap Servis &amp; Perawatan Alat (${matchedServices.length} Catatan)</h2>
      <table>
        <thead>
          <tr>
            <th style="width:36px;">No</th>
            <th>Tanggal</th>
            <th>Status</th>
            <th>Unit / Alat</th>
            <th>Bagian yang Diservis</th>
            <th>Lokasi / Mekanik</th>
            <th style="text-align:right;">Biaya</th>
          </tr>
        </thead>
        <tbody>
          ${
            matchedServices.length > 0
              ? matchedServices
                  .map(
                    (srv, idx) => `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(formatWorkDate(srv.serviceDate))}</td>
              <td>${srv.status === 'completed' ? 'Selesai' : 'Berlangsung'}</td>
              <td>${escapeHtml(srv.equipmentName)}</td>
              <td>${escapeHtml(srv.servicedPart)}</td>
              <td>${escapeHtml([srv.location, srv.technician].filter(Boolean).join(' · ') || '-')}</td>
              <td style="text-align:right;white-space:nowrap;">${escapeHtml(formatRupiah(srv.cost))}</td>
            </tr>`,
                  )
                  .join('') +
                `
            <tr style="background:#f8fafc;font-weight:700;">
              <td colspan="6" style="text-align:right;">TOTAL BIAYA SERVIS</td>
              <td style="text-align:right;white-space:nowrap;">${escapeHtml(formatRupiah(totalServiceCost))}</td>
            </tr>`
              : `<tr><td colspan="7" style="text-align:center;color:#64748b;padding:14px;">Tidak ada catatan servis alat pada periode ini.</td></tr>`
          }
        </tbody>
      </table>`
        : ''

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Rekap Dokumentasi Kerja - ${escapeHtml(fileSlug)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 12px; }
    .header { border-bottom: 2px solid #ec1c24; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0 0 4px; font-size: 18px; color: #0f172a; }
    .sub { color: #475569; font-size: 12px; margin: 0; }
    .summary { display: flex; gap: 14px; margin-bottom: 14px; flex-wrap: wrap; }
    .chip { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 12px; font-weight: 600; font-size: 11.5px; }
    h2 { font-size: 14px; margin: 14px 0 8px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
    .foot { margin-top: 18px; font-size: 10.5px; color: #64748b; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>LAPORAN REKAP DOKUMENTASI KERJA</h1>
      <p class="sub">${escapeHtml(periodTitle)}</p>
    </div>
    <div class="sub">Dicetak: ${escapeHtml(new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date()))}</div>
  </div>

  <div class="summary">
    <div class="chip">Total Pekerjaan: ${matchedActivities.length}</div>
    <div class="chip">Selesai: ${doneCount}</div>
    <div class="chip">Berlangsung: ${ongoingCount}</div>
    ${isAdmin && includeServices ? `<div class="chip">Total Servis: ${matchedServices.length} (${escapeHtml(formatRupiah(totalServiceCost))})</div>` : ''}
  </div>

  <h2>Rekap Dokumentasi Pengerjaan (${matchedActivities.length})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:36px;">No</th>
        <th>Status</th>
        <th>Unit / Alat</th>
        <th>Tanggal Pengerjaan</th>
        <th>Durasi</th>
        <th>Lokasi</th>
        <th>Deskripsi Pekerjaan</th>
      </tr>
    </thead>
    <tbody>${workTableRows}</tbody>
  </table>

  ${serviceSectionHtml}

  <div class="foot">Dokumentasi Kerja · ${new Date().getFullYear()}</div>
</body>
</html>`

    const win = window.open('', '_blank', 'width=1024,height=720')
    if (!win) {
      alert('Pop-up diblokir browser. Izinkan pop-up untuk mencetak / menyimpan PDF.')
      return
    }
    win.document.open()
    win.document.write(html)
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
    }, 350)
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => onClose && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Rekap dan Export Laporan"
    >
      <div
        className="modal-box drive-edit-modal-box"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 className="modal-title display" style={{ margin: 0 }}>
            Rekap &amp; Export Laporan
          </h3>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onClose && onClose()}
            aria-label="Tutup modal rekap"
          >
            <X size={16} />
          </button>
        </div>

        <div className="entry-form">
          {/* Pilihan Mode Periode: Rekap Akhir Bulan vs Rentang Tanggal */}
          <div className="form-group">
            <label className="form-label">Pilih Periode Rekap</label>
            <div className="cal-picker__presets">
              <button
                type="button"
                className={`cal-preset-btn${
                  periodMode === 'monthly' ? ' cal-preset-btn--active' : ''
                }`}
                onClick={() => setPeriodMode('monthly')}
              >
                <Calendar size={12} style={{ marginRight: '4px', verticalAlign: '-1px' }} />
                Rekap Akhir Bulan (1 Bulan Penuh)
              </button>
              <button
                type="button"
                className={`cal-preset-btn${
                  periodMode === 'range' ? ' cal-preset-btn--active' : ''
                }`}
                onClick={() => setPeriodMode('range')}
              >
                Rentang Tanggal Kustom
              </button>
            </div>
          </div>

          {periodMode === 'monthly' ? (
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="rep-month" className="form-label">
                  Bulan
                </label>
                <select
                  id="rep-month"
                  className="form-select"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                >
                  {MONTH_NAMES_ID.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="rep-year" className="form-label">
                  Tahun
                </label>
                <select
                  id="rep-year"
                  className="form-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <DateRangeCalendar
              startDate={customStart}
              endDate={customEnd}
              onChange={({ workDate, endDate }) => {
                setCustomStart(workDate)
                setCustomEnd(endDate)
              }}
            />
          )}

          {/* Filter Status Pekerjaan */}
          <div className="form-group">
            <label htmlFor="rep-status" className="form-label">
              Filter Status Pekerjaan
            </label>
            <select
              id="rep-status"
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Semua (Selesai &amp; Berlangsung)</option>
              <option value="completed">Hanya Pengerjaan Selesai</option>
              <option value="ongoing">Hanya Pengerjaan Berlangsung</option>
            </select>
          </div>

          {isAdmin && (
            <label className="report-check-row">
              <input
                type="checkbox"
                checked={includeServices}
                onChange={(e) => setIncludeServices(e.target.checked)}
              />
              <span>
                Sertakan <strong>Catatan Servis Alat &amp; Biaya</strong> (khusus Admin)
              </span>
            </label>
          )}

          {/* Pratinjau Jumlah Data Terpilih */}
          <div className="report-preview-box">
            <strong>{periodTitle}</strong>
            <div>
              • Dokumentasi pengerjaan: <strong>{matchedActivities.length} data</strong>
            </div>
            {isAdmin && includeServices && (
              <div>
                • Catatan servis alat: <strong>{matchedServices.length} data</strong> (
                {formatRupiah(totalServiceCost)})
              </div>
            )}
          </div>

          {/* Tombol Export Excel & PDF */}
          <div className="form-actions-bar" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => onClose && onClose()}
            >
              Tutup
            </button>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn--wa"
                onClick={handleExportXlsx}
              >
                <FileSpreadsheet size={15} /> Export Excel (.xlsx)
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleExportPdf}
              >
                <Printer size={15} /> Cetak / Simpan PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
