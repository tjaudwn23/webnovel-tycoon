import { ITEMS, genre } from '../../core/data.ts'
import { canBuyItem, statPrice } from '../../core/engine.ts'
import type { GenreId, Stats } from '../../core/types.ts'
import { useStore } from '../../store.ts'
import { won } from '../format.ts'

const STATS: { id: keyof Stats; name: string; icon: string; desc: string }[] = [
  { id: 'writing', name: '필력', icon: '🖋️', desc: '원고 품질의 기본기. 높을수록 오르는 폭은 줄어든다' },
  { id: 'structure', name: '구성', icon: '🧩', desc: '자동 연재 화의 도입·절단 솜씨' },
  { id: 'speed', name: '속도', icon: '⚡', desc: '분량 대비 체력 소모가 줄어든다' },
]
const ICON: Record<string, string> = {
  keyboard: '⌨️', chair: '🪑', monitor: '🖥️', laptop: '💻', studio: '🏠', proofreader: '🔍', cover: '🎨',
}

export function Shop() {
  const g = useStore((s) => s.game)!
  const buyStat = useStore((s) => s.buyStat)
  const buyItem = useStore((s) => s.buyItem)
  const fire = useStore((s) => s.fireHelper)

  return (
    <div className="stack">
      <h2>성장·상점</h2>

      <div className="card">
        <h3>작가 스탯</h3>
        {STATS.map((st) => {
          const price = statPrice(g, st.id)
          return (
            <div key={st.id} className="shop-item">
              <div className="ic">{st.icon}</div>
              <div className="info">
                <div className="nm">
                  {st.name} <span className="num" style={{ color: 'var(--red-2)' }}>{Math.round(g.stats[st.id])}</span>
                  <span className="tiny muted"> · 강화 {g.statLevels[st.id]}회</span>
                </div>
                <div className="ds">{st.desc}</div>
              </div>
              <button className="btn small" disabled={g.money < price} onClick={() => buyStat(st.id)}>
                +3 · {won(price)}
              </button>
            </div>
          )
        })}
        <div className="small muted" style={{ marginTop: 8 }}>
          장르 숙련 (연재할수록 자동 상승):{' '}
          {(Object.keys(g.mastery) as GenreId[]).map((k) => `${genre(k).name} ${g.mastery[k]}`).join(' · ')}
        </div>
      </div>

      <div className="card">
        <h3>작업 환경</h3>
        {ITEMS.filter((i) => i.kind === 'env').map((it) => {
          const owned = g.items.includes(it.id)
          return (
            <div key={it.id} className="shop-item">
              <div className="ic">{ICON[it.id]}</div>
              <div className="info">
                <div className="nm">{it.name}</div>
                <div className="ds">{it.desc}</div>
              </div>
              {owned ? <span className="pill green">보유</span> : (
                <button className="btn small" disabled={!canBuyItem(g, it.id)} onClick={() => buyItem(it.id)}>{won(it.price)}</button>
              )}
            </div>
          )
        })}
      </div>

      <div className="card">
        <h3>조력자</h3>
        {ITEMS.filter((i) => i.kind === 'helper').map((it) => {
          const hired = g.helpers.includes(it.id)
          const coverDone = it.perNovel && g.novel?.coverBought
          return (
            <div key={it.id} className="shop-item">
              <div className="ic">{ICON[it.id]}</div>
              <div className="info">
                <div className="nm">{it.name}</div>
                <div className="ds">
                  {it.desc}
                  {it.monthly > 0 && ` · 월 ${won(it.monthly)}`}
                </div>
              </div>
              {it.perNovel ? (
                coverDone ? <span className="pill green">이번 작품 완료</span> : (
                  <button className="btn small" disabled={!canBuyItem(g, it.id)} onClick={() => buyItem(it.id)}>
                    {g.novel ? won(it.price) : '연재 중에만'}
                  </button>
                )
              ) : hired ? (
                <button className="btn ghost small" onClick={() => fire(it.id)}>해고</button>
              ) : (
                <button className="btn small" onClick={() => buyItem(it.id)}>고용</button>
              )}
            </div>
          )
        })}
        <p className="tiny muted" style={{ marginBottom: 0 }}>월 비용은 생활비와 함께 30일마다 빠져나갑니다.</p>
      </div>
    </div>
  )
}
