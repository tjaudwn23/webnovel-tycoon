import { useStore } from '../../store.ts'
import { CountUp } from '../components/CountUp.tsx'
import { num, rankText, short, won } from '../format.ts'

export function Result() {
  const r = useStore((s) => s.lastResult)
  const g = useStore((s) => s.game)!
  const go = useStore((s) => s.go)
  const complete = useStore((s) => s.completeNovel)
  if (!r || !g.novel) {
    return (
      <div className="card">
        <p>최근 연재 결과가 없습니다.</p>
        <button className="btn primary" onClick={() => go('home')}>작업실로</button>
      </div>
    )
  }
  const n = g.novel
  const diff = r.readersAfter - r.readersBefore
  const rankUp = r.rankBefore === null ? r.rankAfter !== null : r.rankAfter !== null && r.rankAfter < r.rankBefore
  const enteredChart = (r.rankBefore === null || r.rankBefore > 20) && r.rankAfter !== null && r.rankAfter <= 20
  const paid = r.toEp >= n.paidStart

  return (
    <div className="stack">
      <div className="card manuscript result-hero">
        <div className="lbl">
          {r.skipped ? '휴재' : `${r.fromEp}~${r.toEp}화 연재 결과`}
        </div>
        <div className="lbl" style={{ marginTop: 10 }}>{paid ? '화당 결제 독자' : '화당 독자'}</div>
        <div className="big">
          <CountUp from={r.readersBefore} to={r.readersAfter} />
        </div>
        <div className={diff >= 0 ? 'up' : 'down'} style={{ fontWeight: 700 }}>
          {diff >= 0 ? '▲' : '▼'} {num(Math.abs(diff))}
          {r.paidSwitched && <span className="muted small"> (유료 전환)</span>}
        </div>
        <div className={`rank-badge pop ${r.rankAfter === 1 ? 'gold' : ''}`}>
          🏆 {rankText(r.rankBefore)} → {rankText(r.rankAfter)}
          {rankUp && ' ↑'}
        </div>
        {enteredChart && <div className="small up" style={{ marginTop: 6, fontWeight: 700 }}>장르 랭킹 20위 안에 진입! 메인 노출이 늘어납니다</div>}
        {r.rankAfter === 1 && r.rankBefore !== 1 && <div className="small" style={{ marginTop: 6, fontWeight: 800, color: 'var(--gold)' }}>🎉 장르 1위 달성!</div>}
      </div>

      {!r.skipped && (
        <div className="grid3">
          <div className="stat rise">
            <div className="k">총 조회수</div>
            <div className="v"><CountUp to={r.views} format={short} /></div>
          </div>
          <div className="stat rise" style={{ animationDelay: '0.1s' }}>
            <div className="k">새 선호작</div>
            <div className="v"><CountUp to={r.newFavorites} format={short} /></div>
          </div>
          <div className="stat rise" style={{ animationDelay: '0.2s' }}>
            <div className="k">수익</div>
            <div className="v"><CountUp to={r.revenue} format={won} /></div>
          </div>
          <div className="stat">
            <div className="k">원고 품질</div>
            <div className="v">{Math.round(r.quality * 100)}</div>
          </div>
          <div className="stat">
            <div className="k">다음 화 유지율</div>
            <div className="v">{(r.retention * 100).toFixed(1)}%</div>
          </div>
          <div className="stat">
            <div className="k">체력 소모</div>
            <div className="v">−{r.staminaUsed}</div>
          </div>
        </div>
      )}

      {(r.overtook.length > 0 || r.overtakenBy.length > 0) && (
        <div className="card">
          {r.overtook.slice(0, 3).map((t) => (
            <div key={t} className="overtake up rise">🔥 추월! <b>{t}</b></div>
          ))}
          {r.overtook.length > 3 && <div className="tiny muted">외 {r.overtook.length - 3}편 추월</div>}
          {r.overtakenBy.slice(0, 3).map((t) => (
            <div key={t} className="overtake down rise">😱 <b>{t}</b>에게 추월당함</div>
          ))}
        </div>
      )}

      {r.causes.length > 0 && (
        <div className="card">
          <h3>📊 이번 결과의 이유</h3>
          {r.causes.map((c, i) => (
            <div key={i} className={`cause ${c.good ? 'good' : 'bad'}`}>
              <span className="mark">{c.good ? '▲' : '▼'}</span>
              {c.text}
            </div>
          ))}
        </div>
      )}

      {r.news.length > 0 && (
        <div>
          {r.news.map((t, i) => (
            <div key={i} className="note">{t}</div>
          ))}
        </div>
      )}

      {r.notes.length > 0 && (
        <div>
          {r.notes.map((t, i) => (
            <div key={i} className="note">{t}</div>
          ))}
        </div>
      )}

      {r.comments.length > 0 && (
        <div className="card">
          <h3>💬 베스트 댓글</h3>
          {r.comments.map((c, i) => (
            <div key={i} className="comment rise" style={{ animationDelay: `${0.15 * i}s` }}>
              <div className="av">{c.nick.slice(0, 1)}</div>
              <div style={{ flex: 1 }}>
                <div className="nick">{c.nick}</div>
                <div className="txt">{c.text}</div>
              </div>
              <div className="likes">♥ {num(c.likes)}</div>
            </div>
          ))}
        </div>
      )}

      {r.plot.length > 0 && (
        <div className="card">
          <h3>📜 줄거리</h3>
          <div className="plot">
            {r.plot.map((p, i) => (
              <div key={i} className="plot-line"><span className="ep">{p.ep}화</span>{p.text}</div>
            ))}
          </div>
        </div>
      )}

      {r.completed ? (
        <button className="btn green block big-cta" onClick={complete}>🎉 완결! 결산 보기</button>
      ) : (
        <div className="grid2">
          <button className="btn ghost" onClick={() => go('shop')}>성장·상점</button>
          <button className="btn primary" onClick={() => go('arc')}>다음 아크 ✍️</button>
        </div>
      )}
      <button className="btn ghost block small" onClick={() => go('home')}>작업실로</button>
    </div>
  )
}
