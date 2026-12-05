// 게임 규칙. 프레임워크와 무관한 순수 함수들이고, 상태를 복사해 새 상태를 돌려준다.
// UI(React)와 자동 플레이 시뮬레이터(Node)가 같은 코드를 쓴다.
import {
  ARCS, BAL, CARDS, DIRECTIONS, EVENTS, TITLE_WORDS, GENRE_IDS, ORIGINS, TEXT, TROPES, card, cardsBySlot, direction, eventDef, genre, item, material, origin, trope,
} from './data.ts'
import { fill, withJosa } from './josa.ts'
import { Rng, hashSeed } from './rng.ts'
import {
  composeTitle, makeCast, makeComments, nickname, plotLine, randomTitle, titleCtr,
} from './text.ts'
import type {
  ArcFx, ArcPlan, ArcResult, Cause, CardHand, CardSlot, PendingChain, Stage, CompletedNovel, Competitor, DirectionId, EventEffects, GameState, GenreId, Novel, NovelPlan,
  PlotLine, ReaderRequest, Stats,
} from './types.ts'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const clone = <T>(x: T): T => structuredClone(x)

type RngKey = 'rngEvent' | 'rngNoise' | 'rngText'
function useRng<T>(s: GameState, key: RngKey, fn: (r: Rng) => T): T {
  const r = new Rng(s[key])
  const out = fn(r)
  s[key] = r.state
  return out
}

// ---------------- 시작 ----------------

export function rollOrigin(seed: string): string {
  const r = new Rng(hashSeed(seed + ':origin'))
  return r.pick(ORIGINS).id
}

/** 장르별 1위권 점수. 독자 풀이 큰 장르일수록 경쟁작도 크다 */
export function topScore(g: GenreId): number {
  return BAL.competitorTopScore * (BAL.genreScale as Record<string, number>)[g]
}

function makeCompetitor(s: GameState, r: Rng, g: GenreId, score: number): Competitor {
  // 같은 장르 안에서 제목이 겹치지 않게 몇 번 다시 뽑는다
  const taken = new Set((s.competitors[g] ?? []).map((c) => c.title))
  let title = randomTitle(r, g)
  for (let i = 0; i < 12 && taken.has(title); i++) title = randomTitle(r, g)
  return {
    id: ++s.competitorSeq,
    title,
    score,
    age: r.int(0, 20),
    life: r.int(22, 45),
    trend: r.range(-1, 1),
  }
}

export function newGame(seed: string, penName: string, originId = rollOrigin(seed)): GameState {
  const o = origin(originId)
  const s: GameState = {
    version: 1,
    seed,
    penName: penName.trim() || '무명작가',
    originId,
    day: 0,
    money: o.money,
    stamina: o.stamina,
    maxStamina: o.maxStamina,
    fans: o.fans,
    stats: { ...o.stats },
    statLevels: { writing: 0, structure: 0, speed: 0 },
    mastery: Object.fromEntries(GENRE_IDS.map((g) => [g, 0])) as Record<GenreId, number>,
    cliche: 0,
    items: [],
    helpers: [],
    trendTrope: '',
    trendUntilDay: 0,
    novel: null,
    novelCount: 0,
    completed: [],
    competitors: {} as Record<GenreId, Competitor[]>,
    competitorSeq: 0,
    pendingEvent: null,
    arcReady: false,
    pendingBonus: 0,
    keyReason: null,
    rngEvent: hashSeed(seed + ':event'),
    rngNoise: hashSeed(seed + ':noise'),
    rngText: hashSeed(seed + ':text'),
    ending: null,
    arcsPlayed: 0,
    tutorialDone: false,
    lastMonthCharge: 0,
    log: [],
    qualityMulNext: 1,
    retentionAddNext: 0,
    skipNextArc: false,
    eventsSeen: [],
  }
  useRng(s, 'rngEvent', (r) => {
    for (const g of GENRE_IDS) {
      const list: Competitor[] = []
      s.competitors[g] = list
      for (let i = 0; i < BAL.competitorsPerGenre; i++) {
        const score = topScore(g) * Math.pow(i + 1, -BAL.competitorDecay) * Math.exp(r.normal(0, 0.12))
        list.push(makeCompetitor(s, r, g, score))
      }
      s.competitors[g] = list
    }
    s.trendTrope = r.pick(TROPES).id
    s.trendUntilDay = 60
  })
  return s
}

// ---------------- 작품 기획 ----------------

/** 장르 적합도. 정석 트로프 조합이면 +20~30%, 엇갈린 조합이면 화제성 + 적합도 − */
export function novelFit(plan: NovelPlan): { fit: number; buzz: number } {
  const g = genre(plan.genre)
  let fit = 1
  let buzz = 0
  plan.tropes.forEach((t, i) => {
    const v = g.tropeFit[t]
    const w = i === 0 ? 1 : 0.6
    if (v) fit += v * w
    else {
      fit -= 0.08 * w
      buzz += BAL.inflow.buzz * w
    }
  })
  fit += plan.pov === 'first' ? g.firstPersonFit : -g.firstPersonFit
  return { fit, buzz }
}

/** 신작 기획 화면용 예상 독자층 (0~100) */
export function previewAudience(plan: NovelPlan, s: GameState): { reach: number; fit: number; ctr: number; trend: boolean } {
  const { fit, buzz } = novelFit(plan)
  const ctr = titleCtr(plan.titleParts)
  const trend = plan.tropes.includes(s.trendTrope)
  const raw = genre(plan.genre).pool * (1 + buzz) * ctr * (trend ? BAL.inflow.trendMul : 1) * fit
  return { reach: Math.round(clamp(raw * 45, 5, 100)), fit, ctr, trend }
}

export function startNovel(prev: GameState, plan: NovelPlan): GameState {
  const s = clone(prev)
  const cast = useRng(s, 'rngText', (r) => makeCast(r, plan.genre))
  const title = composeTitle(plan.titleParts)
  const premise = fill(trope(plan.tropes[0]).premise, cast)
  const n: Novel = {
    id: s.novelCount + 1,
    plan,
    title,
    startDay: s.day,
    episodes: 0,
    readers: 0,
    peakReaders: 0,
    favorites: 0,
    totalViews: 0,
    revenue: 0,
    rank: null,
    bestRank: null,
    paidStart: BAL.freeEpisodes + 1,
    conversion: null,
    freeQualitySum: 0,
    freeQualityCount: 0,
    ep1Hook: 0,
    recentKeyCards: [],
    lastDirection: null,
    directionStreak: 0,
    inflowMul: 1,
    inflowArcs: 0,
    contest: 'none',
    contestDeadlineEp: null,
    promoUsed: false,
    ipDeal: false,
    ipOffered: false,
    coverBought: false,
    lastQuality: 0,
    plot: [{ ep: 1, text: premise }],
    cast,
    rankHistory: [],
    readerHistory: [],
  }
  s.novel = n
  s.novelCount += 1
  s.cliche = 0
  s.arcReady = false
  s.pendingBonus = 0
  return s
}

// ---------------- 아크 준비 (이벤트·핵심 화) ----------------

export function arcIndex(n: Novel): number {
  return Math.floor(n.episodes / BAL.arcLength)
}

export function nextArcRange(n: Novel): [number, number] {
  return [n.episodes + 1, Math.min(n.episodes + BAL.arcLength, BAL.totalEpisodes)]
}

export function estimateStaminaCost(s: GameState, length: number, dir: DirectionId, eps = BAL.arcLength, materialId?: string): number {
  const st = BAL.stamina
  const t = (length - BAL.length.min) / (BAL.length.max - BAL.length.min)
  let per = st.costMin + (st.costMax - st.costMin) * t
  if (length > BAL.length.long) per *= st.longMul
  let mul = direction(dir).staminaMul * (1 + (materialId ? (material(materialId)?.fx.stamina ?? 0) : 0))
  for (const id of s.items) mul *= 1 + (item(id).effects.staminaCost ?? 0)
  mul *= clamp(1 - s.stats.speed / st.speedDiv, 0.4, 1)
  return eps * per * mul
}

function isTutorial(s: GameState): boolean {
  return s.novelCount === 1 && !!s.novel && s.novel.episodes < 20
}

function makeEventText(s: GameState, id: string, r: Rng): { text: string; data: Record<string, string | number> } {
  const n = s.novel!
  const data: Record<string, string | number> = {
    genre: genre(n.plan.genre).name,
    title: n.title,
    nick: '',
  }
  data.nick = (TEXT.nickPrefix as string[])[r.int(0, TEXT.nickPrefix.length - 1)] + '독자'
  if (id === 'rival_debut' || id === 'collab') data.rivalAuthor = r.pick(TEXT.rivalAuthors)
  if (id === 'trend_shift') {
    const options = TROPES.filter((t) => t.id !== s.trendTrope)
    data.trend = r.pick(options).id
  }
  if (id === 'ip_deal') {
    const drama = (n.rank ?? 99) <= 1
    data.ipKind = drama ? '드라마' : '웹툰'
    data.ipMoney = (drama ? 15000000 : 8000000).toLocaleString('ko-KR')
    data.ipValue = drama ? 15000000 : 8000000
  }
  return { text: fill(eventDef(id).text, data), data }
}

/**
 * 아크를 시작하기 전에 한 번 호출. 이벤트를 굴리고 이번 아크에 핵심 화가 있는지 정한다.
 * 이벤트 스트림은 매 아크 같은 횟수만 소비해서, 같은 시드면 같은 순서가 나온다.
 */
export function prepareArc(prev: GameState): GameState {
  if (prev.arcReady || !prev.novel || prev.ending) return prev
  const s = clone(prev)
  const n = s.novel!
  const [from, to] = nextArcRange(n)
  const arc = arcIndex(n)
  const ev = BAL.events

  const rolls = useRng(s, 'rngEvent', (r) => [r.next(), r.next(), r.next(), r.next(), r.next(), r.state] as const)
  const r = new Rng(rolls[5] ^ 0x9e3779b9)

  let eventId: string | null = null
  const minCost = estimateStaminaCost(s, BAL.length.min, 'daily')
  if (s.stamina < minCost) eventId = 'slump'
  else if (s.cliche >= BAL.cliche.badThreshold && arc - (n.badCommentArc ?? -99) >= 3) eventId = 'bad_comments'
  else if (!n.ipOffered && n.episodes >= ev.ipMinEp && (n.rank ?? 99) <= ev.ipMaxRank) eventId = 'ip_deal'
  else if (n.contest === 'none' && arc >= ev.contestWindow[0] && arc <= ev.contestWindow[1] && rolls[0] < ev.contestChance)
    eventId = 'contest_open'
  else if (!n.promoUsed && arc === ev.promoArc && n.episodes < n.paidStart && rolls[1] < ev.promoChance) eventId = 'free_promo'
  else if (!isTutorial(s) && rolls[2] < ev.chance) {
    const o = origin(s.originId)
    const useOrigin = rolls[3] < 0.35
    const seen = new Set(n.seenEvents ?? [])
    const fresh = (ids: string[]) => (ids.some((x) => !seen.has(x)) ? ids.filter((x) => !seen.has(x)) : ids)
    const generic = EVENTS.filter((e) => e.pool === 'generic').map((e) => e.id)
    eventId = useOrigin ? r.pick(fresh(o.events)) : r.pick(fresh(generic))
    n.seenEvents = [...(n.seenEvents ?? []), eventId]
    if (eventId === 'trend_shift' && n.plan.tropes.includes(s.trendTrope) && rolls[3] < 0.5) eventId = 'donation'
  }

  // 핵심 화 판정
  let keyReason: string | null = null
  if (from === 1) keyReason = '1화 (첫인상)'
  else if (n.paidStart >= from && n.paidStart <= to) keyReason = `${n.paidStart}화 (유료 전환)`
  else if (n.contestDeadlineEp && n.contestDeadlineEp >= from && n.contestDeadlineEp <= to) keyReason = '공모전 마감 화'
  else {
    const m = milestoneIn(from, to)
    if (m) keyReason = `${m}화 (기념화)`
  }

  // 이번 아크의 손패: 아크 소재 몇 장, 핵심 화면 카드 몇 장
  s.arcOffers = dealArcOffers(s, r)
  s.cardHand = keyReason ? dealCardHand(r, from === 1 && s.novelCount === 1) : null

  // 독자 요청: 손에 든 소재 중 하나의 방향을 원한다
  s.readerRequest = null
  if (from > 1 && rolls[4] < BAL.request.chance) s.readerRequest = makeRequest(s, r)

  if (eventId) {
    if (eventId === 'ip_deal') n.ipOffered = true
    if (eventId === 'free_promo') n.promoUsed = true
    if (eventId === 'bad_comments') n.badCommentArc = arc
    const { text, data } = makeEventText(s, eventId, r)
    s.pendingEvent = { id: eventId, text, data }
    if (!keyReason && eventDef(eventId).keyEpisode) {
      keyReason = `${from}화 (${eventDef(eventId).title})`
      s.cardHand = dealCardHand(r, false)
    }
  }
  s.keyReason = keyReason
  s.arcReady = true
  return s
}

/** 연재 단계: 초반(~100화) · 중반(~200화) · 후반 */
export function stageOf(ep: number): Stage {
  return ep <= BAL.stages.early ? 'early' : ep <= BAL.stages.mid ? 'mid' : 'late'
}

export const STAGE_NAME: Record<Stage, string> = { early: '초반부', mid: '중반부', late: '후반부' }

/** 지금 이어질 수 있는 후속 소재 */
export function readyChain(n: Novel): PendingChain | null {
  const arc = arcIndex(n)
  return (n.chains ?? []).find((c) => c.ready <= arc && arc <= c.expire) ?? null
}

/**
 * 이번 아크에 고를 수 있는 소재: 방향이 서로 다른 것으로 BAL.hand.arcs장.
 * 연재 단계에 맞는 소재만 나오고, 최근 아크에 나왔던 소재는 되도록 빼고, 이어질 후속 소재가 있으면 먼저 넣는다.
 */
function dealArcOffers(s: GameState, r: Rng): string[] {
  const n = s.novel!
  const g = n.plan.genre
  const [from] = nextArcRange(n)
  const stage = stageOf(from)
  const recent = new Set((n.recentOffers ?? []).flat())
  const seen = n.offerCounts ?? {}
  const all = r.shuffle(ARCS.filter((a) => !a.chainOnly && (!a.genres || a.genres.includes(g)) && (!a.stages || a.stages.includes(stage))))
  // 덱처럼: 이번 작품에서 덜 나온 소재부터, 같으면 최근에 안 나온 것부터
  const rank = (id: string) => (seen[id] ?? 0) * 2 + (recent.has(id) ? 1 : 0)
  const pool = all.map((a, i) => ({ a, k: rank(a.id) * 1000 + i })).sort((x, y) => x.k - y.k).map((x) => x.a)
  const out: string[] = []
  const dirs = new Set<DirectionId>()
  const chain = readyChain(n)
  if (chain) {
    out.push(chain.id)
    dirs.add(material(chain.id).dir)
  }
  // 숙성된 떡밥이 있으면 반전 소재가 나올 확률을 높인다
  if (!dirs.has('twist') && n.foreshadow && foreshadowRipeness(n) >= 1 && r.chance(0.6)) {
    const t = pool.find((a) => a.dir === 'twist')
    if (t) { out.push(t.id); dirs.add('twist') }
  }
  for (const a of pool) {
    if (out.length >= BAL.hand.arcs) break
    if (dirs.has(a.dir)) continue
    out.push(a.id)
    dirs.add(a.dir)
  }
  n.recentOffers = [...(n.recentOffers ?? []), out].slice(-BAL.hand.cooldown)
  n.offerCounts = { ...seen }
  for (const id of out) n.offerCounts[id] = (n.offerCounts[id] ?? 0) + 1
  return out
}

/** 이 소재를 이번 작품에서 이미 몇 번 썼는지 */
export function materialUses(n: Novel, id: string): number {
  return n.usedMaterials?.[id] ?? 0
}

/** 같은 소재를 또 쓰면 깎이는 품질 비율 */
export function reusePenalty(n: Novel, id: string): number {
  return Math.min(BAL.reuse.max, BAL.reuse.perUse * materialUses(n, id))
}

/** 핵심 화 카드 손패: 슬롯마다 BAL.hand.cards장. 튜토리얼 1화는 기본 카드가 꼭 들어간다 */
function dealCardHand(r: Rng, tutorial: boolean): CardHand {
  const must: Record<CardSlot, string | null> = { intro: tutorial ? 'dialogue' : null, dev: null, cliff: tutorial ? 'twist' : null }
  const deal = (slot: CardSlot) => {
    const ids = r.shuffle(CARDS.filter((c) => c.slot === slot).map((c) => c.id))
    const m = must[slot]
    const hand = m ? [m, ...ids.filter((x) => x !== m)] : ids
    return hand.slice(0, BAL.hand.cards)
  }
  return { intro: deal('intro'), dev: deal('dev'), cliff: deal('cliff') }
}

/** 신작 기획에서 고를 수 있는 제목 단어 카드. 작품마다 다르게 일부만 나온다 */
export function titleOffer(s: GameState, g: GenreId): { mod: string[]; ident: string[]; end: string[] } {
  const r = new Rng(hashSeed(`${s.seed}:title:${s.novelCount}:${g}`))
  const fits = (w: { genres?: string[] }) => !w.genres || w.genres.includes(g)
  const take = (list: { text: string }[], k: number) => r.shuffle(list.map((w) => w.text)).slice(0, k)
  return {
    mod: take(TITLE_WORDS.mod.filter(fits), BAL.hand.titleWords),
    ident: take(TITLE_WORDS.ident.filter(fits), BAL.hand.titleWords),
    end: take(TITLE_WORDS.end.filter((w) => w.text), BAL.hand.titleWords),
  }
}

/** 떡밥 숙성도 0~1: 깐 뒤 지난 아크 수 / 숙성 기간 */
export function foreshadowRipeness(n: Novel): number {
  if (!n.foreshadow || n.foreshadowArc === undefined) return 0
  return clamp((arcIndex(n) - n.foreshadowArc) / BAL.foreshadow.ripenArcs, 0, 1)
}

/** 100화·200화 같은 기념 회차 */
export function milestoneIn(from: number, to: number): number | null {
  for (const m of BAL.milestones) if (m >= from && m <= to) return m
  return null
}

function makeRequest(s: GameState, r: Rng): ReaderRequest {
  const n = s.novel!
  const offered = (s.arcOffers ?? []).map((id) => material(id).dir)
  let options = offered.filter((d) => d !== n.lastDirection)
  if (!options.length) options = DIRECTIONS.map((d) => d.id).filter((d) => d !== n.lastDirection)
  const dir = r.pick(options)
  const pool = (TEXT.requests as Record<string, string[]>)[dir]
  return { direction: dir, nick: nickname(r), text: fill(r.pick(pool), { ...n.cast, genre: genre(n.plan.genre).name }) }
}

/** 장르 랭킹에서 내 바로 위(라이벌)와 바로 아래(추격자) */
export function rivalInfo(s: GameState): { above: { title: string; gap: number } | null; below: { title: string; gap: number } | null } {
  const n = s.novel
  if (!n || n.episodes === 0) return { above: null, below: null }
  const me = playerScore(n)
  const mul = leagueMul(s)
  const list = s.competitors[n.plan.genre].map((c) => ({ title: c.title, score: c.score * mul })).sort((a, b) => a.score - b.score)
  const above = list.find((c) => c.score > me) ?? null
  const below = [...list].reverse().find((c) => c.score <= me) ?? null
  const toReaders = (x: number) => Math.ceil(x / (n.episodes >= n.paidStart ? BAL.paid.scoreMul : 1))
  return {
    above: above ? { title: above.title, gap: toReaders(above.score - me) } : null,
    below: below ? { title: below.title, gap: toReaders(me - below.score) } : null,
  }
}

function applyEffects(s: GameState, e: EventEffects, data?: Record<string, string | number>) {
  const n = s.novel
  if (e.money) s.money += e.money
  if (e.stamina) s.stamina = clamp(s.stamina + e.stamina, 0, s.maxStamina)
  if (e.fans) s.fans += e.fans
  if (e.cliche) s.cliche = clamp(s.cliche + e.cliche, 0, 100)
  if (e.writing) s.stats.writing += e.writing
  if (e.structure) s.stats.structure += e.structure
  if (e.qualityMul) s.qualityMulNext *= e.qualityMul
  if (e.retentionAdd) s.retentionAddNext += e.retentionAdd
  if (e.skipArc) s.skipNextArc = true
  if (n) {
    if (e.readersPct) n.readers = Math.round(n.readers * (1 + e.readersPct))
    if (e.inflowMul) {
      n.inflowMul = Math.max(n.inflowMul, e.inflowMul)
      n.inflowArcs = Math.max(n.inflowArcs, e.inflowArcs ?? 1)
    }
    if (e.extendFree) n.paidStart += e.extendFree
    if (e.enterContest) {
      n.contest = 'entered'
      n.contestDeadlineEp = n.episodes + BAL.arcLength + 1
    }
    if (e.ipDeal) {
      const value = Number(data?.ipValue ?? 8000000)
      s.money += value
      s.fans += value >= 15000000 ? 4000 : 2000
      n.ipDeal = true
      n.inflowMul = Math.max(n.inflowMul, 1.3)
      n.inflowArcs = 999
    }
  }
  if (e.trendChange && data?.trend) {
    s.trendTrope = String(data.trend)
    s.trendUntilDay = s.day + 60
  }
}

export function resolveEvent(prev: GameState, choice: number): GameState {
  if (!prev.pendingEvent) return prev
  const s = clone(prev)
  const pe = s.pendingEvent!
  const def = eventDef(pe.id)
  const c = def.choices[clamp(choice, 0, def.choices.length - 1)]
  applyEffects(s, c.effects, pe.data)
  s.eventsSeen.push(pe.id)
  s.log.unshift(`${def.title}: ${c.label}`)
  s.log = s.log.slice(0, 30)
  s.pendingEvent = null
  // 휴재를 고르면 이번 아크는 핵심 화가 없다
  if (c.effects.skipArc) s.keyReason = null
  return s
}

// ---------------- 품질·유지율 계산 ----------------

export function baseQuality(s: GameState, length: number, dir: DirectionId): number {
  const q = BAL.quality
  const n = s.novel!
  const g = genre(n.plan.genre)
  // 필력은 포화 곡선: 초반엔 크게, 후반엔 조금씩 오른다
  let v = q.base + q.writingMax * (1 - Math.exp(-s.stats.writing / q.writingDiv))
  v *= 1 + Math.min(100, s.mastery[n.plan.genre]) / q.masteryDiv
  const L = BAL.length
  if (length < L.short) v *= q.shortMul
  else if (length < L.sweetMin) v *= 0.96
  else if (length <= L.sweetMax) v *= 1.0
  else if (length <= L.long) v *= 1.03
  else v *= 1.06
  v *= direction(dir).quality * (g.directionFit[dir] ?? 1)
  for (const id of s.items) v *= 1 + (item(id).effects.quality ?? 0)
  if (s.stamina < q.lowStamina) v *= q.lowStaminaMul
  if (s.cliche >= BAL.cliche.badThreshold) v *= q.clicheHighMul
  if (n.lastDirection === dir) v *= Math.pow(q.repeatMul, Math.min(3, n.directionStreak + 1))
  // 반전은 연달아 쓰면 더 크게 깎인다
  if (dir === 'twist' && n.lastDirection === 'twist') v *= 0.9
  return v * s.qualityMulNext
}

/** 자동 연재 화의 절단 배율 (구성 스탯) */
export function autoCliff(s: GameState): number {
  return 1 + 0.02 + Math.min(100, s.stats.structure) / 700
}

export function cardEffect(s: GameState, cards: [string, string, string]) {
  const g = genre(s.novel!.plan.genre)
  const [i, d, c] = cards.map(card)
  const hook = i.value + (g.cardBonus[i.id] ?? 0)
  const devQ = 1 + d.value + (g.cardBonus[d.id] ?? 0)
  const cliff = c.value
  return { hook, devQ, cliff }
}

/** 핵심 화가 아닌 아크(시뮬레이터 포함)에서 쓰는 기본 카드 */
export function defaultCards(s: GameState): [string, string, string] {
  const g = genre(s.novel!.plan.genre)
  const intro = cardsBySlot('intro').sort((a, b) => b.value + (g.cardBonus[b.id] ?? 0) - (a.value + (g.cardBonus[a.id] ?? 0)))[0]
  const dev = cardsBySlot('dev').sort((a, b) => b.value + (g.cardBonus[b.id] ?? 0) - (a.value + (g.cardBonus[a.id] ?? 0)))[0]
  return [intro.id, dev.id, 'twist']
}

/** 연재관 등급: 10위 안에 완결할 때마다 한 단계 올라간다 (최대 2) */
export function leagueTier(s: GameState): number {
  return Math.min(BAL.league.maxTier, s.completed.filter((c) => !c.early && (c.bestRank ?? 99) <= BAL.league.promoteRank).length)
}
export function leagueName(s: GameState): string {
  return BAL.league.names[leagueTier(s)]
}
export function leagueMul(s: GameState): number {
  return 1 + BAL.league.competitorStep * leagueTier(s)
}
export function pricePerEpisode(s: GameState): number {
  return Math.round(BAL.pricePerEpisode * (1 + BAL.league.priceStep * leagueTier(s)))
}

function rankOf(s: GameState, g: GenreId, score: number): number {
  const mul = leagueMul(s)
  return s.competitors[g].filter((c) => c.score * mul > score).length + 1
}

export function playerScore(n: Novel): number {
  const paid = n.episodes >= n.paidStart
  return n.readers * (paid ? BAL.paid.scoreMul : 1)
}

function updateCompetitors(s: GameState, r: Rng, focus?: GenreId): string[] {
  const news: string[] = []
  for (const g of GENRE_IDS) {
    const list = s.competitors[g]
    for (let i = 0; i < list.length; i++) {
      const c = list[i]
      c.age += 1
      c.trend = clamp(c.trend + r.normal(0, 0.25), -1.5, 1.5)
      c.score *= Math.exp(r.normal(c.trend * 0.03 - 0.005, BAL.competitorVolatility))
      // 연재가 끝난 작품은 신작으로 교체
      if (c.age >= c.life) {
        const score = topScore(g) * Math.exp(r.range(Math.log(0.02), Math.log(0.45)))
        list[i] = makeCompetitor(s, r, g, score)
        list[i].age = 0
      }
    }
    // 랭킹 상단이 너무 비거나 뭉치지 않도록 1위권 상한·하한 유지
    list.sort((a, b) => b.score - a.score)
    // 랭킹 이변: 내 장르의 상위권 작품 하나가 급상승하거나 급락한다
    if (g === focus && r.next() < BAL.shock.chance) {
      const idx = r.int(0, Math.min(list.length, BAL.shock.topN) - 1)
      const c = list[idx]
      if (r.chance(0.5)) {
        c.score *= BAL.shock.surge
        c.trend = 1
        news.push(`📈 ${withJosa(`'${c.title}'`, '이/가')} ${r.pick(TEXT.shockUp)} 급상승`)
      } else {
        c.score *= BAL.shock.crash
        c.trend = -1
        news.push(`📉 ${withJosa(`'${c.title}'`, '이/가')} ${r.pick(TEXT.shockDown)} 급락`)
      }
      list.sort((a, b) => b.score - a.score)
    }
    const top = topScore(g)
    if (list[0].score < top * 0.75) list[0].score = top * r.range(0.8, 0.95)
    if (list[0].score > top * 1.35) list[0].score = top * 1.3
  }
  return news
}

function competitorsAbove(s: GameState, g: GenreId, score: number): Map<number, string> {
  const mul = leagueMul(s)
  return new Map(s.competitors[g].filter((c) => c.score * mul > score).map((c) => [c.id, c.title]))
}

function chargeLiving(s: GameState, notes: string[]): number {
  let charged = 0
  const o = origin(s.originId)
  while (s.day - s.lastMonthCharge >= BAL.daysPerMonth) {
    s.lastMonthCharge += BAL.daysPerMonth
    let cost = o.livingCost
    for (const id of s.items) cost += item(id).monthly
    for (const id of s.helpers) cost += item(id).monthly
    s.money -= cost
    charged += cost
  }
  if (charged > 0) notes.push(`월세·생활비 ${charged.toLocaleString('ko-KR')}원 지출`)
  if (s.money < 0) {
    if (BAL.firstNovelSafety && s.novelCount <= 1) {
      notes.push('통장이 바닥났지만 가족이 생활비를 보태 줬다 (첫 작품 보호)')
      s.money = 0
    } else {
      s.ending = 'bankrupt'
    }
  }
  return charged
}

// ---------------- 아크 연재 ----------------

export function playArc(prev: GameState, plan: ArcPlan): { state: GameState; result: ArcResult } {
  let s = prev.arcReady ? clone(prev) : prepareArc(prev)
  if (s === prev) s = clone(prev)
  if (s.pendingEvent) throw new Error('이벤트를 먼저 처리해야 합니다')
  const n = s.novel!
  if (!n) throw new Error('연재 중인 작품이 없습니다')
  const g = genre(n.plan.genre)
  const notes: string[] = []
  const [from, to] = nextArcRange(n)
  const rankBefore = n.rank
  const readersBefore = Math.round(n.readers)

  const base: ArcResult = {
    fromEp: from, toEp: to, skipped: false, quality: 0, retention: 0, readersBefore, readersAfter: readersBefore,
    views: 0, newFavorites: 0, revenue: 0, rankBefore, rankAfter: rankBefore, comments: [], plot: [], notes,
    staminaUsed: 0, livingCost: 0, keyEpisode: null, paidSwitched: false, completed: false, bankrupt: false,
    causes: [], overtook: [], overtakenBy: [], news: [], requestMet: null, payoff: false,
  }
  const scoreBefore = playerScore(n)
  const aboveBefore = competitorsAbove(s, n.plan.genre, scoreBefore)

  // 휴재
  if (s.skipNextArc) {
    s.skipNextArc = false
    s.day += BAL.daysPerArc
    base.skipped = true
    base.toEp = n.episodes
    notes.push('휴재 공지를 올리고 한 아크를 쉬었다')
    base.news = useRng(s, 'rngNoise', (r) => updateCompetitors(s, r, n.plan.genre))
    n.rank = rankOf(s, n.plan.genre, playerScore(n))
    base.rankAfter = n.rank
    base.causes = [{ text: '휴재 · 독자 일부가 떠남', good: false, weight: 12 }]
    n.rankHistory.push(n.rank)
    n.readerHistory.push(Math.round(n.readers))
    base.livingCost = chargeLiving(s, notes)
    base.bankrupt = s.ending === 'bankrupt'
    finishArc(s)
    return { state: s, result: base }
  }

  const count = to - from + 1
  const isKey = !!s.keyReason
  let keyEp: number | null = null
  if (isKey) {
    if (from === 1) keyEp = 1
    else if (n.paidStart >= from && n.paidStart <= to) keyEp = n.paidStart
    else if (n.contestDeadlineEp && n.contestDeadlineEp >= from && n.contestDeadlineEp <= to) keyEp = n.contestDeadlineEp
    else keyEp = milestoneIn(from, to) ?? from
  }
  const milestone = keyEp !== null && BAL.milestones.includes(keyEp) ? keyEp : null
  base.keyEpisode = keyEp
  const cards = isKey ? (plan.cards ?? defaultCards(s)) : null
  const fx = cards ? cardEffect(s, cards) : null

  const length = clamp(Math.round(plan.length), BAL.length.min, BAL.length.max)
  // 아크 소재: 방향은 소재를 따르고, 소재마다 작은 효과가 붙는다
  const mat = plan.material ? material(plan.material) : null
  if (mat) plan = { ...plan, direction: mat.dir }
  const mfx: ArcFx = mat?.fx ?? {}
  const reuse = mat ? reusePenalty(n, mat.id) : 0
  const reuseCount = mat ? materialUses(n, mat.id) : 0
  const chainHit = mat?.chainOnly ? (n.chains ?? []).find((c) => c.id === mat.id) ?? null : null
  const noise = useRng(s, 'rngNoise', (r) => r.normal(1, BAL.quality.noise))
  // 떡밥: 깔면 이번 품질 조금 −, 반전 아크에서 회수하면 크게 +
  const F = BAL.foreshadow
  const payoff = plan.direction === 'twist' && !!n.foreshadow
  const planting = !!plan.foreshadow && plan.direction !== 'twist' && !n.foreshadow
  const ripeness = payoff ? foreshadowRipeness(n) : 0
  const payoffMul = 1 + (F.payoffQuality - 1) * ripeness
  const q = baseQuality(s, length, plan.direction) * noise * payoffMul * (planting ? F.plantCost : 1) * (1 + (mfx.q ?? 0)) * (1 - reuse)
  const req = s.readerRequest ?? null
  const requestMet = req ? req.direction === plan.direction : null
  base.requestMet = requestMet
  base.payoff = payoff
  const causes: Cause[] = qualityCauses(s, length, plan.direction, { payoff, planting, payoffMul })
  const keyQ = fx ? q * fx.devQ : q
  const { fit, buzz } = novelFit(n.plan)
  const aCliff = autoCliff(s) + F.payoffCliff * ripeness + (mfx.cliff ?? 0)
  const R = BAL.retention
  const reqRetention = (requestMet ? BAL.request.retention : 0) + (mfx.retention ?? 0) + (chainHit ? BAL.chain.retention : 0)

  // 장기 연재 피로: 회차가 쌓일수록 하차가 조금씩 늘어난다
  const seriesFatigue = R.fatiguePerEp * n.episodes
  const retentionFor = (quality: number, cliff: number) => {
    let r = R.base + R.quality * Math.tanh((quality - 1) * 1.5) + R.cliff * (cliff - 1) + R.fit * (fit - 1)
    r += s.retentionAddNext - seriesFatigue + reqRetention
    if (s.cliche >= BAL.cliche.badThreshold) r += R.clicheHigh
    return clamp(r, R.min, R.max)
  }
  const rAuto = retentionFor(q, aCliff)
  const rKey = fx ? retentionFor(keyQ, fx.cliff) : rAuto

  // 유입
  const I = BAL.inflow
  let ctr = titleCtr(n.plan.titleParts)
  if (n.coverBought) ctr += item('cover').effects.ctr ?? 0
  const trendOn = n.plan.tropes.includes(s.trendTrope)
  const arc = arcIndex(n)
  let exposure = I.base + s.fans * I.fanRate + (arc < I.newBuffArcs ? I.newBuff : 0)
  if (n.rank && n.rank <= I.rankCut) exposure += I.rankK / (n.rank + I.rankOffset)
  let inflow = exposure * g.pool * ctr * (1 + buzz) * (trendOn ? I.trendMul : 1)
  if (n.inflowArcs > 0) inflow *= n.inflowMul
  // 품질 좋은 작품은 입소문으로 조금 더 들어온다
  inflow *= 0.85 + 0.15 * clamp(q, 0.5, 1.6)
  if (requestMet) inflow *= BAL.request.inflow
  if (milestone) inflow *= BAL.milestoneInflow
  if (mfx.inflow) inflow *= 1 + mfx.inflow
  if (mat) {
    const parts: string[] = []
    const p = (v: number) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`
    if (mfx.q) parts.push(`품질 ${p(mfx.q)}`)
    if (mfx.inflow) parts.push(`유입 ${p(mfx.inflow)}`)
    if (mfx.retention) parts.push(mfx.retention > 0 ? '하차 감소' : '하차 증가')
    if (mfx.cliff) parts.push('절단 강화')
    const good = (mfx.q ?? 0) + (mfx.inflow ?? 0) + (mfx.retention ?? 0) * 20 + (mfx.cliff ?? 0) >= 0
    if (chainHit) causes.push({ text: `'${material(chainHit.from).name}'에서 이어진 이야기 · 독자 기대감, 하차 감소`, good: true, weight: 22 })
    if (reuse > 0) causes.push({ text: `'${mat.name}' 재탕 (${reuseCount + 1}번째) · 품질 −${Math.round(reuse * 100)}%`, good: false, weight: Math.round(reuse * 100) + 4 })
    if (parts.length) causes.push({ text: `소재 '${mat.name}' · ${parts.join(', ')}`, good, weight: 8 + Math.round(Math.abs((mfx.q ?? 0) + (mfx.inflow ?? 0)) * 100) })
  }

  // 결과의 이유: 유지율·유입 쪽
  {
    const hz = (d: number) => Math.round((Math.abs(d) / (1 - R.base)) * 100)
    const c = fx?.cliff ?? aCliff
    const cliffName = fx ? `'${card(cards![2]).name}'` : '구성 솜씨'
    if (c >= 1.08) causes.push({ text: `${cliffName} 절단 · 다음 화 하차 −${hz(R.cliff * (c - 1))}%`, good: true, weight: hz(R.cliff * (c - 1)) })
    else if (c < 1) causes.push({ text: `절단 없이 끝냄 · 다음 화 하차 +${hz(R.cliff * (1 - c))}%`, good: false, weight: hz(R.cliff * (1 - c)) })
    if (fit >= 1.2) causes.push({ text: `장르 정석 조합 · 하차 −${hz(R.fit * (fit - 1))}%`, good: true, weight: hz(R.fit * (fit - 1)) })
    else if (fit < 1) causes.push({ text: `장르와 엇갈린 조합 · 하차 +${hz(R.fit * (1 - fit))}%`, good: false, weight: hz(R.fit * (1 - fit)) })
    if (seriesFatigue >= 0.002) causes.push({ text: `장기 연재 피로 · 하차 +${hz(seriesFatigue)}%`, good: false, weight: hz(seriesFatigue) })
    if (trendOn) causes.push({ text: `유행 트로프 #${s.trendTrope} · 유입 +${Math.round((I.trendMul - 1) * 100)}%`, good: true, weight: 25 })
    if (n.rank && n.rank <= I.rankCut) {
      const share = Math.round(((I.rankK / (n.rank + I.rankOffset)) / exposure) * 100)
      causes.push({ text: `랭킹 ${n.rank}위 메인 노출 · 유입의 ${share}%`, good: true, weight: share })
    }
    if (n.inflowArcs > 0 && n.inflowMul > 1) causes.push({ text: `프로모션 효과 · 유입 +${Math.round((n.inflowMul - 1) * 100)}%`, good: true, weight: Math.round((n.inflowMul - 1) * 100) })
    if (arc < I.newBuffArcs) causes.push({ text: '신작 버프 · 신작 코너 노출', good: true, weight: 20 })
    if (requestMet) causes.push({ text: `독자 요청 반영 · 유입 +${Math.round((BAL.request.inflow - 1) * 100)}%, 하차 감소`, good: true, weight: 16 })
    if (requestMet === false) causes.push({ text: '독자 요청을 넘김', good: false, weight: 1 })
    if (milestone) causes.push({ text: `${milestone}화 기념 이벤트 · 유입 +${Math.round((BAL.milestoneInflow - 1) * 100)}%`, good: true, weight: 30 })
  }

  const price = pricePerEpisode(s)
  let readers = n.readers
  let views = 0
  let revenue = 0
  let newcomers = 0
  for (let ep = from; ep <= to; ep++) {
    const paid = ep >= n.paidStart
    if (ep === n.paidStart && n.conversion === null) {
      const P = BAL.paid
      const freeAvg = n.freeQualityCount ? n.freeQualitySum / n.freeQualityCount : q
      const keyCliff = fx && keyEp === ep ? fx.cliff : aCliff
      const conv = clamp(
        P.base + P.quality * (freeAvg - 0.9) + P.ep1 * (n.ep1Hook / 0.2) + P.cliff * (keyCliff - 1),
        P.min, P.max,
      )
      n.conversion = conv
      readers *= conv
      base.paidSwitched = true
      notes.push(`${ep}화부터 유료 전환. 독자의 ${Math.round(conv * 100)}%가 결제를 이어 갔다`)
      causes.push({ text: `유료 전환 · 무료 독자 ${Math.round((1 - conv) * 100)}% 하차`, good: false, weight: 90 })
    }
    let inEp = inflow * (paid ? (n.conversion ?? 0.2) * I.paidNewcomer : 1)
    if (ep === 1) {
      // 신작 첫 화: 출시 노출 + 작가 팬이 한꺼번에 들어온다
      inEp = inEp * 2.2 + s.fans * I.fanLaunch
      readers = 0
    }
    const r = keyEp === ep ? rKey : rAuto
    if (ep === 2) {
      // 1화 이탈: 기본 40%, 도입 카드로 보정
      const hook = n.ep1Hook
      readers *= clamp(1 - 0.4 * (1 - hook), 0.4, 0.8)
    } else if (ep > 1) {
      readers *= r
    }
    readers += inEp
    newcomers += inEp
    views += readers
    if (paid) revenue += readers * price
    if (ep === 1 && fx) n.ep1Hook = fx.hook
  }
  // 무료 구간 품질 기록 (유료 전환율에 쓰임)
  const freeEps = Math.max(0, Math.min(to, n.paidStart - 1) - from + 1)
  if (freeEps > 0) {
    n.freeQualitySum += q * freeEps
    n.freeQualityCount += freeEps
  }

  n.readers = readers
  n.peakReaders = Math.max(n.peakReaders, readers)
  n.totalViews += views
  n.revenue += revenue
  n.episodes = to
  const favRate = 0.22 * clamp(q, 0.4, 1.6) * fit
  const newFav = newcomers * favRate
  n.favorites += newFav
  s.money += revenue

  // 공모전 심사
  if (n.contest === 'entered' && n.contestDeadlineEp && n.contestDeadlineEp <= to) {
    const ok = n.contestDeadlineEp >= 7 && length >= 5000
    if (!ok) {
      n.contest = 'lost'
      notes.push('공모전 응모 조건(5,000자 이상)을 못 채워 탈락')
    } else {
      const score = keyQ * fit * (fx?.cliff ?? aCliff)
      const p = clamp((score - 0.95) * 1.4 + origin(s.originId).contestBonus + 0.1, 0.04, 0.8)
      const win = useRng(s, 'rngNoise', (r) => r.chance(p))
      if (win) {
        n.contest = 'won'
        s.money += BAL.events.contestPrize
        s.fans += BAL.events.contestFans
        n.inflowMul = Math.max(n.inflowMul, 1.5)
        n.inflowArcs = Math.max(n.inflowArcs, 3)
        notes.push(`공모전 수상! 상금 ${BAL.events.contestPrize.toLocaleString('ko-KR')}원, 메인 노출`)
      } else {
        n.contest = 'lost'
        notes.push(`공모전 낙선 (수상 확률 약 ${Math.round(p * 100)}%였다)`)
      }
    }
  }

  // 상투 표현
  const dirDef = direction(plan.direction)
  if (n.lastDirection === plan.direction) n.directionStreak += 1
  else n.directionStreak = 0
  let gain = dirDef.clicheGain * (1 + n.directionStreak * 0.6) + (mfx.cliche ?? 0)
  if (cards) {
    n.recentKeyCards.push(cards.join(','))
    n.recentKeyCards = n.recentKeyCards.slice(-BAL.cliche.repeatCount)
    if (n.recentKeyCards.length === BAL.cliche.repeatCount) {
      const sets = n.recentKeyCards.map((x) => x.split(','))
      for (let i = 0; i < 3; i++) {
        if (sets.every((set) => set[i] === sets[0][i])) gain += BAL.cliche.repeatGain
      }
    }
  }
  let gainMul = 1
  let decay = BAL.cliche.decay
  for (const id of s.helpers) {
    gainMul *= 1 + (item(id).effects.clicheGain ?? 0)
    decay += item(id).effects.clicheDecay ?? 0
  }
  s.cliche = clamp(s.cliche + gain * gainMul - decay, 0, 100)
  n.lastDirection = plan.direction
  // 소재 기록과 이어지는 이야기
  if (mat) {
    n.usedMaterials = { ...(n.usedMaterials ?? {}), [mat.id]: reuseCount + 1 }
    let chains = (n.chains ?? []).filter((c) => c.id !== mat.id && c.expire > arc)
    if (mat.next && !chains.some((c) => c.id === mat.next!.id) && materialUses(n, mat.next.id) === 0) {
      const ready = arc + mat.next.after
      chains = [...chains, { id: mat.next.id, from: mat.id, ready, expire: ready + BAL.chain.window } satisfies PendingChain]
    }
    n.chains = chains
    if (chainHit) notes.push(`'${material(chainHit.from).name}'에서 깔아 둔 이야기가 ${withJosa(`'${mat.name}'`, '으로/로')} 이어졌다`)
  } else {
    n.chains = (n.chains ?? []).filter((c) => c.expire > arc)
  }
  if (payoff) {
    n.foreshadow = false
    notes.push('깔아 둔 떡밥을 반전으로 회수했다!')
  } else if (planting) {
    n.foreshadow = true
    n.foreshadowArc = arc
  }

  // 체력
  const cost = estimateStaminaCost(s, length, plan.direction, count, plan.material)
  s.stamina -= cost
  if (s.stamina < 0) {
    notes.push('체력이 바닥난 채로 버텼다')
    s.stamina = 0
  }
  let regen = BAL.stamina.regen
  for (const id of s.items) regen += item(id).effects.staminaRegen ?? 0
  s.stamina = clamp(s.stamina + regen, 0, s.maxStamina)

  // 성장
  const G = BAL.growth
  s.stats.writing += G.writingPerArc
  s.mastery[n.plan.genre] = Math.min(100, s.mastery[n.plan.genre] + G.masteryPerArc)
  if (cards) s.stats.structure += G.structurePerKey
  if (mfx.writing) s.stats.writing += mfx.writing
  if (mfx.structure) s.stats.structure += mfx.structure
  if (mfx.fans) s.fans += mfx.fans
  if (mfx.money) s.money += mfx.money

  // 경쟁작·랭킹
  base.news = useRng(s, 'rngNoise', (r) => updateCompetitors(s, r, n.plan.genre))
  n.rank = rankOf(s, n.plan.genre, playerScore(n))
  {
    const aboveAfter = competitorsAbove(s, n.plan.genre, playerScore(n))
    const alive = new Set(s.competitors[n.plan.genre].map((c) => c.id))
    for (const [id, title] of aboveBefore) if (!aboveAfter.has(id) && alive.has(id)) base.overtook.push(title)
    for (const [id, title] of aboveAfter) if (!aboveBefore.has(id) && from > 1) base.overtakenBy.push(title)
    if (from === 1) base.overtook = []
  }
  n.bestRank = n.bestRank === null ? n.rank : Math.min(n.bestRank, n.rank)
  n.rankHistory.push(n.rank)
  n.readerHistory.push(Math.round(readers))
  if (n.inflowArcs > 0) n.inflowArcs -= 1
  if (n.inflowArcs === 0) n.inflowMul = 1
  n.lastQuality = q

  // 텍스트
  useRng(s, 'rngText', (r) => {
    const lines: PlotLine[] = []
    if (cards && keyEp) {
      const cliffCard = card(cards[2])
      lines.push({ ep: keyEp, text: plotLine(r, r.pick(cliffCard.log), n.cast, n.plan.genre) })
    }
    const ep = Math.min(to, from + r.int(2, Math.max(2, count - 1)))
    lines.push({ ep, text: plotLine(r, r.pick(mat?.log ?? dirDef.log), n.cast, n.plan.genre) })
    lines.sort((a, b) => a.ep - b.ep)
    n.plot.push(...lines)
    base.plot = lines
    base.comments = makeComments(r, {
      genre: n.plan.genre,
      tropes: n.plan.tropes,
      quality: keyEp ? keyQ : q,
      cliff: fx?.cliff ?? aCliff,
      fit,
      cliche: s.cliche,
      direction: plan.direction,
      paidSwitched: base.paidSwitched,
      readers,
      cast: n.cast,
      fromEp: from,
      toEp: to,
      keyEp,
      keyCliff: cards ? cards[2] : null,
      requestMet,
      payoff,
      milestone,
      material: mat?.name,
      reused: reuse > 0,
      chainFrom: chainHit ? material(chainHit.from).name : null,
      rankUp: base.overtook.length > 0 && n.rank !== null && n.rank <= 20 ? n.rank : null,
    })
  })

  // 유행 교체
  if (s.day >= s.trendUntilDay) {
    useRng(s, 'rngEvent', (r) => {
      const options = TROPES.filter((t) => t.id !== s.trendTrope)
      s.trendTrope = r.pick(options).id
    })
    s.trendUntilDay = s.day + 60
    notes.push(`독자 유행이 '${s.trendTrope}' 트로프로 바뀌었다`)
  }

  s.day += BAL.daysPerArc
  base.livingCost = chargeLiving(s, notes)
  base.bankrupt = s.ending === 'bankrupt'

  Object.assign(base, {
    quality: keyEp ? (q * (count - 1) + keyQ) / count : q,
    retention: rAuto,
    readersAfter: Math.round(readers),
    views: Math.round(views),
    newFavorites: Math.round(newFav),
    revenue: Math.round(revenue),
    rankAfter: n.rank,
    staminaUsed: Math.round(cost),
    completed: n.episodes >= BAL.totalEpisodes,
  })
  base.causes = causes.sort((a, b) => b.weight - a.weight).slice(0, 5)
  if (isTutorial(s) === false && !s.tutorialDone && s.novelCount === 1) s.tutorialDone = true
  finishArc(s)
  return { state: s, result: base }
}

function finishArc(s: GameState) {
  s.arcsPlayed += 1
  s.arcReady = false
  s.keyReason = null
  s.qualityMulNext = 1
  s.retentionAddNext = 0
  s.readerRequest = null
  s.arcOffers = []
  s.cardHand = null
}

/** 품질 쪽 원인. playArc 안에서 상태가 바뀌기 전에 부른다 */
function qualityCauses(s: GameState, length: number, dir: DirectionId, o: { payoff: boolean; planting: boolean; payoffMul: number }): Cause[] {
  const n = s.novel!
  const g = genre(n.plan.genre)
  const Q = BAL.quality
  const L = BAL.length
  const out: Cause[] = []
  const pct = (m: number) => Math.round(Math.abs(m - 1) * 100)
  const d = direction(dir)
  const gf = g.directionFit[dir] ?? 1
  const dm = d.quality * gf
  const fitText = gf > 1.04 ? `가 ${g.name}에 잘 맞음` : gf < 0.96 ? `는 ${g.name}에 약함` : ''
  if (dm >= 1.05) out.push({ text: `'${d.name}' 아크${fitText} · 품질 +${pct(dm)}%`, good: true, weight: pct(dm) })
  else if (dm <= 0.95) out.push({ text: `'${d.name}' 아크${fitText} · 품질 −${pct(dm)}%`, good: false, weight: pct(dm) })
  if (n.lastDirection === dir) {
    const m = Math.pow(Q.repeatMul, Math.min(3, n.directionStreak + 1))
    out.push({ text: `같은 방향 ${n.directionStreak + 2}연속 · 품질 −${pct(m)}%`, good: false, weight: pct(m) + 3 })
  }
  if (dir === 'twist' && n.lastDirection === 'twist') out.push({ text: '반전을 연달아 씀 · 품질 −10%', good: false, weight: 10 })
  if (length < L.short) out.push({ text: `분량 부족(${length.toLocaleString()}자) · 품질 −${pct(Q.shortMul)}%`, good: false, weight: pct(Q.shortMul) })
  else if (length > L.long) out.push({ text: '넉넉한 분량 · 품질 +6%', good: true, weight: 6 })
  if (s.cliche >= BAL.cliche.badThreshold) out.push({ text: `상투 표현 과다 · 품질 −${pct(Q.clicheHighMul)}%, 하차 증가`, good: false, weight: pct(Q.clicheHighMul) + 5 })
  if (s.stamina < Q.lowStamina) out.push({ text: `체력 부족 · 품질 −${pct(Q.lowStaminaMul)}%`, good: false, weight: pct(Q.lowStaminaMul) })
  if (s.qualityMulNext < 1) out.push({ text: `무리한 강행 · 품질 −${pct(s.qualityMulNext)}%`, good: false, weight: pct(s.qualityMulNext) })
  if (o.payoff) out.push({ text: `깔아 둔 떡밥 회수 · 품질 +${pct(o.payoffMul)}%`, good: true, weight: pct(o.payoffMul) * 2 + 1 })
  if (o.planting) out.push({ text: `떡밥 깔기 · 이번 품질 −${pct(BAL.foreshadow.plantCost)}%`, good: false, weight: 2 })
  return out
}

// ---------------- 완결 ----------------

export function honorFor(bestRank: number | null): string {
  const r = bestRank ?? 999
  return TEXT.honors.find((h) => r <= h.maxRank)!.name
}

export function canCompleteEarly(s: GameState): boolean {
  return !!s.novel && s.novel.episodes >= BAL.earlyCompleteMinEp && s.novel.episodes < BAL.totalEpisodes
}

export function completionBonus(n: Novel): number {
  return Math.round(n.revenue * 0.08 + n.favorites * 20)
}

/** 줄거리 로그를 결산 카드용 5줄로 요약: 시작, 중간 사건 3개, 결말 */
export function summarizePlot(plot: PlotLine[], episodes: number): string[] {
  if (!plot.length) return []
  const pick: PlotLine[] = [plot[0]]
  // 같은 문장이 여러 번 나오면 첫 번째만 남긴다
  const seen = new Set([plot[0].text])
  const mid = plot.slice(1).filter((p) => (seen.has(p.text) ? false : (seen.add(p.text), true)))
  for (let k = 1; k <= 3 && mid.length; k++) pick.push(mid[Math.min(mid.length - 1, Math.floor((mid.length * k) / 4))])
  const out = pick.filter((p, i, a) => a.indexOf(p) === i).map((p) => `${p.ep}화 ${p.text}`)
  out.push(`${episodes}화 ${episodes >= BAL.totalEpisodes ? '대장정의 막을 내림' : '이야기를 서둘러 마무리함'}`)
  return out
}

export function completeNovel(prev: GameState): { state: GameState; done: CompletedNovel; bonus: number } {
  const s = clone(prev)
  const n = s.novel!
  const early = n.episodes < BAL.totalEpisodes
  const done: CompletedNovel = {
    title: n.title,
    genre: n.plan.genre,
    episodes: n.episodes,
    totalViews: Math.round(n.totalViews),
    bestRank: n.bestRank,
    revenue: Math.round(n.revenue),
    honor: early ? '조기 완결' : honorFor(n.bestRank),
    early,
  }
  s.lastPlot = summarizePlot(n.plot, n.episodes)
  const bonus = Math.round(completionBonus(n) * (early ? 0.5 : 1))
  s.money += bonus
  s.pendingBonus = bonus
  s.fans += Math.round(n.favorites * BAL.carryOver.fanRate)
  s.completed.push(done)
  s.novel = null
  s.cliche = 0
  s.arcReady = false
  s.keyReason = null
  s.pendingEvent = null
  s.skipNextArc = false
  return { state: s, done, bonus }
}

// ---------------- 성장·상점 ----------------

export function statPrice(s: GameState, stat: keyof Stats): number {
  const G = BAL.growth
  return Math.round((G.statBasePrice * Math.pow(G.statPriceGrowth, s.statLevels[stat])) / 10000) * 10000
}

export function buyStat(prev: GameState, stat: keyof Stats): GameState {
  const price = statPrice(prev, stat)
  if (prev.money < price) return prev
  const s = clone(prev)
  s.money -= price
  s.statLevels[stat] += 1
  s.stats[stat] += BAL.growth.statGain
  return s
}

export function canBuyItem(s: GameState, id: string): boolean {
  const it = item(id)
  if (it.kind === 'env') return !s.items.includes(id) && s.money >= it.price
  if (it.perNovel) return !!s.novel && !s.novel.coverBought && s.money >= it.price
  return !s.helpers.includes(id)
}

export function buyItem(prev: GameState, id: string): GameState {
  if (!canBuyItem(prev, id)) return prev
  const s = clone(prev)
  const it = item(id)
  s.money -= it.price
  if (it.kind === 'env') s.items.push(id)
  else if (it.perNovel) s.novel!.coverBought = true
  else s.helpers.push(id)
  return s
}

export function fireHelper(prev: GameState, id: string): GameState {
  const s = clone(prev)
  s.helpers = s.helpers.filter((h) => h !== id)
  return s
}

export function monthlyCost(s: GameState): number {
  let cost = origin(s.originId).livingCost
  for (const id of [...s.items, ...s.helpers]) cost += item(id).monthly
  return cost
}

// ---------------- 광고 보상 ----------------

export function rewardStamina(prev: GameState): GameState {
  const s = clone(prev)
  s.stamina = clamp(s.stamina + 50, 0, s.maxStamina)
  return s
}

export function rewardDoubleBonus(prev: GameState): GameState {
  if (!prev.pendingBonus) return prev
  const s = clone(prev)
  s.money += s.pendingBonus
  s.pendingBonus = 0
  return s
}

export function rewardContestRetry(prev: GameState): GameState {
  const n = prev.novel
  if (!n || n.contest !== 'lost') return prev
  const s = clone(prev)
  s.novel!.contest = 'entered'
  s.novel!.contestDeadlineEp = s.novel!.episodes + 1
  return s
}

export function clearBonus(prev: GameState): GameState {
  if (!prev.pendingBonus) return prev
  return { ...prev, pendingBonus: 0 }
}

export function genreRanking(s: GameState, g: GenreId): { title: string; score: number; mine: boolean }[] {
  const mul = leagueMul(s)
  const rows = s.competitors[g].map((c) => ({ title: c.title, score: c.score * mul, mine: false }))
  if (s.novel && s.novel.plan.genre === g && s.novel.episodes > 0) {
    rows.push({ title: s.novel.title, score: playerScore(s.novel), mine: true })
  }
  return rows.sort((a, b) => b.score - a.score)
}
