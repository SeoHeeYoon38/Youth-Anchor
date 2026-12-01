import { LockKeyhole, Phone, Power } from 'lucide-react'
import usePalettePaper from '../usePalettePaper.jsx'
import DragBackHeader from './DragBackHeader.jsx'
import HeaderIcon from './HeaderIcon.jsx'

export default function ChatHeader({ title, backTo, onQuickExit }) {
  const paper = usePalettePaper()
  return <>
    <DragBackHeader className="chat-header" backTo={backTo}>
      {paper}
      <span className="chat-header-call-icon" aria-hidden="true">{paper}<HeaderIcon icon={Phone} size={25} /></span>
      <div><h1>{title}</h1><span><i aria-hidden="true">{paper}</i><b className="online-label">온라인</b></span></div>
      <button className="exit-compact transition active:scale-95" type="button" onClick={onQuickExit} aria-label="긴급 종료">
        {paper}<HeaderIcon icon={Power} size={19} /><span>긴급종료</span>
      </button>
    </DragBackHeader>
    <div className="privacy-strip">{paper}<HeaderIcon icon={LockKeyhole} size={17} /><span>대화는 익명으로 임시 저장되며 긴급 종료 시 즉시 삭제돼요.</span></div>
  </>
}
