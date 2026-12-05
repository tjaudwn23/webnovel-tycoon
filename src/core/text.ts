// 템플릿 기반 텍스트 생성: 제목, 인물 이름, 닉네임, 댓글, 줄거리 로그.
import { TEXT, TITLE_WORDS, BAL, genre, trope } from './data.ts'
import { fill, resolveInlineJosa } from './josa.ts'
import type { Rng } from './rng.ts'
import type { Comment, GenreId } from './types.ts'

// ---------------- 제목 ----------------

export function composeTitle(parts: readonly [string, string, string]): string {
  const [mod, ident, end] = parts
  let t = `${mod} ${ident}`.trim()
  if (end) {
    // "(이/가) 되었다" 는 앞 단어에 붙이고, "의 귀환" 같은 것도 붙인다
    t = resolveInlineJosa(t + end)
  }
  return t.replace(/\s+/g, ' ').trim()
}

export function titleLength(title: string): number {
  return title.replace(/\s/g, '').length
}

export function titleHotCount(parts: readonly [string, string, string]): number {
  const all = [...TITLE_WORDS.mod, ...TITLE_WORDS.ident, ...TITLE_WORDS.end]
  let n = 0
  for (const p of parts) if (all.find((w) => w.text === p)?.hot) n++
  return Math.min(n, 2)
}

/** 제목 클릭률 배율: 10~14자 +10%, 인기 키워드 하나당 +5% (최대 2개) */
export function titleCtr(parts: readonly [string, string, string]): number {
  const len = titleLength(composeTitle(parts))
  let m = 1
  if (len >= 10 && len <= 14) m += BAL.inflow.titleLen
  else if (len < 7 || len > 20) m -= 0.05
  m += titleHotCount(parts) * BAL.inflow.titleHot
  return m
}

export function randomTitleParts(rng: Rng, g?: GenreId): [string, string, string] {
  const fits = (w: { genres?: string[] }) => !g || !w.genres || w.genres.includes(g)
  const mods = TITLE_WORDS.mod.filter(fits)
  const idents = TITLE_WORDS.ident.filter(fits)
  return [rng.pick(mods).text, rng.pick(idents).text, rng.pick(TITLE_WORDS.end).text]
}

export function randomTitle(rng: Rng, g?: GenreId): string {
  return composeTitle(randomTitleParts(rng, g))
}

// ---------------- 이름 ----------------

export function personName(rng: Rng, g: GenreId): string {
  if (g === 'murim') return rng.pick(TEXT.murimSurnames) + rng.pick(TEXT.murimGiven)
  if (g === 'fantasy') return rng.pick(TEXT.fantasyNames)
  return rng.pick(TEXT.surnames) + rng.pick(TEXT.given)
}

export function makeCast(rng: Rng, g: GenreId): Record<string, string> {
  const used = new Set<string>()
  const uniq = () => {
    for (let i = 0; i < 20; i++) {
      const n = personName(rng, g)
      if (!used.has(n)) {
        used.add(n)
        return n
      }
    }
    return personName(rng, g)
  }
  return { hero: uniq(), rival: uniq(), ally: uniq(), villain: uniq(), heroine: uniq() }
}

export function nickname(rng: Rng): string {
  return rng.pick(TEXT.nickPrefix) + rng.pick(TEXT.nickSuffix)
}

export function plotLine(rng: Rng, template: string, cast: Record<string, string>, g: GenreId): string {
  const places = (TEXT.places as Record<string, string[]>)[g]
  return fill(template, { ...cast, place: rng.pick(places), newbie: rng.pick(TEXT.newbies) })
}

// ---------------- 댓글 ----------------

export interface CommentContext {
  genre: GenreId
  tropes: string[]
  quality: number
  cliff: number
  fit: number
  cliche: number
  direction: string
  paidSwitched: boolean
  readers: number
  cast?: Record<string, string>
  fromEp?: number
  toEp?: number
  keyEp?: number | null
  keyCliff?: string | null
  requestMet?: boolean | null
  payoff?: boolean
  milestone?: number | null
  rankUp?: number | null
  material?: string
  reused?: boolean
  chainFrom?: string | null
}

const KEY_POOL: Record<string, string> = { twist: 'keyTwist', crisis: 'keyCrisis', newchar: 'keyNewchar', declare: 'keyDeclare' }

/** 상황에 맞는 댓글 풀을 가중치대로 골라 베스트 댓글을 만든다 */
export function makeComments(rng: Rng, ctx: CommentContext): Comment[] {
  const c = TEXT.comments as Record<string, string[]>
  const pools: [string, number][] = [['general', 1]]
  const add = (k: string, w = 1) => c[k]?.length && pools.push([k, w])
  if (ctx.cliff >= 1.15) add('cliffHigh', 2)
  if (ctx.cliff < 1.0) add('cliffLow', 2)
  if (ctx.quality >= 1.1) add('qualityHigh', 1.5)
  if (ctx.quality < 0.85) add('qualityLow', 2)
  if (ctx.fit >= 1.25) add('fitHigh')
  if (ctx.fit < 1.0) add('fitLow', 1.5)
  if (ctx.cliche >= BAL.cliche.badThreshold - 20) add('cliche', 2)
  if (ctx.paidSwitched) add('paid', 3)
  add(ctx.direction, 1.5)
  if (ctx.toEp && ctx.toEp <= 30) add('early')
  if (ctx.fromEp && ctx.fromEp > 150) add('late')
  if (ctx.keyEp && ctx.keyCliff && KEY_POOL[ctx.keyCliff]) add(KEY_POOL[ctx.keyCliff], 2.5)
  if (ctx.requestMet) add('requestMet', 2.5)
  if (ctx.payoff) add('payoff', 3)
  if (ctx.milestone) add('milestone', 3)
  if (ctx.rankUp) add('rankUp', 2)
  if (ctx.reused && ctx.material) add('reuse', 3)
  if (ctx.chainFrom) add('chain', 3)

  const total = pools.reduce((a, [, w]) => a + w, 0)
  const pickPool = () => {
    let x = rng.next() * total
    for (const [k, w] of pools) if ((x -= w) <= 0) return c[k]
    return c[pools[0][0]]
  }
  const count = ctx.readers > 5000 ? 5 : ctx.readers > 500 ? 4 : 3
  const from = ctx.fromEp ?? 1
  const to = ctx.toEp ?? from
  const vars: Record<string, string | number> = {
    ...(ctx.cast ?? {}),
    genre: genre(ctx.genre).name,
    trope: trope(ctx.tropes[0])?.name ?? '',
    ep: rng.int(from, to),
    keyEp: ctx.keyEp ?? to,
    paidEp: Math.max(1, from - 1),
    rank: ctx.rankUp ?? '',
    mat: ctx.material ?? '',
    prev: ctx.chainFrom ?? '',
  }
  const seen = new Set<string>()
  const out: Comment[] = []
  for (let i = 0; i < count * 4 && out.length < count; i++) {
    const text = fill(rng.pick(pickPool()), vars)
    if (seen.has(text) || text.includes('{')) continue
    seen.add(text)
    const likes = Math.max(0, Math.round((ctx.readers / 60) * rng.range(0.2, 1.5)))
    out.push({ nick: nickname(rng), text, likes })
  }
  return out.sort((a, b) => b.likes - a.likes)
}
