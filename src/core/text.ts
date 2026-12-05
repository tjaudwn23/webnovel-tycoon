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
}

export function makeComments(rng: Rng, ctx: CommentContext): Comment[] {
  const c = TEXT.comments as Record<string, string[]>
  const pools: string[][] = []
  if (ctx.cliff >= 1.15) pools.push(c.cliffHigh, c.cliffHigh)
  if (ctx.cliff < 1.0) pools.push(c.cliffLow)
  if (ctx.quality >= 1.1) pools.push(c.qualityHigh)
  if (ctx.quality < 0.85) pools.push(c.qualityLow, c.qualityLow)
  if (ctx.fit >= 1.25) pools.push(c.fitHigh)
  if (ctx.fit < 1.0) pools.push(c.fitLow)
  if (ctx.cliche >= BAL.cliche.badThreshold - 20) pools.push(c.cliche)
  if (ctx.paidSwitched) pools.push(c.paid, c.paid)
  if (c[ctx.direction]) pools.push(c[ctx.direction])
  if (pools.length === 0) pools.push(c.cliffHigh, c.qualityHigh)

  const count = ctx.readers > 5000 ? 5 : ctx.readers > 500 ? 4 : 3
  const vars = { genre: genre(ctx.genre).name, trope: trope(ctx.tropes[0])?.name ?? '' }
  const seen = new Set<string>()
  const out: Comment[] = []
  for (let i = 0; i < count * 3 && out.length < count; i++) {
    const text = fill(rng.pick(rng.pick(pools)), vars)
    if (seen.has(text)) continue
    seen.add(text)
    const likes = Math.max(0, Math.round((ctx.readers / 60) * rng.range(0.2, 1.5)))
    out.push({ nick: nickname(rng), text, likes })
  }
  return out.sort((a, b) => b.likes - a.likes)
}
