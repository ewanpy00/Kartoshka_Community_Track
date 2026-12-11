import { useEffect } from 'react'
import { FarmPage } from './pages/FarmPage'
import { FarmerPage } from './pages/FarmerPage'
import { HomePage } from './pages/HomePage'
import { PalmPage } from './pages/PalmPage'
import { href, useRoute } from './router'
import { useApp } from './state'
import { useT } from './strings'
import { cls, Icon } from './ui'
import { farmById } from './data/content'

export default function App() {
  const route = useRoute()
  const lang = useApp((s) => s.lang)
  const setLang = useApp((s) => s.setLang)
  const reset = useApp((s) => s.reset)
  const t = useT()

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'ar'
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl'
  }, [lang])

  const farm = route.page === 'farm' || route.page === 'palm' ? farmById(route.id) : undefined
  const farmerFarm = route.page === 'farmer' ? (farmById(route.id) ?? farmById('oasis')!) : undefined

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="logo" href={href('/')}>
            <Icon name="palm" size={24} />
            <span className="logo-en">Nakhlati</span>
            <span className="logo-ar">نخلتي</span>
          </a>
          <nav className="topnav">
            <a className={cls(route.page === 'home' && 'on')} href={href('/farms')}>
              {t('farms')}
            </a>
            <a className={cls(route.page === 'farmer' && 'on')} href={href('/farmer')}>
              {t('forFarmers')}
            </a>
            <button className="lang-btn" onClick={() => setLang(lang === 'en' ? 'ar-AE' : 'en')} aria-label="Switch language">
              <Icon name="globe" size={16} />
              <span>{t('otherLang')}</span>
            </button>
          </nav>
        </div>
      </header>

      <main>
        {route.page === 'home' && <HomePage scrollToFarms={!!route.farms} />}
        {route.page === 'farm' && (farm ? <FarmPage key={farm.id} farm={farm} viaToken={route.token} /> : <HomePage scrollToFarms />)}
        {farmerFarm && <FarmerPage key={farmerFarm.id} farm={farmerFarm} />}
        {route.page === 'palm' && (farm ? <PalmPage key={farm.id} farm={farm} /> : <HomePage scrollToFarms />)}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>{t('footer')}</span>
          <button className="link-btn" onClick={reset}>
            {t('resetDemo')}
          </button>
        </div>
      </footer>
    </>
  )
}
