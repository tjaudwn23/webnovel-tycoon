// 세이브 코드: 상태 JSON을 deflate로 줄여 base64url로 만든다. 브라우저 데이터를 지워도 이 코드로 복구.
import type { GameState } from '../core/types.ts'

const PREFIX = 'YJW1.'

function toB64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromB64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await res.arrayBuffer())
}
function checksum(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0
  return h.toString(36).slice(0, 4).padStart(4, '0')
}

export async function encodeSave(state: GameState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(state))
  const body = toB64Url(await pipe(json, new CompressionStream('deflate-raw')))
  return `${PREFIX}${body}.${checksum(body)}`
}

export async function decodeSave(code: string): Promise<GameState> {
  const trimmed = code.trim().replace(/\s+/g, '')
  if (!trimmed.startsWith(PREFIX)) throw new Error('세이브 코드 형식이 아닙니다')
  const rest = trimmed.slice(PREFIX.length)
  const dot = rest.lastIndexOf('.')
  const body = rest.slice(0, dot)
  if (dot < 0 || checksum(body) !== rest.slice(dot + 1)) throw new Error('코드가 손상되었습니다')
  const json = await pipe(fromB64Url(body), new DecompressionStream('deflate-raw'))
  const state = JSON.parse(new TextDecoder().decode(json)) as GameState
  if (state.version !== 1 || !state.seed) throw new Error('지원하지 않는 세이브 버전입니다')
  return state
}
