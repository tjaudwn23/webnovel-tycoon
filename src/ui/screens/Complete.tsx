import { useMemo, useState } from 'react'
import { genre } from '../../core/data.ts'
import { leagueName } from '../../core/engine.ts'
import { track } from '../../platform/analytics.ts'
import { useStore } from '../../store.ts'
import { num, rankText, short, won } from '../format.ts'
import { renderShareCard, shareOrDownload } from '../shareCard.ts'

export function Complete() {
  const g = useStore((s) => s.game)!
  const c = useStore((s) => s.lastCompleted)
  const go = useStore((s) => s.go)
  const watchAd = useStore((s) => s.watchAd)
  const toast = useStore((s) => s.showToast)
  const [busy, setBusy] = useState(false)
  const plotSummary = useMemo(() => g.lastPlot ?? [], [g.lastPlot])

  if (!c) {
    return <div className="card"><button className="btn primary" onClick={() => go('home')}>작업실로</button></div>
  }

  return (
    <div className="stack">
      <div className="settle pop">
        <span className="honor">{c.honor}</span>
        <h2>{c.title}</h2>
        <div className="small" style={{ opacity: 0.75 }}>
          {g.penName} 작가 · {genre(c.genre).name} · {c.episodes}화 완결
        </div>
        <div className="stats">
          <div><b>{short(c.totalViews)}</b><span>총 조회수</span></div>
          <div><b>{rankText(c.bestRank)}</b><span>최고 순위</span></div>
          <div><b>{won(c.revenue)}</b><span>연재 수익</span></div>
        </div>
      </div>

      {plotSummary.length > 0 && (
        <div className="card">
          <h3>📜 줄거리 요약</h3>
          <div className="plot">
            {plotSummary.map((p, i) => <div key={i} className="plot-line">{p}</div>)}
          </div>
        </div>
      )}

      <div className="card">
        <div className="between"><span>결산 보너스</span><b className="num">{won(g.pendingBonus || 0)}{g.pendingBonus ? '' : ' (수령 완료)'}</b></div>
        <div className="small muted">팬 일부와 장르 숙련도가 다음 작품으로 넘어갑니다. 현재 팬 {num(g.fans)}명</div>
        {!c.early && (c.bestRank ?? 99) <= 10 && (
          <div className="small up" style={{ marginTop: 4 }}>10위 안에 완결해 다음 작품은 <b>{leagueName(g)}</b>에서 연재합니다. 경쟁은 세지고 회차 단가가 오릅니다.</div>
        )}
        {g.pendingBonus > 0 && (
          <button className="btn ad block" style={{ marginTop: 10 }} onClick={() => watchAd('double_bonus')}>📺 광고 보고 결산 보너스 2배</button>
        )}
      </div>

      <button
        className="btn block"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            const blob = await renderShareCard(c, g.penName, plotSummary)
            const how = await shareOrDownload(blob, `연재왕_${c.title}.png`)
            track('share_card', { how })
            toast(how === 'shared' ? '공유했습니다' : '결산 카드 이미지를 저장했습니다')
          } finally {
            setBusy(false)
          }
        }}
      >
        📸 결산 카드 공유하기
      </button>
      <button className="btn primary block big-cta" onClick={() => go('plan')}>다음 작품 기획하기</button>
    </div>
  )
}
