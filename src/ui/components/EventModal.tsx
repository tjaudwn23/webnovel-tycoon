import { eventDef } from '../../core/data.ts'
import { useStore } from '../../store.ts'

export function EventModal() {
  const g = useStore((s) => s.game)
  const resolve = useStore((s) => s.resolveEvent)
  const pe = g?.pendingEvent
  if (!pe) return null
  const def = eventDef(pe.id)
  return (
    <div className="overlay">
      <div className="sheet">
        <div className="ev-kicker">{def.pool === 'system' ? '연재 소식' : '이벤트'}</div>
        <h2>{def.title}</h2>
        <p style={{ marginTop: 0 }}>{pe.text}</p>
        {def.keyEpisode && <p className="hint">이번 아크 첫 화가 <b>핵심 화</b>가 됩니다. 카드를 직접 놓으세요.</p>}
        <div style={{ marginTop: 12 }}>
          {def.choices.map((c, i) => (
            <button key={i} className="choice" onClick={() => resolve(i)}>
              <div className="l">{c.label}</div>
              {c.desc && <div className="d">{c.desc}</div>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
