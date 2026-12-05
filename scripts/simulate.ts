// 자동 플레이 시뮬레이터: 봇 수천 판을 돌려 기획서의 "1주차 통과 기준"을 확인한다.
// 실행: npm run sim  (옵션: node scripts/simulate.ts 2000)
import { GENRES, BAL } from '../src/core/data.ts'
import { newGame } from '../src/core/engine.ts'
import { Rng } from '../src/core/rng.ts'
import { playNovel, randomBot, skilledBot, casualBot, sanityCheck, bestTropes, type Bot, type NovelOutcome } from '../src/core/bots.ts'
import type { GenreId } from '../src/core/types.ts'

const N = Number(process.argv[2] ?? 1000)
const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

const errs = sanityCheck()
if (errs.length) {
  console.error('데이터 오류:', errs)
  process.exit(1)
}

function run(bot: Bot, games: number, tag: string) {
  const first: NovelOutcome[] = []
  const second: NovelOutcome[] = []
  for (let i = 0; i < games; i++) {
    const seed = `${tag}-${i}`
    const r = new Rng(i * 7919 + 13)
    let s = newGame(seed, 'bot')
    const a = playNovel(s, bot, r)
    first.push(a.outcome)
    s = a.state
    if (!s.ending) {
      const b = playNovel(s, bot, r)
      second.push(b.outcome)
    }
  }
  return { first, second }
}

function summary(name: string, xs: NovelOutcome[]) {
  return {
    name,
    n: xs.length,
    reached1: avg(xs.map((x) => (x.reached1 ? 1 : 0))),
    completed: avg(xs.map((x) => (x.completed ? 1 : 0))),
    bankrupt: avg(xs.map((x) => (x.bankrupt ? 1 : 0))),
    arcs: avg(xs.map((x) => x.arcs)),
    bestRank: avg(xs.map((x) => x.bestRank ?? 25)),
    peak: avg(xs.map((x) => x.peakReaders)),
    revenue: avg(xs.map((x) => x.revenue)),
  }
}

function printRow(o: ReturnType<typeof summary>) {
  console.log(
    `${o.name.padEnd(18)} n=${String(o.n).padStart(5)}  1위 ${pct(o.reached1).padStart(6)}  완결 ${pct(o.completed).padStart(6)}  파산 ${pct(o.bankrupt).padStart(6)}  아크 ${o.arcs.toFixed(1)}  최고순위 ${o.bestRank.toFixed(1)}  최대독자 ${Math.round(o.peak).toLocaleString()}  수익 ${Math.round(o.revenue / 10000).toLocaleString()}만`,
  )
}

console.log(`\n== 연재왕 밸런스 시뮬레이션 (봇 ${N}판 × 2작품) ==\n`)
const rnd = run(randomBot, N, 'rnd')
const sk = run(skilledBot, N, 'sk')
const cas = run(casualBot, N, 'cas')
const rows = [
  summary('무작위 1작품', rnd.first), summary('무작위 2작품', rnd.second),
  summary('보통 1작품', cas.first), summary('보통 2작품', cas.second),
  summary('숙련 1작품', sk.first), summary('숙련 2작품', sk.second),
]
rows.forEach(printRow)
const q = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); return Math.round(a[Math.floor(p * (a.length - 1))]) }
for (const [name, xs] of [['무작위1', rnd.first], ['무작위2', rnd.second], ['숙련1', sk.first], ['숙련2', sk.second]] as const) {
  const ps = xs.map((x) => x.peakScore)
  console.log(`  최고 인기점수 ${name}: p10 ${q(ps, 0.1)} p50 ${q(ps, 0.5)} p90 ${q(ps, 0.9)}`)
}

// 조합 쏠림: 장르 정석 조합별 숙련 봇 1위 도달률
console.log('\n-- 장르×트로프 조합별 숙련 봇 1위 도달률 (1작품) --')
const combos: { genre: GenreId; tropes: string[] }[] = []
for (const g of GENRES) {
  const best = bestTropes(g.id)
  combos.push({ genre: g.id, tropes: best })
  combos.push({ genre: g.id, tropes: [best[1], best[0]] })
}
const comboRates: { label: string; rate: number }[] = []
const perCombo = Math.max(100, Math.round(N / 4))
for (const c of combos) {
  const outs: NovelOutcome[] = []
  for (let i = 0; i < perCombo; i++) {
    const s = newGame(`combo-${c.genre}-${c.tropes.join('')}-${i}`, 'bot')
    outs.push(playNovel(s, skilledBot, new Rng(i * 31 + 7), c).outcome)
  }
  const rate = avg(outs.map((o) => (o.reached1 ? 1 : 0)))
  const label = `${GENRES.find((g) => g.id === c.genre)!.name} ${c.tropes.join('+')}`
  comboRates.push({ label, rate })
}
comboRates.sort((a, b) => b.rate - a.rate)
for (const c of comboRates) console.log(`  ${c.label.padEnd(16)} ${pct(c.rate)}`)

// 통과 기준
const skAll = summary('숙련 전체', [...sk.first, ...sk.second])
const rnd2 = summary('', rnd.second)
const sk2 = summary('', sk.second)
const cas2 = summary('', cas.second)
const [top, second] = comboRates
const checks = [
  {
    name: '조합 쏠림',
    rule: '1위 조합 도달률이 2위 조합보다 20% 넘게 높지 않음',
    value: `${top.label} ${pct(top.rate)} vs ${second.label} ${pct(second.rate)}`,
    pass: top.rate <= second.rate * 1.2 + 0.005,
  },
  { name: '랜덤 플레이', rule: '무작위 완결률 10% 이상 (2작품 기준)', value: pct(rnd2.completed), pass: rnd2.completed >= 0.1 },
  { name: '숙련 플레이', rule: '숙련 봇 1위 도달률 30~50%', value: pct(skAll.reached1), pass: skAll.reached1 >= 0.3 && skAll.reached1 <= 0.5 },
  {
    name: '파산',
    rule: '첫 작품을 뺀 파산률 15~30% (보통 봇 기준)',
    value: `보통 ${pct(cas2.bankrupt)} (무작위 ${pct(rnd2.bankrupt)}, 숙련 ${pct(sk2.bankrupt)})`,
    pass: cas2.bankrupt >= 0.15 && cas2.bankrupt <= 0.3,
  },
  {
    name: '플레이 시간',
    rule: `아크 ${BAL.totalEpisodes / BAL.arcLength}개로 완결`,
    value: `숙련 평균 ${avg(sk.first.filter((x) => x.completed).map((x) => x.arcs)).toFixed(1)}아크`,
    pass: Math.abs(avg(sk.first.filter((x) => x.completed).map((x) => x.arcs)) - 30) <= 3,
  },
]
console.log('\n-- 통과 기준 --')
for (const c of checks) console.log(`  [${c.pass ? '통과' : '미달'}] ${c.name.padEnd(8)} ${c.value}   (${c.rule})`)
const allPass = checks.every((c) => c.pass)
console.log(`\n결과: ${allPass ? '모든 기준 통과' : '미달 항목 있음'}\n`)
process.exitCode = allPass ? 0 : 1
