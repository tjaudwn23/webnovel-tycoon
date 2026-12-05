// 한국어 조사 처리. 받침에 따라 은/는·이/가·을/를·과/와·으로/로를 고른다.

const DIGIT_BATCHIM: Record<string, boolean> = {
  '0': true, '1': true, '2': false, '3': true, '4': false,
  '5': false, '6': true, '7': true, '8': true, '9': false,
}
// 영문 끝 글자의 대략적인 발음 받침 (S급 → 에스, 받침 없음)
const LATIN_BATCHIM: Record<string, boolean> = {
  l: true, m: true, n: true, r: false, b: true, c: true, k: true, p: true, t: true,
}

/** 받침 정보: 없음이면 0, 있으면 종성 인덱스(ㄹ = 8) */
function finalConsonant(word: string): number {
  const trimmed = word.replace(/[\s'"”’)\]」』.,!?…·~]+$/u, '')
  if (!trimmed) return 0
  const ch = trimmed[trimmed.length - 1]
  const code = ch.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28
  if (ch in DIGIT_BATCHIM) return DIGIT_BATCHIM[ch] ? (ch === '1' || ch === '7' || ch === '8' ? 8 : 1) : 0
  const lower = ch.toLowerCase()
  if (lower in LATIN_BATCHIM) return LATIN_BATCHIM[lower] ? (lower === 'l' ? 8 : 1) : 0
  return 0
}

export function hasBatchim(word: string): boolean {
  return finalConsonant(word) !== 0
}

/** pair는 "이/가", "은/는", "을/를", "과/와", "으로/로", "아/야", "이어/여" 형식 (받침 있을 때 / 없을 때) */
export function josa(word: string, pair: string): string {
  const [withB, withoutB] = pair.split('/')
  const fc = finalConsonant(word)
  if (withB === '으로') {
    // ㄹ 받침은 '로'
    return fc === 0 || fc === 8 ? withoutB : withB
  }
  return fc ? withB : withoutB
}

export function withJosa(word: string, pair: string): string {
  return word + josa(word, pair)
}

/**
 * 템플릿 채우기.
 *  {key}        → 값
 *  {key:이/가}  → 값 + 맞는 조사
 */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{([^}:]+)(?::([^}]+))?\}/g, (_m, key: string, pair?: string) => {
    const v = vars[key]
    if (v === undefined) return `{${key}}`
    const s = String(v)
    return pair ? withJosa(s, pair) : s
  })
}

/** 붙어 있는 조사 토큰 "(이/가)" 를 앞 단어에 맞게 바꾼다. 제목 조합용. */
export function resolveInlineJosa(text: string): string {
  return text.replace(/(\S)\((이\/가|은\/는|을\/를|과\/와|으로\/로|아\/야)\)/g, (_m, prev: string, pair: string) =>
    prev + josa(prev, pair),
  )
}
