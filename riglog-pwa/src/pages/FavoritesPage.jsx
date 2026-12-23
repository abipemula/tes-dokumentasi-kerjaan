import { ShoppingCart } from 'lucide-react'

/**
 * FavoritesPage (Keranjang) — Dikosongkan sementara.
 */
export default function FavoritesPage() {
  return (
    <div className="fav-page">
      <section className="masthead">
        <h1 className="display">Keranjang</h1>
        <p className="lede">Halaman ini sedang dikosongkan sementara.</p>
      </section>

      <div className="state-box" style={{ marginTop: '24px' }}>
        <ShoppingCart size={36} stroke="var(--steel)" />
        <h3>Halaman kosong</h3>
        <p className="lede">
          Belum ada konten di halaman ini.
        </p>
      </div>
    </div>
  )
}
