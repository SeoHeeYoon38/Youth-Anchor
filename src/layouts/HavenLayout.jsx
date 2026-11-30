import usePalettePaper from '../usePalettePaper.jsx'
import OriginalSurface from '../components/OriginalSurface.jsx'
import Artwork from '../components/Artwork.jsx'
import { Bell, ExternalLink } from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import DragBackHeader from '../components/DragBackHeader.jsx'
import JobSearchFab from '../components/JobSearchFab.jsx'
import Mascot from '../components/Mascot.jsx'

export default function HavenLayout({ onQuickExit, onNotice }) {
  const paper = usePalettePaper()
  const navigate = useNavigate()
  const { pathname, state } = useLocation()
  const hasOwnHeader = pathname === '/chat' || pathname === '/shelters'
  const isHome = pathname === '/home'
  const isShelters = pathname === '/shelters'
  const isChat = pathname === '/chat'
  const isSupport = pathname === '/support'
  const usesWarmHeader = isHome || isSupport
  const Header = isSupport ? DragBackHeader : 'header'
  const usesWarmNav = isHome || isShelters || isChat || isSupport

  return (
    <div className={`app-shell route-${pathname.slice(1) || 'home'}`}>
      {isSupport && paper}
      {isHome && <OriginalSurface ink=".brand-name, .home-section-heading > div > *, .home-section-heading > small, .shelter-visit-note, .empty-state > *" />}
      {!hasOwnHeader && (
        <Header className="topbar">
          <button className="brand group" onClick={() => navigate('/home')} aria-label="Haven 홈">
            {usesWarmHeader ? (
              <span className="home-brand-mark" aria-hidden="true"><Artwork src="/figma/warm/haven-house-only.png" alt="" /></span>
            ) : (
              <Mascot pose="basic" className="transition duration-300 group-hover:scale-110" />
            )}
            <span className="brand-name">HAVEN</span>
          </button>
          <div className="topbar-actions">
            <button className="icon-button transition hover:-translate-y-0.5" onClick={onNotice} aria-label="알림 안내">
              {usesWarmHeader && <OriginalSurface />}
              {usesWarmHeader ? <Artwork src="/figma/warm/home-bell.svg" alt="" aria-hidden="true" /> : <Bell size={20} />}
            </button>
            <button className="exit-button transition active:scale-95" onClick={onQuickExit}>
              {usesWarmHeader ? <Artwork src="/figma/warm/home-power.svg" alt="" aria-hidden="true" /> : <ExternalLink size={17} />}
              {usesWarmHeader && <OriginalSurface ink=".exit-label" />}<span className="exit-label">긴급 종료</span>
            </button>
          </div>
        </Header>
      )}

      <main><Outlet /></main>

      {pathname !== '/chat' && <JobSearchFab key={pathname} />}

      <BottomNav warm={usesWarmNav} mapTheme={isShelters} supportLast={isSupport && state?.supportNav} />
    </div>
  )
}
