import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'

const DEFAULT_POINTS = [
  { icon: CheckCircle2, text: 'Satu tempat untuk Surat Perintah Tugas dan Ijin/Dinas Keluar Kantor.' },
  { icon: ShieldCheck, text: 'Persetujuan dan tanda tangan digital hanya oleh Perbekel.' },
  { icon: Sparkles, text: 'Riwayat surat rapi, dapat dicari, dan siap dicetak kembali.' },
]

export function AuthLayout({
  children,
  heroTitle,
  heroText,
  points = DEFAULT_POINTS,
  heroFoot,
}) {
  return (
    <div className="auth-page">
      <section className="auth-hero" aria-hidden="true">
        <div className="auth-hero-inner">
          <div className="auth-brand">
            <img src={`${import.meta.env.BASE_URL}assets/logo-jembrana.png`} alt="" width="56" height="56" />
            <div>
              <div className="auth-brand-title">SIAS Desa Pekutatan</div>
              <div className="auth-brand-sub">Pemerintah Kabupaten Jembrana</div>
            </div>
          </div>
          <h2>
            {heroTitle || (
              <>
                Administrasi surat desa yang <em>tertib dan tepercaya.</em>
              </>
            )}
          </h2>
          <p>
            {heroText ||
              'Buat, ajukan, dan setujui Surat Perintah Tugas serta Ijin/Dinas Keluar Kantor dalam satu alur digital yang tertata.'}
          </p>
          <div className="auth-hero-points">
            {points.map((point, index) => (
              <div key={index} className="auth-hero-point">
                <point.icon size={17} className="icon" />
                <span>{point.text}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="auth-hero-foot">
          {heroFoot || 'Desa Pekutatan · Kecamatan Pekutatan · Kabupaten Jembrana'}
        </div>
      </section>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <img src={`${import.meta.env.BASE_URL}assets/logo-jembrana.png`} alt="Logo Kabupaten Jembrana" width="44" height="44" />
            <div>
              <strong>SIAS Desa Pekutatan</strong>
              <span>Administrasi Surat Digital</span>
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
