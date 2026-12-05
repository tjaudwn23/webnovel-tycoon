import { leagueName } from '../../core/engine.ts'
import { origin } from '../../core/data.ts'
import type { GameState } from '../../core/types.ts'
import { dayText, won } from '../format.ts'

export function StatusBar({ g }: { g: GameState }) {
  const st = Math.round(g.stamina)
  const stColor = st < 25 ? '#e0614c' : st < 50 ? '#e3b44a' : '#5fbf8a'
  const cl = Math.round(g.cliche)
  const clColor = cl >= 80 ? '#e0614c' : cl >= 50 ? '#e3b44a' : '#8fa6c0'
  return (
    <header className="status">
      <div className="status-row">
        <div className="who">
          ✒️ {g.penName}
          <small>
            {origin(g.originId).name} · {dayText(g.day)}
          </small>
        </div>
        <div className="money">₩ {won(g.money)}</div>
      </div>
      <div className="status-bars">
        <div className="sbar">
          체력
          <div className="track">
            <div className="fill" style={{ width: `${(st / g.maxStamina) * 100}%`, background: stColor }} />
          </div>
          <span className="val">
            {st}/{g.maxStamina}
          </span>
        </div>
        <div className="sbar">
          상투 표현
          <div className="track">
            <div className="fill" style={{ width: `${cl}%`, background: clColor }} />
          </div>
          <span className="val">{cl}</span>
        </div>
      </div>
      <div className="tiny" style={{ color: '#8f877c', marginTop: 4 }}>
        {leagueName(g)} · 유행 트로프 <b style={{ color: '#ffd98a' }}>#{g.trendTrope}</b>
      </div>
    </header>
  )
}
