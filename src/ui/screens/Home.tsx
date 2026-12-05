import { useState } from 'react'
import { BAL, genre } from '../../core/data.ts'
import { canCompleteEarly, monthlyCost, rivalInfo } from '../../core/engine.ts'
import { useStore } from '../../store.ts'
import { CoverArt } from '../components/CoverArt.tsx'
import { Sparkline } from '../components/Sparkline.tsx'
import { num, rankText, short, won } from '../format.ts'

export function Home() {
  const g = useStore((s) => s.game)!
  const go = useStore((s) => s.go)
  const complete = useStore((s) => s.completeNovel)
  const watchAd = useStore((s) => s.watchAd)
  const n = g.novel

  if (!n) {
    return (
      <div className="stack">
        <div className="card manuscript" style={{ textAlign: 'center', padding: 26 }}>
          <div style={{ fontSize: 40 }}>📝</div>
          <h2 style={{ margin: '6px 0' }}>새 작품을 기획할 시간</h2>
          <p className="muted small" style={{ marginTop: 0 }}>
            {g.completed.length ? '완결한 작품의 팬 일부가 다음 작품으로 따라옵니다.' : '장르와 트로프를 골라 첫 작품을 시작하세요.'}
          </p>
          <button className="btn primary block big-cta" onClick={() => go('plan')}>신작 기획하기</button>
        </div>
        <Completed />
      </div>
    )
  }

  const done = n.episodes >= BAL.totalEpisodes
  const paid = n.episodes >= n.paidStart
  const progress = n.episodes / BAL.totalEpisodes
  const prevReaders = n.readerHistory.length > 1 ? n.readerHistory[n.readerHistory.length - 2] : 0
  const diff = Math.round(n.readers) - prevReaders

  return (
    <div className="stack">
      {g.novelCount === 1 && n.episodes === 0 && (
        <div className="hint">👋 <b>첫 연재를 시작해 보세요.</b> 1화는 카드를 직접 놓는 핵심 화입니다.</div>
      )}

      <div className="card">
        <div className="novel-cover">
          <CoverArt g={n.plan.genre} ep={n.episodes} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 4 }}>
              <span className="pill">{genre(n.plan.genre).name}</span>
              {n.plan.tropes.map((t) => (
                <span key={t} className={`pill ${t === g.trendTrope ? 'gold' : ''}`}>#{t}</span>
              ))}
              {paid ? <span className="pill green">유료</span> : <span className="pill blue">무료 ~{n.paidStart - 1}화</span>}
            </div>
            <div className="novel-title">{n.title}</div>
            <div className="progress-ep">
              {n.episodes}화 / {BAL.totalEpisodes}화 · 다음 {Math.min(n.episodes + 1, BAL.totalEpisodes)}화
            </div>
            <div className="meter" style={{ marginTop: 6 }}>
              <div style={{ width: `${progress * 100}%`, background: 'var(--red)' }} />
            </div>
          </div>
        </div>

        <div className="grid3" style={{ marginTop: 12 }}>
          <div className="stat">
            <div className="k">장르 순위</div>
            <div className="v">{rankText(n.rank)}</div>
            <div className="d muted">최고 {rankText(n.bestRank)}</div>
          </div>
          <div className="stat">
            <div className="k">{paid ? '결제 독자' : '화당 독자'}</div>
            <div className="v">{short(n.readers)}</div>
            <div className={`d ${diff >= 0 ? 'up' : 'down'}`}>{n.episodes ? `${diff >= 0 ? '▲' : '▼'} ${num(Math.abs(diff))}` : '—'}</div>
          </div>
          <div className="stat">
            <div className="k">선호작</div>
            <div className="v">{short(n.favorites)}</div>
            <div className="d muted">수익 {won(n.revenue)}</div>
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <Sparkline data={n.readerHistory} />
        </div>
      </div>

      <RivalCard />

      {done ? (
        <button className="btn green block big-cta" onClick={complete}>🎉 {BAL.totalEpisodes}화 완결! 결산 보기</button>
      ) : (
        <button className="btn primary block big-cta" onClick={() => go('arc')}>
          ✍️ 오늘 연재하기 · {n.episodes + 1}~{Math.min(n.episodes + BAL.arcLength, BAL.totalEpisodes)}화
        </button>
      )}

      {g.stamina < 40 && !done && (
        <button className="btn ad block" onClick={() => watchAd('stamina')}>📺 광고 보고 체력 +50</button>
      )}
      {n.contest === 'lost' && n.contestDeadlineEp && n.episodes - n.contestDeadlineEp < BAL.arcLength && (
        <button className="btn ad block" onClick={() => watchAd('contest_retry')}>📺 광고 보고 공모전 재심사 받기</button>
      )}

      <div className="card">
        <div className="between small">
          <span className="muted">월 고정비 (생활비·장비·조력자)</span>
          <b className="num">{won(monthlyCost(g))}</b>
        </div>
        <div className="between small" style={{ marginTop: 4 }}>
          <span className="muted">다음 지출까지</span>
          <b className="num">{30 - (g.day - g.lastMonthCharge)}일</b>
        </div>
        {g.novelCount > 1 && g.money < monthlyCost(g) && (
          <p className="small down" style={{ marginBottom: 0 }}>⚠️ 다음 달 생활비가 모자랍니다. 돈이 바닥나면 재취업 엔딩입니다.</p>
        )}
      </div>

      {g.log.length > 0 && (
        <div className="card">
          <h3>최근 소식</h3>
          {g.log.slice(0, 4).map((l, i) => (
            <div key={i} className="small muted">· {l}</div>
          ))}
        </div>
      )}

      {canCompleteEarly(g) && <EarlyComplete onConfirm={complete} />}

      <Completed />
    </div>
  )
}

function EarlyComplete({ onConfirm }: { onConfirm: () => void }) {
  const [ask, setAsk] = useState(false)
  if (!ask) {
    return (
      <button className="btn ghost block small" onClick={() => setAsk(true)}>
        조기 완결하고 다음 작품 준비하기
      </button>
    )
  }
  return (
    <div className="card">
      <p className="small" style={{ marginTop: 0 }}>
        지금 완결하면 결산 보너스가 절반이 되고 칭호 대신 '조기 완결'이 남습니다.
      </p>
      <div className="grid2">
        <button className="btn ghost small" onClick={() => setAsk(false)}>계속 연재</button>
        <button className="btn primary small" onClick={onConfirm}>조기 완결</button>
      </div>
    </div>
  )
}

function Completed() {
  const g = useStore((s) => s.game)!
  if (!g.completed.length) return null
  return (
    <div className="card">
      <h3>완결작</h3>
      {g.completed.map((c, i) => (
        <div key={i} className="between small" style={{ padding: '6px 0', borderTop: i ? '1px solid var(--line)' : 0 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{c.title}</div>
            <div className="tiny muted">
              {genre(c.genre).name} · {c.episodes}화 · 최고 {rankText(c.bestRank)}
            </div>
          </div>
          <span className="pill gold">{c.honor}</span>
        </div>
      ))}
    </div>
  )
}

function RivalCard() {
  const g = useStore((s) => s.game)!
  const { above, below } = rivalInfo(g)
  if (!above && !below) return null
  const unit = g.novel && g.novel.episodes >= g.novel.paidStart ? '결제 독자' : '독자'
  return (
    <div className="card rival">
      {above ? (
        <div>
          <div className="tiny muted">🎯 라이벌 (바로 위 순위)</div>
          <div className="between">
            <b className="t">{above.title}</b>
            <span className="small down num">{unit} {num(above.gap)}명 차이</span>
          </div>
        </div>
      ) : (
        <div className="small" style={{ fontWeight: 800, color: 'var(--gold)' }}>👑 장르 1위를 지키는 중</div>
      )}
      {below && (
        <div style={{ marginTop: 8 }}>
          <div className="tiny muted">🏃 추격자 (바로 아래 순위)</div>
          <div className="between">
            <span className="t small">{below.title}</span>
            <span className="small up num">{num(below.gap)}명 앞섬</span>
          </div>
        </div>
      )}
    </div>
  )
}
