// 자동 플레이 봇. 시뮬레이터가 밸런스를 숫자로 검증할 때 쓴다.
import { BAL, CARDS, DIRECTIONS, GENRES, ITEMS, TITLE_WORDS, TROPES, cardsBySlot, eventDef, genre, origin } from './data.ts'
import {
  buyItem, buyStat, canBuyItem, cardEffect, completeNovel, estimateStaminaCost, foreshadowRipeness, monthlyCost, playArc, playerScore, prepareArc,
  resolveEvent, startNovel, statPrice,
} from './engine.ts'
import { Rng } from './rng.ts'
import { titleCtr } from './text.ts'
import type { ArcPlan, ArcResult, DirectionId, GameState, GenreId, NovelPlan, Stats } from './types.ts'

export interface Bot {
  name: string
  plan(s: GameState, r: Rng, forced?: Partial<NovelPlan>): NovelPlan
  event(s: GameState, r: Rng): number
  arc(s: GameState, r: Rng): ArcPlan
  shop(s: GameState, r: Rng): GameState
}

// ---------------- 무작위 봇 ----------------

export const randomBot: Bot = {
  name: 'random',
  plan(_s, r, forced) {
    const g = forced?.genre ?? r.pick(GENRES).id
    const tropes = forced?.tropes ?? r.shuffle(TROPES.map((t) => t.id)).slice(0, r.int(1, 2))
    return {
      genre: g,
      tropes,
      pov: r.chance(0.5) ? 'first' : 'third',
      titleParts: [r.pick(TITLE_WORDS.mod).text, r.pick(TITLE_WORDS.ident).text, r.pick(TITLE_WORDS.end).text],
    }
  },
  event(s, r) {
    return r.int(0, eventDef(s.pendingEvent!.id).choices.length - 1)
  },
  arc(s, r) {
    const plan: ArcPlan = {
      direction: r.pick(DIRECTIONS).id,
      length: Math.round(r.range(BAL.length.min, BAL.length.max) / 100) * 100,
      foreshadow: r.chance(0.3),
    }
    if (s.keyReason) {
      plan.cards = [r.pick(cardsBySlot('intro')).id, r.pick(cardsBySlot('dev')).id, r.pick(cardsBySlot('cliff')).id]
    }
    return plan
  },
  shop(s, r) {
    if (!r.chance(0.3)) return s
    if (r.chance(0.5)) {
      const stat = r.pick(['writing', 'structure', 'speed'] as (keyof Stats)[])
      return buyStat(s, stat)
    }
    const it = r.pick(ITEMS)
    return canBuyItem(s, it.id) ? buyItem(s, it.id) : s
  },
}

// ---------------- 숙련 봇 ----------------

function bestTitle(g: GenreId): [string, string, string] {
  let best: [string, string, string] = ['', '', '']
  let bestV = -1
  for (const m of TITLE_WORDS.mod) for (const i of TITLE_WORDS.ident) for (const e of TITLE_WORDS.end) {
    const fitsG = (w: { genres?: string[] }) => !w.genres || w.genres.includes(g)
    if (!fitsG(m) || !fitsG(i)) continue
    const parts: [string, string, string] = [m.text, i.text, e.text]
    const v = titleCtr(parts)
    if (v > bestV) {
      bestV = v
      best = parts
    }
  }
  return best
}

export function bestTropes(g: GenreId, trend?: string): string[] {
  const fit = genre(g).tropeFit
  const sorted = Object.entries(fit).sort((a, b) => b[1] - a[1]).map(([t]) => t)
  if (trend && sorted.includes(trend)) return [trend, sorted.find((t) => t !== trend)!]
  return sorted.slice(0, 2)
}

function pickCards(s: GameState): [string, string, string] {
  const n = s.novel!
  const g = genre(n.plan.genre)
  const recent = n.recentKeyCards.map((x) => x.split(','))
  const choose = (slot: 'intro' | 'dev' | 'cliff', idx: number) => {
    const opts = cardsBySlot(slot)
      .map((c) => ({ id: c.id, v: slot === 'cliff' ? c.value : c.value + (g.cardBonus[c.id] ?? 0) }))
      .sort((a, b) => b.v - a.v)
    // 직전 두 핵심 화에서 같은 슬롯에 같은 카드를 썼으면 다음 후보로
    const last2 = recent.slice(-2).map((r) => r[idx])
    for (const o of opts) if (!(last2.length === 2 && last2.every((x) => x === o.id))) return o.id
    return opts[0].id
  }
  return [choose('intro', 0), choose('dev', 1), choose('cliff', 2)]
}

export const skilledBot: Bot = {
  name: 'skilled',
  plan(s, r, forced) {
    const g = forced?.genre ?? r.pick(GENRES).id
    const tropes = forced?.tropes ?? bestTropes(g, s.trendTrope)
    return {
      genre: g,
      tropes,
      pov: genre(g).firstPersonFit >= 0 ? 'first' : 'third',
      titleParts: bestTitle(g),
    }
  },
  event(s) {
    const pe = s.pendingEvent!
    const def = eventDef(pe.id)
    if (pe.id === 'slump') return 0
    if (pe.id === 'bad_comments') return 1
    if (pe.id === 'contest_open' || pe.id === 'free_promo' || pe.id === 'ip_deal') return 0
    const reserve = monthlyCost(s) * 2
    let best = 0
    let bestV = -Infinity
    def.choices.forEach((c, i) => {
      const e = c.effects
      const moneyW = s.money < reserve ? 3 : 1
      const v = ((e.money ?? 0) / 100000) * moneyW + (e.writing ?? 0) * 2.5 + (e.structure ?? 0) * 1.5 +
        (e.stamina ?? 0) * (s.stamina < 40 ? 0.4 : 0.15) + (e.fans ?? 0) / 60 + (e.inflowMul ? 4 : 0) +
        (e.readersPct ?? 0) * 40
      if (v > bestV) {
        bestV = v
        best = i
      }
    })
    return best
  },
  arc(s) {
    const n = s.novel!
    const g = genre(n.plan.genre)
    const dirs = DIRECTIONS.map((d) => ({ id: d.id as DirectionId, v: d.quality * (g.directionFit[d.id] ?? 1) }))
      .sort((a, b) => b.v - a.v)
    let dir = dirs[0].id
    if (n.lastDirection === dir) dir = dirs[1].id
    // 깔아 둔 떡밥이 있으면 반전으로 회수
    if (n.foreshadow && n.lastDirection !== 'twist' && foreshadowRipeness(n) >= 1) dir = 'twist'
    // 독자 요청이 장르에 크게 안 맞지 않으면 들어준다
    const req = s.readerRequest
    if (req && !n.foreshadow && req.direction !== n.lastDirection && (g.directionFit[req.direction] ?? 1) >= 1.0) dir = req.direction
    if (dir === 'twist' && n.lastDirection === 'twist') dir = dirs.find((d) => d.id !== 'twist')!.id
    let length = 6000
    const after = s.stamina - estimateStaminaCost(s, length, dir)
    if (after < 15) length = 5300
    if (s.stamina - estimateStaminaCost(s, length, dir) < 5) dir = 'daily'
    const plan: ArcPlan = { direction: dir, length, foreshadow: !n.foreshadow && dir !== 'twist' }
    if (s.keyReason) plan.cards = pickCards(s)
    return plan
  },
  shop(s0) {
    let s = s0
    const reserve = monthlyCost(s) * 2.5
    const spare = () => s.money - reserve
    if (s.cliche > 35 && !s.helpers.includes('proofreader') && spare() > 1500000) s = buyItem(s, 'proofreader')
    if (s.novel && !s.novel.coverBought && s.novel.episodes < 30 && spare() > item('cover')) s = buyItem(s, 'cover')
    for (const id of ['monitor', 'keyboard', 'chair', 'laptop']) {
      const it = ITEMS.find((x) => x.id === id)!
      if (!s.items.includes(id) && spare() > it.price) s = buyItem(s, id)
    }
    for (let k = 0; k < 6; k++) {
      const order: (keyof Stats)[] = s.stamina < 40 ? ['speed', 'writing', 'structure'] : ['writing', 'structure', 'writing', 'speed']
      const stat = order[k % order.length]
      if (spare() > statPrice(s, stat)) s = buyStat(s, stat)
    }
    return s
  },
}

// ---------------- 보통 봇: 60%는 숙련 선택, 40%는 무작위 ----------------

export const casualBot: Bot = {
  name: 'casual',
  plan: (s, r, f) => (r.chance(0.6) ? skilledBot : randomBot).plan(s, r, f),
  event: (s, r) => (r.chance(0.6) ? skilledBot : randomBot).event(s, r),
  arc: (s, r) => (r.chance(0.6) ? skilledBot : randomBot).arc(s, r),
  shop: (s, r) => (r.chance(0.6) ? skilledBot : randomBot).shop(s, r),
}

function item(id: string) {
  return ITEMS.find((x) => x.id === id)!.price
}

// ---------------- 한 판 돌리기 ----------------

export interface NovelOutcome {
  genre: GenreId
  tropes: string[]
  reached1: boolean
  bestRank: number | null
  completed: boolean
  bankrupt: boolean
  arcs: number
  revenue: number
  peakReaders: number
  peakScore: number
}

export function playNovel(
  s0: GameState, bot: Bot, r: Rng, forced?: Partial<NovelPlan>, maxArcs = 40,
): { state: GameState; outcome: NovelOutcome; results: ArcResult[] } {
  let s = startNovel(s0, bot.plan(s0, r, forced))
  s = bot.shop(s, r)
  const results: ArcResult[] = []
  let arcs = 0
  let peakScore = 0
  while (s.novel && !s.ending && arcs < maxArcs) {
    s = prepareArc(s)
    while (s.pendingEvent) s = resolveEvent(s, bot.event(s, r))
    const { state, result } = playArc(s, bot.arc(s, r))
    s = state
    results.push(result)
    arcs++
    if (s.novel) peakScore = Math.max(peakScore, playerScore(s.novel))
    if (result.completed) break
    s = bot.shop(s, r)
  }
  const n = s.novel!
  const outcome: NovelOutcome = {
    genre: n.plan.genre,
    tropes: n.plan.tropes,
    reached1: n.bestRank === 1,
    bestRank: n.bestRank,
    completed: n.episodes >= BAL.totalEpisodes && !s.ending,
    bankrupt: s.ending === 'bankrupt',
    arcs,
    revenue: n.revenue,
    peakReaders: n.peakReaders,
    peakScore,
  }
  if (outcome.completed) s = completeNovel(s).state
  return { state: s, outcome, results }
}

// 사용하지 않는 import 경고 방지용 (데이터 일관성 체크)
export function sanityCheck(): string[] {
  const errs: string[] = []
  for (const c of CARDS) if (!['intro', 'dev', 'cliff'].includes(c.slot)) errs.push(`card ${c.id} slot`)
  for (const g of GENRES) for (const t of Object.keys(g.tropeFit)) if (!TROPES.find((x) => x.id === t)) errs.push(`genre ${g.id} trope ${t}`)
  for (const o of ['office', 'student', 'webtoon', 'parent', 'loser']) if (!origin(o)) errs.push(`origin ${o}`)
  return errs
}
export { cardEffect }
