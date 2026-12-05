// 시드 기반 난수. 같은 시드면 같은 출신·이벤트 순서가 나온다.

export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

/** mulberry32 한 스텝. state를 받아 [값, 다음 state]를 돌려준다. */
export function nextRandom(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [v, s]
}

/** 저장 가능한 난수 스트림. state 숫자만 세이브에 넣으면 된다. */
export class Rng {
  state: number
  constructor(state: number) {
    this.state = state >>> 0
  }
  next(): number {
    const [v, s] = nextRandom(this.state)
    this.state = s
    return v
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next()
  }
  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1))
  }
  chance(p: number): boolean {
    return this.next() < p
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)]
  }
  /** 표준정규 근사 (Box-Muller) */
  normal(mean = 0, sd = 1): number {
    const u = Math.max(1e-9, this.next())
    const v = this.next()
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
}

export function randomSeedString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return s
}
