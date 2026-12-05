import { useMemo, useState } from 'react'
import { origin } from '../../core/data.ts'
import { rollOrigin } from '../../core/engine.ts'
import { randomSeedString } from '../../core/rng.ts'
import { decodeSave } from '../../platform/saveCode.ts'
import { useStore } from '../../store.ts'
import { won } from '../format.ts'

export function Title() {
  const game = useStore((s) => s.game)
  const go = useStore((s) => s.go)
  const newGame = useStore((s) => s.newGame)
  const loadState = useStore((s) => s.loadState)
  const [mode, setMode] = useState<'menu' | 'new' | 'code'>('menu')
  const [pen, setPen] = useState('')
  const [seed, setSeed] = useState(() => randomSeedString())
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const o = useMemo(() => origin(rollOrigin(seed.toUpperCase())), [seed])

  const cont = () => go(game?.ending ? 'ending' : game?.novel ? 'home' : 'plan')

  return (
    <div className="title-screen">
      <div className="logo">
        <div className="kicker">WEB NOVEL TYCOON</div>
        <h1>
          연재<span>왕</span>
        </h1>
        <p>무명 작가에서 플랫폼 1위까지</p>
      </div>

      {mode === 'menu' && (
        <div className="stack">
          {game && (
            <button className="btn primary block big-cta" onClick={cont}>
              이어하기 · {game.penName}
            </button>
          )}
          <button className={`btn block big-cta ${game ? 'ghost' : 'primary'}`} onClick={() => setMode('new')}>
            새로 시작
          </button>
          <button className="btn ghost block" onClick={() => setMode('code')}>
            세이브 코드로 불러오기
          </button>
          {game && <p className="tiny muted" style={{ textAlign: 'center' }}>새로 시작하면 지금 저장된 게임은 지워집니다</p>}
        </div>
      )}

      {mode === 'new' && (
        <div className="card manuscript rise">
          <label className="field">
            <span>필명</span>
            <input className="input" maxLength={12} placeholder="예: 새벽세시" value={pen} onChange={(e) => setPen(e.target.value)} autoFocus />
          </label>

          <div className="field">
            <span>작가 출신 (시드 {seed.toUpperCase()})</span>
            <div className="card" style={{ padding: 12 }}>
              <div className="between">
                <b style={{ fontFamily: 'var(--serif)', fontSize: 17 }}>{o.name}</b>
                <button className="btn ghost small" onClick={() => setSeed(randomSeedString())}>
                  🎲 다시 뽑기
                </button>
              </div>
              <div className="small muted" style={{ margin: '4px 0 8px' }}>{o.desc}</div>
              <div className="grid3 small">
                <div className="stat"><div className="k">모아 둔 돈</div><b className="num">{won(o.money)}</b></div>
                <div className="stat"><div className="k">체력</div><b className="num">{o.stamina}</b></div>
                <div className="stat"><div className="k">월 생활비</div><b className="num">{won(o.livingCost)}</b></div>
                <div className="stat"><div className="k">필력</div><b className="num">{o.stats.writing}</b></div>
                <div className="stat"><div className="k">구성</div><b className="num">{o.stats.structure}</b></div>
                <div className="stat"><div className="k">속도</div><b className="num">{o.stats.speed}</b></div>
              </div>
            </div>
          </div>

          <label className="field">
            <span>시드 직접 입력 (친구와 같은 출발선에서 비교)</span>
            <input className="input" maxLength={12} value={seed} onChange={(e) => setSeed(e.target.value.toUpperCase())} />
          </label>

          <div className="grid2">
            <button className="btn ghost" onClick={() => setMode('menu')}>뒤로</button>
            <button className="btn primary" onClick={() => newGame(pen, seed)}>집필 시작</button>
          </div>
        </div>
      )}

      {mode === 'code' && (
        <div className="card rise">
          <label className="field">
            <span>세이브 코드</span>
            <textarea className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="YJW1.…" />
          </label>
          {err && <p className="small down">{err}</p>}
          <div className="grid2">
            <button className="btn ghost" onClick={() => setMode('menu')}>뒤로</button>
            <button
              className="btn primary"
              onClick={async () => {
                try {
                  setErr('')
                  loadState(await decodeSave(code))
                } catch (e) {
                  setErr((e as Error).message)
                }
              }}
            >
              불러오기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
