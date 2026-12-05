import { useState } from 'react'
import { origin } from '../../core/data.ts'
import { encodeSave } from '../../platform/saveCode.ts'
import { useStore } from '../../store.ts'

export function Settings() {
  const g = useStore((s) => s.game)!
  const reset = useStore((s) => s.resetAll)
  const toast = useStore((s) => s.showToast)
  const [code, setCode] = useState('')
  const [askReset, setAskReset] = useState(false)

  return (
    <div className="stack">
      <h2>설정</h2>
      <div className="card">
        <h3>작가 정보</h3>
        <div className="small">필명 {g.penName} · {origin(g.originId).name}</div>
        <div className="small">시드 <b>{g.seed}</b> <span className="muted">(친구에게 알려 주면 같은 출신·이벤트 순서로 시작)</span></div>
        <div className="small">완결작 {g.completed.length}편 · 진행 아크 {g.arcsPlayed}개</div>
      </div>

      <div className="card">
        <h3>세이브 코드</h3>
        <p className="small muted" style={{ marginTop: 0 }}>브라우저 데이터를 지워도 이 코드로 복구할 수 있습니다. 진행은 자동 저장됩니다.</p>
        <button
          className="btn block"
          onClick={async () => {
            const c = await encodeSave(g)
            setCode(c)
            try {
              await navigator.clipboard.writeText(c)
              toast('세이브 코드를 복사했습니다')
            } catch {
              toast('아래 코드를 직접 복사하세요')
            }
          }}
        >
          세이브 코드 만들기
        </button>
        {code && <textarea className="input" style={{ marginTop: 8 }} readOnly value={code} onFocus={(e) => e.currentTarget.select()} />}
      </div>

      <div className="card">
        <h3>처음부터</h3>
        {askReset ? (
          <div className="grid2">
            <button className="btn ghost" onClick={() => setAskReset(false)}>취소</button>
            <button className="btn primary" onClick={reset}>정말 지우기</button>
          </div>
        ) : (
          <button className="btn ghost block" onClick={() => setAskReset(true)}>저장 데이터 지우고 타이틀로</button>
        )}
      </div>
      <p className="tiny muted" style={{ textAlign: 'center' }}>연재왕 MVP v0.1 · 등장하는 작품·플랫폼은 모두 가상입니다</p>
    </div>
  )
}
