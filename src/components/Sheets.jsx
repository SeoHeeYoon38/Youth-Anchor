import usePalettePaper from '../usePalettePaper.jsx'
import Artwork from './Artwork.jsx'
import {
  Bell,
  CircleAlert,
  Clock3,
  ExternalLink,
  LockKeyhole,
  MessageCircle,
  Navigation,
  Phone,
  Power,
  ShieldCheck,
  X
} from 'lucide-react'
import { useEffect, useState } from 'react'
import usePullDown from '../usePullDown.js'
import { buildKakaoDirectionsUrl } from '../kakaoDirections.js'
import { fetchShelterStatus } from '../api.js'

const inquiry = '쉼터에 문의'

function SheetFrame({ children, onClose, labelledBy, className = '' }) {
  const paper = usePalettePaper()
  const dialog = usePullDown(onClose)
  useEffect(() => {
    const trigger = document.activeElement
    dialog.current?.focus()
    return () => { trigger?.focus({ preventScroll: true }) }
  }, [dialog])

  function handleKey(event) {
    if (event.key === 'Escape') onClose()
    if (event.key !== 'Tab') return
    const controls = dialog.current.querySelectorAll('a[href], button:not(:disabled)')
    if (!controls.length) return
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={onClose}>
      <section ref={dialog} tabIndex={-1} onKeyDown={handleKey} className={`bottom-sheet ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} onMouseDown={(event) => event.stopPropagation()}>
        {paper}
        <div className="sheet-handle">{paper}</div>
        {children}
      </section>
    </div>
  )
}

function ShelterCapacity({ shelter }) {
  const paper = usePalettePaper()
  const { region, id } = shelter.officialStatus || {}
  const [record, setRecord] = useState()
  useEffect(() => {
    if (!id || !region) return
    let active = true
    fetchShelterStatus(region).then(({ items, checkedAt }) => {
      const item = items.find(entry => entry.id === id)
      if (active) setRecord(item ? { ...item, checkedAt } : null)
    }).catch(() => { if (active) setRecord(null) })
    return () => { active = false }
  }, [region, id])

  const capacity = record?.capacity ?? shelter.capacity
  const loading = id && record === undefined
  const status = loading ? '현황 확인 중…' : record?.status
  return <div className="shelter-capacity"><dt>전체 정원</dt>
    <dd aria-live="polite">
      <span>{Number.isInteger(capacity) ? `${capacity}명` : inquiry}</span>
      {Number.isInteger(record?.residents)
        ? <span>· 현원 {record.residents}명</span>
        : !loading && Number.isInteger(capacity) && <span>· 현원은 쉼터에 문의</span>}
      {status && status !== '기관에 문의' && status !== inquiry && <span className={`shelter-occupancy${status === '입소가능' ? ' can-enter' : ''}`}>{paper}<span>{status}</span></span>}
      {record?.checkedAt && <small>공식 현황 조회 {new Date(record.checkedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small>}
    </dd>
  </div>
}

export function ShelterSheet({ shelter, origin = null, onClose }) {
  const paper = usePalettePaper()
  const mapUrl = buildKakaoDirectionsUrl({ shelter, origin })
  const [firstPhone] = (shelter.phone || '').trim().split(/[,;/~]/)
  const displayPhone = firstPhone.trim().replace(/^(02|0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3')
  const dialNumber = firstPhone.replace(/[\s().-]/g, '')
  const hasPhone = /^(?:0\d{8,10}|\+82\d{8,10}|1[5-8]\d{6})$/.test(dialNumber)
  const target = shelter.entryTarget || (shelter.source === 'mogef-teen-shelter' ? '' : shelter.ages)
  return (
    <SheetFrame onClose={onClose} labelledBy="shelter-sheet-title" className="shelter-sheet warm-sheet">
      <header className="shelter-detail-heading">
        <Artwork src="/icons/help/shelter-house.svg" alt="" />
        <div>
          <p>{[shelter.gender, shelter.type].filter(Boolean).join(' · ')}</p>
          <h2 id="shelter-sheet-title">{shelter.name}</h2>
        </div>
        <button type="button" className="help-close" onClick={onClose} aria-label="쉼터 상세 닫기">{paper}<X size={19} /></button>
      </header>
      <dl className="shelter-admission">
        <ShelterCapacity key={shelter.id} shelter={shelter} />
        <div><dt>입소 대상</dt><dd>{target || inquiry}</dd></div>
        <div><dt>입소 기간</dt><dd>{shelter.entryPeriod?.trim() || inquiry}</dd></div>
        {shelter.features?.length > 0 && <div><dt>시설 특징</dt><dd>{shelter.features.join(' · ')}</dd></div>}
        <div><dt>주소</dt><dd>{shelter.address || inquiry}</dd></div>
        <div><dt>대표전화</dt><dd>{hasPhone ? <a href={`tel:${dialNumber}`}>{displayPhone}</a> : '시설 번호 미제공'}</dd></div>
        {paper}
      </dl>
      <p className="admission-note">현재 입소 가능 여부는 방문 전에 전화로 확인해 주세요.</p>
      <div className="sheet-actions">
        <a className="secondary-action" href={hasPhone ? `tel:${dialNumber}` : 'tel:1388'} aria-label={hasPhone ? '전화로 입소 가능 여부 확인' : '청소년상담 1388에 문의'}>
          {paper}<Phone size={18} /><span>{hasPhone ? '전화 확인' : '1388 문의'}</span>
        </a>
        <a className="primary-action" href={mapUrl} target="_blank" rel="noreferrer" aria-label="카카오맵 길 찾기">{paper}<Navigation size={18} /><span>경로 안내받기</span></a>
      </div>
    </SheetFrame>
  )
}

export function SupportSheet({ support, onClose }) {
  const paper = usePalettePaper()
  const applicationUrl = /^https?:\/\//i.test(support.applicationUrl || '') ? support.applicationUrl : null
  return (
    <SheetFrame onClose={onClose} labelledBy="support-sheet-title" className="support-sheet warm-sheet">
      <div className="sheet-title-row">
        <Artwork className="support-document-icon" src="/icons/help/support-document.svg" alt="" />
        <div><span className={`category-badge category-${support.category}`}>{paper}<span>{support.category}</span></span><h2 id="support-sheet-title">{support.title}</h2><p>{support.provider}</p></div>
        <button className="icon-button" onClick={onClose} aria-label="닫기">{paper}<X size={20} /></button>
      </div>
      <p className="support-sheet-body">{support.body}</p>
      <div className="tag-row large">{support.tags.map((tag) => <span key={tag}>{paper}<span>{tag}</span></span>)}</div>
      <div className="support-deadline">{paper}<Clock3 size={18} /><span>신청 기간</span><strong>{support.deadline}</strong></div>
      <p className="sheet-warning">{paper}<CircleAlert size={17} /><span>신청 조건과 기간은 운영기관의 최신 공고에서 한 번 더 확인해 주세요.</span></p>
      {applicationUrl ? (
        <a className="primary-action full" href={applicationUrl} target="_blank" rel="noreferrer">{paper}<ExternalLink size={18} /><span>운영기관에서 신청하기</span></a>
      ) : (
        <a className="primary-action full" href="tel:1388">{paper}<Phone size={18} /><span>1388에 지원 문의하기</span></a>
      )}
    </SheetFrame>
  )
}

export function GuideSheet({ onClose, onOpenNotices }) {
  const paper = usePalettePaper()
  const guides = [
    { icon: LockKeyhole, title: '개인정보 말하지 않기', copy: '이름, 학교, 상세 주소는 안전이 확인되기 전까지 공유하지 않아도 돼요.' },
    { icon: Power, title: '위험할 땐 바로 화면 바꾸기', copy: '상단 긴급 종료를 누르면 기록을 정리하고 포털로 이동해요.' },
    { icon: MessageCircle, title: '공용 기기에서는 시크릿 모드', copy: '이용을 마치면 열린 탭과 다운로드 기록도 함께 확인해 주세요.' }
  ]

  return (
    <SheetFrame onClose={onClose} labelledBy="guide-title" className="guide-sheet warm-sheet">
      <div className="guide-heading">
        <span>흔적 없는 사용</span>
        <h2 id="guide-title">HAVEN의 안전 가이드</h2>
      </div>
      <div className="guide-list">
        {guides.map(({ icon: Icon, title, copy }) => <div key={title}>{paper}<span>{paper}<Icon size={21} /></span><p><strong>{title}</strong><small>{copy}</small></p></div>)}
      </div>
      <button className="primary-action full guide-notice-action" onClick={onOpenNotices}>{paper}<span>{import.meta.env.MODE === 'android' ? '새 소식 보기' : '새 소식 알림 받기'}</span></button>
    </SheetFrame>
  )
}

export function NoticeSheet({ notices = [], status, onSubscribe, onClose }) {
  const paper = usePalettePaper()
  return (
    <SheetFrame onClose={onClose} labelledBy="notice-title" className="notice-sheet">
      <div className="notice-heading">
        <span className="notice-bell" aria-hidden="true">{paper}<Bell size={32} /></span>
        <div><span>{import.meta.env.MODE === 'android' ? '공지사항' : '알림 설정'}</span><h2 id="notice-title">{import.meta.env.MODE === 'android' ? '새 소식을 확인해요' : '필요한 소식만 받을게요'}</h2></div>
      </div>
      {notices.length > 0 ? (
        <div className="notice-list">
          {notices.slice(0, 5).map((notice) => <div className="notification-preview" key={notice.id}>{paper}<ShieldCheck size={20} /><p><strong>{notice.title}</strong><span>{notice.summary || notice.content}</span></p></div>)}
        </div>
      ) : (
        <div className="notification-preview notice-empty">{paper}<p><strong>새 공지사항이 없어요</strong><span>관리자 공지나 긴급 지원 소식이 등록되면 이곳에 표시돼요.</span></p></div>
      )}
      {status && <p className="sheet-warning" role="status">{status}</p>}
      {import.meta.env.MODE !== 'android' && <button className="primary-action full notice-subscribe" onClick={onSubscribe}>{paper}<span>새 소식 알림 받기</span></button>}
    </SheetFrame>
  )
}
