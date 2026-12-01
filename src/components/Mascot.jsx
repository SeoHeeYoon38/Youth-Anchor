import Artwork from './Artwork.jsx'
import { useOriginalColors } from '../originalColors.js'

export default function Mascot({ pose = 'basic', alt = '', className = '' }) {
  const restore = useOriginalColors()
  const accessibility = alt
    ? { role: 'img', 'aria-label': alt }
    : { 'aria-hidden': true }

  return <span className={`gaon-mascot gaon-${pose} ${className}`.trim()} {...accessibility}>
    {restore && <Artwork className="gaon-sheet" src="/gaon-2-5d-sprite.png" alt="" />}
  </span>
}
