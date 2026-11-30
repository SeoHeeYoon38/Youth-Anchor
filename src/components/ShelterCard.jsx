import usePalettePaper from '../usePalettePaper.jsx'
import OriginalSurface from './OriginalSurface.jsx'
import Artwork from './Artwork.jsx'
import { ChevronRight } from 'lucide-react'
import { formatDistance } from '../utils.js'

export default function ShelterCard({ shelter, onClick, variant = 'default' }) {
  const paper = usePalettePaper()
  if (variant === 'warm') {
    const details = [shelter.type, ...shelter.features.slice(0, 2)].filter(Boolean)

    return (
      <button className="shelter-card shelter-card-warm transition duration-300" onClick={onClick}>
        <OriginalSurface ink="strong, small, .warm-shelter-more" />
        <Artwork className="warm-shelter-icon" src="/icons/help/shelter-house.svg" alt="" />
        <span className="warm-shelter-copy">
          <strong>{shelter.name}</strong>
          <small>{details.map((detail) => `#${detail}`).join(' ')}</small>
        </span>
        <span className="warm-shelter-more">정보 확인하기 &gt;</span>
      </button>
    )
  }

  return (
    <button className="shelter-card transition duration-300 hover:-translate-y-1" onClick={onClick}>
      {paper}
      <div className="shelter-card-top">
        <span className="shelter-type-label">{paper}<span>{shelter.type}</span></span>
        <span>{formatDistance(shelter.distance)}</span>
      </div>
      <strong>{shelter.name}</strong>
      <small>{shelter.type} · {shelter.gender} · {shelter.open}</small>
      <div className="tag-row">{shelter.features.slice(0, 3).map((feature) => <span key={feature}>{paper}<span>{feature}</span></span>)}</div>
      <div className="availability">
        <span><b>이용 정보 확인하기</b></span>
        <ChevronRight size={18} />
      </div>
    </button>
  )
}
