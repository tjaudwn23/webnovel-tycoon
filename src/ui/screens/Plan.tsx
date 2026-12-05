import { useMemo, useState } from 'react'
import { GENRES, TITLE_WORDS, TROPES, genre, item } from '../../core/data.ts'
import { previewAudience, titleOffer } from '../../core/engine.ts'
import { composeTitle, titleHotCount, titleLength } from '../../core/text.ts'
import type { GenreId, NovelPlan, Pov } from '../../core/types.ts'
import { useStore } from '../../store.ts'
import { CoverArt } from '../components/CoverArt.tsx'
import { won } from '../format.ts'

export function Plan() {
  const g = useStore((s) => s.game)!
  const start = useStore((s) => s.startNovel)
  const go = useStore((s) => s.go)
  const tutorial = g.novelCount === 0

  const [gen, setGen] = useState<GenreId>(tutorial ? 'hunter' : 'hyeonpan')
  const [tropes, setTropes] = useState<string[]>(tutorial ? ['각성'] : [])
  const [pov, setPov] = useState<Pov>('first')
  const [parts, setParts] = useState<[string, string, string]>(tutorial ? ['', '헌터', '(이/가) 되었다'] : ['', '', ''])

  const gd = genre(gen)
  const plan: NovelPlan = { genre: gen, tropes, pov, titleParts: parts }
  const ready = tropes.length > 0 && parts[1] !== ''
  const preview = useMemo(() => (ready ? previewAudience(plan, g) : null), [gen, tropes, pov, parts, ready, g])
  const title = composeTitle(parts)
  const len = titleLength(title)
  const hot = titleHotCount(parts)

  const toggleTrope = (t: string) => {
    setTropes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length >= 2 ? [cur[1], t] : [...cur, t]))
  }
  const setPart = (i: 0 | 1 | 2, v: string) => {
    setParts((cur) => {
      const next = [...cur] as [string, string, string]
      next[i] = cur[i] === v && i !== 1 ? '' : v
      return next
    })
  }
  const fitsGenre = (w: { genres?: string[] }) => !w.genres || w.genres.includes(gen)
  // 작품마다 제목 단어 카드가 일부만 손에 들어온다 (고른 카드는 계속 보인다)
  const offer = titleOffer(g, gen)
  const inHand = (i: 0 | 1 | 2, list: string[]) => (w: { text: string }) => list.includes(w.text) || parts[i] === w.text

  return (
    <div className="stack">
      <h2>신작 기획</h2>
      {tutorial && (
        <div className="hint">
          처음이라면 <b>추천 조합(헌터 + 각성)</b>으로 시작해 보세요. 헌터 독자는 각성 트로프를 가장 많이 찾습니다. 제목 앞에 붙일 <b>수식어 카드</b> 하나만 골라 주세요.
        </div>
      )}

      <div className="card">
        <h3>① 장르</h3>
        <div className="grid2">
          {GENRES.map((x) => (
            <button key={x.id} className={`pcard ${gen === x.id ? 'on' : ''} ${tutorial && x.id === 'hunter' ? 'rec' : ''}`} onClick={() => setGen(x.id)}>
              <div className="n">{x.icon} {x.name}</div>
              <div className="d">{x.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="between">
          <h3>② 핵심 트로프 (1~2개)</h3>
          <span className="tiny muted">★ = {gd.name} 정석 · 🔥 = 지금 유행</span>
        </div>
        <div className="chips">
          {TROPES.map((t) => {
            const fit = gd.tropeFit[t.id]
            return (
              <button
                key={t.id}
                title={t.desc}
                className={`chip ${tropes.includes(t.id) ? 'on' : ''} ${t.id === g.trendTrope ? 'trend' : ''} ${tutorial && t.id === '각성' ? 'rec' : ''}`}
                onClick={() => toggleTrope(t.id)}
              >
                {fit ? '★ ' : ''}{t.name}
              </button>
            )
          })}
        </div>
        <p className="tiny muted" style={{ margin: '8px 0 0' }}>
          정석 조합은 독자가 오래 남고, 엇갈린 조합은 화제성이 올라 유입이 늘지만 적합도가 떨어집니다.
        </p>
      </div>

      <div className="card">
        <h3>③ 시점</h3>
        <div className="grid2">
          {(['first', 'third'] as Pov[]).map((p) => {
            const bonus = p === 'first' ? gd.firstPersonFit : -gd.firstPersonFit
            return (
              <button key={p} className={`pcard ${pov === p ? 'on' : ''}`} onClick={() => setPov(p)}>
                <div className="n">{p === 'first' ? '1인칭' : '3인칭'}</div>
                <div className={bonus > 0 ? 'bonus' : bonus < 0 ? 'malus' : 'd'}>
                  {bonus > 0 ? `${gd.name} 선호 +${Math.round(bonus * 100)}%` : bonus < 0 ? `적합도 ${Math.round(bonus * 100)}%` : '영향 없음'}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="card manuscript">
        <h3>④ 제목 (단어 카드 조합)</h3>
        <p className="tiny muted" style={{ marginTop: -4 }}>이번 작품에 손에 들어온 단어 카드입니다. 작품마다 달라집니다.</p>
        <div className="slot-label">수식어</div>
        <div className="chips">
          {TITLE_WORDS.mod.filter(fitsGenre).filter(inHand(0, offer.mod)).map((w) => (
            <button key={w.text} className={`chip ${parts[0] === w.text ? 'on' : ''}`} onClick={() => setPart(0, w.text)}>
              {w.hot ? '🔥' : ''}{w.text}
            </button>
          ))}
        </div>
        <div className="slot-label">정체</div>
        <div className="chips">
          {TITLE_WORDS.ident.filter(fitsGenre).filter(inHand(1, offer.ident)).map((w) => (
            <button key={w.text} className={`chip ${parts[1] === w.text ? 'on' : ''}`} onClick={() => setPart(1, w.text)}>
              {w.hot ? '🔥' : ''}{w.text}
            </button>
          ))}
        </div>
        <div className="slot-label">어미</div>
        <div className="chips">
          {TITLE_WORDS.end.filter((w) => w.text).filter(inHand(2, offer.end)).map((w) => (
            <button key={w.text} className={`chip ${parts[2] === w.text ? 'on' : ''}`} onClick={() => setPart(2, w.text)}>
              {w.hot ? '🔥' : ''}{w.text.replace(/\(([^/]+)\/([^)]+)\)/, '$1·$2')}
            </button>
          ))}
        </div>
        <div className="card" style={{ marginTop: 12, textAlign: 'center' }}>
          <div className="tiny muted">미리보기</div>
          <div className="novel-title" style={{ fontSize: 19 }}>{parts[1] ? title : '정체 카드를 골라 주세요'}</div>
          <div className="row" style={{ justifyContent: 'center', marginTop: 6, gap: 6 }}>
            <span className={`pill ${len >= 10 && len <= 14 ? 'green' : ''}`}>공백 제외 {len}자{len >= 10 && len <= 14 ? ' · 클릭률 +10%' : ''}</span>
            <span className={`pill ${hot ? 'gold' : ''}`}>인기 키워드 {hot}개{hot ? ` · +${hot * 5}%` : ''}</span>
          </div>
        </div>
      </div>

      {preview && (
        <div className="card rise">
          <div className="row">
            <CoverArt g={gen} size={52} />
            <div style={{ flex: 1 }}>
              <div className="between small"><span>예상 독자층</span><b>{preview.reach}</b></div>
              <div className="meter"><div style={{ width: `${preview.reach}%`, background: 'var(--green)' }} /></div>
              <div className="row tiny muted" style={{ marginTop: 6, gap: 10, flexWrap: 'wrap' }}>
                <span>장르 적합도 ×{preview.fit.toFixed(2)}</span>
                <span>제목 클릭률 ×{preview.ctr.toFixed(2)}</span>
                {preview.trend && <span className="up">유행 트로프 🔥</span>}
              </div>
            </div>
          </div>
          {g.money >= item('cover').price && (
            <p className="tiny muted" style={{ marginBottom: 0 }}>
              표지 작가({won(item('cover').price)})는 연재 시작 후 성장·상점에서 고용할 수 있습니다.
            </p>
          )}
        </div>
      )}

      <div className="grid2">
        {g.novelCount > 0 || g.novel ? <button className="btn ghost" onClick={() => go('home')}>취소</button> : <span />}
        <button className="btn primary" disabled={!ready} onClick={() => start(plan)}>연재 시작</button>
      </div>
    </div>
  )
}
