import { ClipboardList } from 'lucide-react'

/**
 * StockLogsPage — Dikosongkan sementara (tidak dihapus) untuk persiapan fitur log kerja alat berat.
 */
export default function StockLogsPage() {
  return (
    <div className="logs-page">
      <section className="masthead">
        <h1 className="display">Stok Log</h1>
        <p className="lede">Halaman ini sedang dikosongkan sementara.</p>
      </section>

      <div className="state-box" style={{ marginTop: '24px' }}>
        <ClipboardList size={36} stroke="var(--steel)" />
        <h3>Belum ada data di halaman ini</h3>
        <p className="lede">
          Struktur log harian akan disesuaikan nanti sesuai kebutuhan pencatatan kerja lapangan.
        </p>
      </div>
    </div>
  )
}
