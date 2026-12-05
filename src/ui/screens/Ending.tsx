import { useStore } from '../../store.ts'
import { rankText, won } from '../format.ts'

export function Ending() {
  const g = useStore((s) => s.game)!
  const reset = useStore((s) => s.resetAll)
  const n = g.novel
  return (
    <div className="stack">
      <div className="ending-hero">
        <div className="emoji">💼</div>
        <h2 style={{ fontSize: 24 }}>재취업 엔딩</h2>
        <p className="muted">
          통장이 바닥났습니다. {g.penName} 작가는 연재를 접고 다시 출근하기로 했습니다.
        </p>
      </div>
      <div className="card">
        <h3>작가 인생 결산</h3>
        <div className="small">완결작 {g.completed.length}편</div>
        {g.completed.map((c, i) => (
          <div key={i} className="small muted">· {c.title} — {c.honor}, 최고 {rankText(c.bestRank)}</div>
        ))}
        {n && <div className="small" style={{ marginTop: 6 }}>중단한 작품: {n.title} ({n.episodes}화, 최고 {rankText(n.bestRank)})</div>}
        <div className="small" style={{ marginTop: 6 }}>최종 잔고 {won(g.money)}</div>
      </div>
      <div className="hint">
        다음엔 유료 전환 전 한 달 생활비를 남겨 두세요. 매출이 약하면 조력자를 줄이거나 100화 이후 조기 완결하고 새 작품으로 갈아타는 것도 방법입니다.
      </div>
      <button className="btn primary block big-cta" onClick={reset}>처음부터 다시</button>
    </div>
  )
}
