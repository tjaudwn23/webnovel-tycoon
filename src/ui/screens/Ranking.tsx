import { useState } from 'react'
import { GENRES } from '../../core/data.ts'
import { genreRanking, leagueName } from '../../core/engine.ts'
import type { GenreId } from '../../core/types.ts'
import { useStore } from '../../store.ts'
import { short } from '../format.ts'

export function Ranking() {
  const g = useStore((s) => s.game)!
  const [gen, setGen] = useState<GenreId>(g.novel?.plan.genre ?? 'hunter')
  const rows = genreRanking(g, gen)
  return (
    <div className="stack">
      <div className="between">
        <h2>장르 랭킹</h2>
        <span className="pill">{leagueName(g)}</span>
      </div>
      <div className="chips">
        {GENRES.map((x) => (
          <button key={x.id} className={`chip ${gen === x.id ? 'on' : ''}`} onClick={() => setGen(x.id)}>
            {x.icon} {x.name}
          </button>
        ))}
      </div>
      <div className="card">
        {rows.map((r, i) => (
          <div key={i}>
            {i === 20 && <div className="rank-cut">— 메인 노출 20위 —</div>}
            <div className={`rank-row ${r.mine ? 'mine' : ''} ${i < 3 ? 'top3' : ''}`}>
              <div className="r">{i + 1}</div>
              <div className="t">{r.mine ? '✒️ ' : ''}{r.title}</div>
              <div className="s">{short(r.score)}</div>
            </div>
          </div>
        ))}
      </div>
      <p className="tiny muted">인기 점수 = 화당 독자 수 (유료 회차는 결제 독자 × {2.5}). 경쟁작도 같은 규칙으로 매일 순위를 다툽니다.</p>
    </div>
  )
}
