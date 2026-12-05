import { useStore } from '../../store.ts'

export function Plot() {
  const g = useStore((s) => s.game)!
  const n = g.novel
  if (!n) return <div className="card">연재 중인 작품이 없습니다.</div>
  const roles: [string, string][] = [['hero', '주인공'], ['rival', '라이벌'], ['ally', '조력자'], ['villain', '흑막'], ['heroine', '히로인']]
  return (
    <div className="stack">
      <h2>줄거리 로그</h2>
      <div className="card">
        <div className="novel-title">{n.title}</div>
        <div className="chips" style={{ marginTop: 8 }}>
          {roles.map(([k, label]) => (
            <span key={k} className="pill">{label} {n.cast[k]}</span>
          ))}
        </div>
      </div>
      <div className="card manuscript">
        <div className="plot">
          {n.plot.map((p, i) => (
            <div key={i} className="plot-line"><span className="ep">{p.ep}화</span>{p.text}</div>
          ))}
        </div>
      </div>
      <p className="tiny muted">매 아크 고른 방향과 카드가 줄거리 한 줄로 쌓이고, 완결하면 결산 카드에 들어갑니다.</p>
    </div>
  )
}
