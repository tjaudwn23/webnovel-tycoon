import { useEffect, useRef, useState } from 'react'

/** 숫자가 올라가는 연출 */
export function CountUp({ to, from = 0, ms = 1100, format = (n: number) => Math.round(n).toLocaleString('ko-KR') }: {
  to: number
  from?: number
  ms?: number
  format?: (n: number) => string
}) {
  const [v, setV] = useState(from)
  const raf = useRef(0)
  useEffect(() => {
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      setV(from + (to - from) * e)
      if (p < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [to, from, ms])
  return <>{format(v)}</>
}
