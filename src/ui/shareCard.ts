// 완결 결산 카드를 SNS 공유용 PNG로 그린다.
import { genre } from '../core/data.ts'
import type { CompletedNovel } from '../core/types.ts'

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []
  let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur)
      cur = ch
    } else cur += ch
  }
  if (cur) lines.push(cur)
  return lines
}

export async function renderShareCard(c: CompletedNovel, penName: string, plot: string[]): Promise<Blob> {
  const W = 1080
  const H = 1350
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#2a2522')
  grad.addColorStop(1, '#4a3d33')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
  // 원고지 칸
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'
  for (let x = 0; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
  for (let y = 0; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }

  const serif = '"Noto Serif KR","AppleMyungjo","Batang",serif'
  const sans = '-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e3b44a'
  ctx.font = `700 34px ${sans}`
  ctx.fillText('연재왕 · 완결 결산', W / 2, 120)

  ctx.font = `800 40px ${sans}`
  const honorW = ctx.measureText(c.honor).width + 60
  ctx.fillStyle = '#e3b44a'
  ctx.beginPath()
  ctx.roundRect(W / 2 - honorW / 2, 170, honorW, 70, 35)
  ctx.fill()
  ctx.fillStyle = '#2a1d02'
  ctx.fillText(c.honor, W / 2, 220)

  ctx.fillStyle = '#ffffff'
  ctx.font = `800 72px ${serif}`
  const lines = wrap(ctx, c.title, W - 160)
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, 350 + i * 90))
  const yAfter = 350 + Math.min(3, lines.length) * 90

  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = `400 34px ${sans}`
  ctx.fillText(`${penName} 작가 · ${genre(c.genre).name} · ${c.episodes}화 완결`, W / 2, yAfter + 10)

  const stats: [string, string][] = [
    ['총 조회수', c.totalViews >= 10000 ? `${Math.round(c.totalViews / 10000).toLocaleString()}만` : c.totalViews.toLocaleString()],
    ['최고 순위', c.bestRank && c.bestRank <= 20 ? `${c.bestRank}위` : '순위 밖'],
    ['연재 수익', `${Math.round(c.revenue / 10000).toLocaleString()}만원`],
  ]
  const boxW = 290
  stats.forEach(([k, v], i) => {
    const x = 90 + i * (boxW + 25)
    const y = yAfter + 70
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.beginPath()
    ctx.roundRect(x, y, boxW, 170, 24)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.font = `800 54px ${sans}`
    ctx.fillText(v, x + boxW / 2, y + 90)
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.font = `400 28px ${sans}`
    ctx.fillText(k, x + boxW / 2, y + 135)
  })

  ctx.textAlign = 'left'
  ctx.font = `400 30px ${sans}`
  let y = yAfter + 330
  for (const p of plot.slice(0, 5)) {
    if (y > H - 120) break
    ctx.fillStyle = '#c4523f'
    ctx.beginPath()
    ctx.arc(110, y - 10, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    const pl = wrap(ctx, p, W - 240)
    pl.slice(0, 2).forEach((l, i) => ctx.fillText(l, 140, y + i * 42))
    y += 42 * Math.min(2, pl.length) + 24
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.font = `400 26px ${sans}`
  ctx.fillText('#연재왕 #웹소설작가키우기', W / 2, H - 60)

  return new Promise((resolve) => cv.toBlob((b) => resolve(b!), 'image/png'))
}

export async function shareOrDownload(blob: Blob, filename: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '연재왕 완결 결산' })
      return 'shared'
    } catch {
      /* 취소하면 다운로드로 */
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
