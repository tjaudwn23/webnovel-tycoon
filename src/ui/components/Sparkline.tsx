/** 독자 수 추이 미니 차트 */
export function Sparkline({ data, color = '#c4523f' }: { data: number[]; color?: string }) {
  if (data.length < 2) return <div className="tiny muted">연재가 쌓이면 독자 추이가 보입니다</div>
  const w = 300
  const h = 46
  const max = Math.max(...data, 1)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 4 - (v / max) * (h - 10)] as const)
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={color} opacity="0.1" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} />
    </svg>
  )
}
