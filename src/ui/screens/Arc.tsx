import { useEffect, useState } from 'react'
import { ARCS, BAL, DIRECTIONS, cardsBySlot, direction, genre, material } from '../../core/data.ts'
import { STAGE_NAME, estimateStaminaCost, foreshadowRipeness, materialUses, nextArcRange, reusePenalty, stageOf } from '../../core/engine.ts'
import type { CardSlot, DirectionId } from '../../core/types.ts'
import { useStore } from '../../store.ts'
import { fill, withJosa } from '../../core/josa.ts'
import type { ArcFx } from '../../core/types.ts'

const SLOTS: { slot: CardSlot; label: string }[] = [
  { slot: 'intro', label: '도입 카드' },
  { slot: 'dev', label: '전개 카드' },
  { slot: 'cliff', label: '절단 카드' },
]

export function Arc() {
  const g = useStore((s) => s.game)!
  const play = useStore((s) => s.playArc)
  const go = useStore((s) => s.go)
  const prepare = useStore((s) => s.prepareArc)
  const n = g.novel

  useEffect(() => {
    if (n && !g.arcReady) prepare()
  }, [n, g.arcReady, prepare])

  const gd = n ? genre(n.plan.genre) : null
  const [matSel, setMat] = useState<string | null>(null)
  const [length, setLength] = useState(5800)
  const [cards, setCards] = useState<[string, string, string]>(['', '', ''])
  const [plant, setPlant] = useState(false)

  if (!n || !gd) {
    return (
      <div className="card">
        <p>연재 중인 작품이 없습니다.</p>
        <button className="btn primary" onClick={() => go('plan')}>신작 기획</button>
      </div>
    )
  }

  const offers = g.arcOffers?.length ? g.arcOffers : DIRECTIONS.map((d) => ARCS.find((a) => a.dir === d.id)!.id)
  const mat = matSel && offers.includes(matSel) ? matSel : offers[0]
  const dir: DirectionId = material(mat).dir
  const hand = g.cardHand
  const [from, to] = nextArcRange(n)
  const isKey = !!g.keyReason
  const tutorialEp1 = g.novelCount === 1 && from === 1
  const recent = n.recentKeyCards.map((x) => x.split(','))
  const repeated = (slotIdx: number, id: string) => {
    const last2 = recent.slice(-2).map((r) => r[slotIdx])
    return last2.length === 2 && last2.every((x) => x === id)
  }
  const cost = estimateStaminaCost(g, length, dir, to - from + 1, mat)
  const ready = !isKey || cards.every(Boolean)
  const contestDue = n.contest === 'entered' && n.contestDeadlineEp !== null && n.contestDeadlineEp <= to

  if (g.skipNextArc) {
    return (
      <div className="stack">
        <h2>휴재 중</h2>
        <div className="card manuscript" style={{ textAlign: 'center', padding: 24 }}>
          <div style={{ fontSize: 40 }}>🛌</div>
          <p>휴재 공지를 올렸습니다. 이번 아크는 쉬면서 체력을 회복합니다.</p>
          <button className="btn primary block" onClick={() => play({ direction: 'daily', length: BAL.length.min })}>
            열흘 쉬기
          </button>
        </div>
      </div>
    )
  }

  const lengthNote =
    length < BAL.length.short ? { t: '품질 −15%', c: 'down' }
    : length < BAL.length.sweetMin ? { t: '품질 −4%', c: 'muted' }
    : length <= BAL.length.sweetMax ? { t: '기준 분량', c: 'up' }
    : length <= BAL.length.long ? { t: '품질 +3%', c: 'up' }
    : { t: '품질 +6%, 체력 소모 1.5배', c: 'down' }

  return (
    <div className="stack">
      <div className="between">
        <h2>
          {from}~{to}화 연재
        </h2>
        <div className="row" style={{ gap: 6 }}>
          <span className="pill">{STAGE_NAME[stageOf(from)]}</span>
          {isKey && <span className="pill red">핵심 화 · {g.keyReason}</span>}
        </div>
      </div>

      {tutorialEp1 && (
        <div className="hint">
          1화는 첫인상이 전부입니다. 도입에 <b>"대사로 시작"</b>, 끝에 <b>절단 카드</b>(반전·위기 등)를 놓아 보세요. 나머지 2~10화는 아래 아크 계획대로 자동 연재됩니다.
        </div>
      )}
      {contestDue && <div className="hint">🏅 이번 아크에 <b>공모전 마감 화</b>가 있습니다. 분량 5,000자 이상이어야 심사를 받습니다.</div>}

      {isKey && (
        <div className="card manuscript">
          <h3>핵심 화 원고 · 카드 세 장</h3>
          {SLOTS.map(({ slot, label }, idx) => (
            <div key={slot}>
              <div className="slot-label">
                <span className="no">{idx + 1}</span>
                {label}
              </div>
              <div className="cards">
                {cardsBySlot(slot).filter((c) => !hand || hand[slot].includes(c.id)).map((c) => {
                  const bonus = gd.cardBonus[c.id] ?? 0
                  const on = cards[idx] === c.id
                  return (
                    <button
                      key={c.id}
                      className={`pcard ${on ? 'on' : ''} ${repeated(idx, c.id) ? 'warn' : ''}`}
                      onClick={() => {
                        const next = [...cards] as [string, string, string]
                        next[idx] = c.id
                        setCards(next)
                      }}
                    >
                      <div className="n">{c.name}</div>
                      <div className="d">{c.desc}</div>
                      {bonus > 0 && <div className="bonus">{gd.name} 보너스</div>}
                      {bonus < 0 && <div className="malus">{withJosa(gd.name, '과/와')} 안 맞음</div>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <p className="tiny muted" style={{ marginBottom: 0 }}>이번 핵심 화에 손에 들어온 카드만 쓸 수 있습니다. 같은 카드를 핵심 화 3번 연속 쓰면 상투 표현 게이지가 +20 쌓입니다.</p>
        </div>
      )}

      {g.readerRequest && (
        <div className={`request ${dir === g.readerRequest.direction ? 'met' : ''}`}>
          <div className="tiny muted">💬 베스트 댓글 · {g.readerRequest.nick}</div>
          <div className="txt">"{g.readerRequest.text}"</div>
          <div className="tiny">
            {dir === g.readerRequest.direction
              ? '✓ 요청을 들어줍니다 · 유입 +12%, 하차 감소'
              : `'${direction(g.readerRequest.direction).name}' 소재를 고르면 독자가 만족합니다`}
          </div>
        </div>
      )}

      <div className="card">
        <h3>{isKey ? '나머지 회차' : '이번 아크'} 소재</h3>
        <p className="tiny muted" style={{ marginTop: -4 }}>
          아크마다 소재 {offers.length}장이 손에 들어옵니다. 연재 단계(초반·중반·후반)마다 나오는 소재가 달라지고, 고른 소재가 다음 이야기를 부르기도 합니다.
        </p>
        <div className="stack" style={{ gap: 8 }}>
          {offers.map((id) => {
            const m = material(id)
            const d = direction(m.dir)
            const fit = gd.directionFit[m.dir] ?? 1
            const same = n.lastDirection === m.dir
            const chainFrom = m.chainOnly ? (n.chains ?? []).find((c) => c.id === id)?.from : undefined
            const uses = materialUses(n, id)
            const pen = reusePenalty(n, id)
            return (
              <button key={id} className={`pcard mat ${mat === id ? 'on' : ''} ${same ? 'warn' : ''} ${m.chainOnly ? 'chain' : ''}`} onClick={() => setMat(id)}>
                {chainFrom && <div className="tiny chain-label">🔗 '{material(chainFrom).name}'에서 이어지는 이야기 · 독자 기대감 (하차 감소)</div>}
                <div className="between">
                  <div className="n">
                    {m.name}
                    {g.readerRequest?.direction === m.dir && ' 💬'}
                    {m.dir === 'twist' && n.foreshadow && ' 🧵'}
                  </div>
                  <span className={`pill ${fit > 1.04 ? 'green' : fit < 0.96 ? 'red' : ''}`}>
                    {d.name}{fit > 1.04 ? ' · 잘 맞음' : fit < 0.96 ? ' · 약함' : ''}
                  </span>
                </div>
                <div className="d">{fill(m.desc, n.cast)}</div>
                <div className="fx">
                  {fxTags(m.fx).map((t) => <span key={t.t} className={t.good ? 'up' : 'down'}>{t.t}</span>)}
                  {pen > 0 && <span className="down">재탕 {uses + 1}번째 · 품질 −{Math.round(pen * 100)}%</span>}
                </div>
                {m.next && materialUses(n, m.next.id) === 0 && (
                  <div className="tiny muted" style={{ marginTop: 3 }}>🔗 고르면 {m.next.after}아크 뒤 '{material(m.next.id).name}' 이야기가 이어질 수 있음</div>
                )}
              </button>
            )
          })}
        </div>
        {n.lastDirection === dir && <p className="tiny down" style={{ marginBottom: 0 }}>지난 아크와 같은 방향의 소재입니다. 품질이 조금 떨어지고 상투 표현이 더 쌓입니다.</p>}
      </div>

      <Foreshadow
        planted={!!n.foreshadow}
        ripeness={foreshadowRipeness(n)}
        isTwist={dir === 'twist'}
        plant={plant}
        setPlant={setPlant}
      />

      <div className="card">
        <div className="between">
          <h3 style={{ margin: 0 }}>화당 분량</h3>
          <b className="num">{length.toLocaleString()}자</b>
        </div>
        <input
          type="range"
          min={BAL.length.min}
          max={BAL.length.max}
          step={BAL.length.step}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
        />
        <div className="between small">
          <span className={lengthNote.c}>{lengthNote.t}</span>
          <span className={cost > g.stamina ? 'down' : 'muted'}>
            체력 −{Math.round(cost)} (현재 {Math.round(g.stamina)})
          </span>
        </div>
        {cost > g.stamina && <p className="small down" style={{ marginBottom: 0 }}>체력이 모자라 바닥난 채로 쓰게 됩니다. 분량을 줄이거나 '일상' 방향을 고려하세요.</p>}
      </div>

      <button
        className="btn primary block big-cta"
        disabled={!ready || !!g.pendingEvent}
        onClick={() => play({ direction: dir, material: mat, length, cards: isKey ? cards : undefined, foreshadow: plant && dir !== 'twist' && !n.foreshadow })}
      >
        {ready ? `연재하기 (${to - from + 1}화)` : '카드 세 장을 모두 골라 주세요'}
      </button>
      <button className="btn ghost block small" onClick={() => go('home')}>작업실로</button>
    </div>
  )
}

function fxTags(f: ArcFx): { t: string; good: boolean }[] {
  const out: { t: string; good: boolean }[] = []
  const p = (v: number) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`
  if (f.q) out.push({ t: `품질 ${p(f.q)}`, good: f.q > 0 })
  if (f.inflow) out.push({ t: `유입 ${p(f.inflow)}`, good: f.inflow > 0 })
  if (f.retention) out.push({ t: f.retention > 0 ? '하차 감소' : '하차 증가', good: f.retention > 0 })
  if (f.cliff) out.push({ t: '절단 강화', good: true })
  if (f.stamina) out.push({ t: `체력 소모 ${p(f.stamina)}`, good: f.stamina < 0 })
  if (f.cliche) out.push({ t: `상투 ${f.cliche > 0 ? '+' : '−'}${Math.abs(f.cliche)}`, good: f.cliche < 0 })
  if (f.fans) out.push({ t: `팬 +${f.fans}`, good: true })
  if (f.money) out.push({ t: `돈 +${Math.round(f.money / 10000)}만`, good: true })
  if (f.writing) out.push({ t: `필력 +${f.writing}`, good: true })
  if (f.structure) out.push({ t: `구성 +${f.structure}`, good: true })
  return out
}

function Foreshadow({ planted, ripeness, isTwist, plant, setPlant }: {
  planted: boolean
  ripeness: number
  isTwist: boolean
  plant: boolean
  setPlant: (v: boolean) => void
}) {
  if (planted) {
    const pct = Math.round(ripeness * 15)
    return (
      <div className="card foreshadow on">
        <div className="between">
          <b>🧵 깔아 둔 떡밥</b>
          <span className="pill gold">숙성 {Math.round(ripeness * 100)}%</span>
        </div>
        <div className="meter" style={{ margin: '8px 0 6px' }}><div style={{ width: `${ripeness * 100}%`, background: 'var(--gold)' }} /></div>
        <div className="small muted">
          {isTwist
            ? `이번 반전 아크에서 회수합니다 · 품질 +${pct}%, 절단 강화`
            : `'반전' 아크에서 회수하면 품질 +${pct}% (3아크 묵히면 최대 +15%)`}
        </div>
      </div>
    )
  }
  if (isTwist) return null
  return (
    <button className={`card foreshadow ${plant ? 'on' : ''}`} onClick={() => setPlant(!plant)} style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}>
      <div className="between">
        <b>🧵 떡밥 깔기</b>
        <span className={`toggle ${plant ? 'on' : ''}`} />
      </div>
      <div className="small muted" style={{ marginTop: 4 }}>
        이번 품질 −3%. 묵혀 두었다가 '반전' 아크에서 회수하면 품질이 최대 +15% 오르고 절단이 강해집니다.
      </div>
    </button>
  )
}
