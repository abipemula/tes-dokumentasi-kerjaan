import { useState, useEffect } from 'react'
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  ExternalLink,
  MessageCircle,
} from 'lucide-react'
import { SITE_CONFIG } from '../config/siteConfig'
import settingsService, { readCachedSettings } from '../services/settingsService'

/**
 * Footer — Informasi kontak (dapat diedit nanti) dan media sosial (dikosongkan dulu).
 */
function Footer() {
  const { brandName, tagline, description, contact, footerNote } = SITE_CONFIG
  const currentYear = new Date().getFullYear()
  const [socialMedia, setSocialMedia] = useState(
    () => readCachedSettings().socialMedia || [],
  )

  useEffect(() => {
    const loadSocials = () => {
      settingsService.getSettings().then((res) => {
        if (res?.success && Array.isArray(res.data?.socialMedia)) {
          setSocialMedia(res.data.socialMedia)
        }
      })
    }
    loadSocials()
    window.addEventListener('riglog-settings-updated', loadSocials)
    return () =>
      window.removeEventListener('riglog-settings-updated', loadSocials)
  }, [])

  const visibleSocials = (socialMedia || []).filter(
    (s) => s && (s.name || '').trim() && (s.url || '').trim(),
  )

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-grid">
          {/* Kolom 1: Brand */}
          <div className="footer-col">
            <div className="footer-brand-row">
              <div>
                <div className="footer-brand-name">{brandName}</div>
                {tagline && <div className="footer-brand-sub">{tagline}</div>}
              </div>
            </div>
            {description && <p className="footer-desc">{description}</p>}
          </div>

          {/* Kolom 2: Informasi Kontak */}
          <div className="footer-col">
            <h4 className="footer-heading">Informasi Kontak</h4>
            <ul className="footer-list">
              <li>
                <a
                  href={contact.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="footer-link"
                >
                  <MessageCircle size={14} /> WhatsApp: {contact.whatsapp}
                </a>
              </li>
              <li>
                <a href={`mailto:${contact.email}`} className="footer-link">
                  <Mail size={14} /> {contact.email}
                </a>
              </li>
              <li className="footer-info-item">
                <Phone size={14} /> {contact.phone}
              </li>
              <li className="footer-info-item">
                <Clock size={14} /> {contact.operationalHours}
              </li>
              <li className="footer-info-item">
                <MapPin size={14} /> {contact.address}
              </li>
            </ul>
          </div>

          {/* Kolom 3: Media Sosial */}
          <div className="footer-col">
            <h4 className="footer-heading">Media Sosial</h4>
            {visibleSocials.length > 0 ? (
              <ul className="footer-list">
                {visibleSocials.map((sosmed) => (
                  <li key={sosmed.id || sosmed.name}>
                    <a
                      href={sosmed.url}
                      target="_blank"
                      rel="noreferrer"
                      className="footer-link"
                    >
                      <ExternalLink size={14} />
                      <span>
                        {sosmed.name}{' '}
                        {sosmed.handle ? `(${sosmed.handle})` : ''}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="footer-desc" style={{ marginTop: 0 }}>
                Belum ada tautan media sosial.
              </p>
            )}
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            {footerNote || 'Dokumentasi Kerja'} · {currentYear}
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
