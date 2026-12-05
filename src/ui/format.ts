export function won(n: number): string {
  const v = Math.round(n)
  const abs = Math.abs(v)
  const sign = v < 0 ? '−' : ''
  if (abs >= 100000000) return `${sign}${(abs / 100000000).toFixed(abs >= 1000000000 ? 0 : 1)}억`
  if (abs >= 10000) return `${sign}${Math.round(abs / 10000).toLocaleString('ko-KR')}만`
  return `${sign}${abs.toLocaleString('ko-KR')}`
}
export function num(n: number): string {
  return Math.round(n).toLocaleString('ko-KR')
}
export function short(n: number): string {
  const v = Math.round(n)
  if (v >= 10000) return `${(v / 10000).toFixed(v >= 100000 ? 0 : 1)}만`
  return v.toLocaleString('ko-KR')
}
export function rankText(r: number | null): string {
  if (r === null) return '—'
  return r <= 20 ? `${r}위` : '순위 밖'
}
export function dayText(day: number): string {
  const m = Math.floor(day / 30) + 1
  const d = (day % 30) + 1
  return `${m}개월 ${d}일차`
}
export function pct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits)}%`
}
