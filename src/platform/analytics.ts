// 분석 이벤트. MVP 테스트 빌드는 콘솔과 로컬 버퍼에만 남기고, 출시 빌드에서 Firebase Analytics로 보낸다.
type Params = Record<string, string | number | boolean | null | undefined>

const buffer: { t: number; name: string; params?: Params }[] = []

export function track(name: string, params?: Params) {
  buffer.push({ t: Date.now(), name, params })
  if (buffer.length > 500) buffer.shift()
  if (import.meta.env?.DEV) console.debug('[analytics]', name, params ?? '')
}

export function recentEvents() {
  return [...buffer]
}
