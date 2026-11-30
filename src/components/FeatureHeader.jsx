import usePalettePaper from '../usePalettePaper.jsx'
import { ArrowLeft, Power } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import HeaderIcon from './HeaderIcon.jsx'
import DragBackHeader from './DragBackHeader.jsx'

export default function FeatureHeader({ title, onQuickExit, backTo = '/home', backState, showBack = true, children }) {
  const paper = usePalettePaper()
  const navigate = useNavigate()

  return (
    <DragBackHeader className="feature-header" backTo={backTo} backState={backState}>
      {paper}
      <div className="feature-header-title">
        {showBack && <button type="button" className="feature-back" onClick={() => navigate(backTo, { state: backState })} aria-label="이전 화면">
          {paper}<HeaderIcon icon={ArrowLeft} size={20} />
        </button>}
        <strong>{title}</strong>
      </div>
      <div className="feature-header-actions">
        {children}
        <button type="button" className="feature-exit" onClick={onQuickExit}>
          {paper}<HeaderIcon icon={Power} size={16} /><span>긴급종료</span>
        </button>
      </div>
    </DragBackHeader>
  )
}
