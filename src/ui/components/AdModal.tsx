import { useEffect, useState } from 'react'
import { registerTestAdPresenter, type RewardPlacement } from '../../platform/ads.ts'

const LABEL: Record<RewardPlacement, string> = {
  stamina: '체력 +50',
  double_bonus: '결산 보너스 2배',
  contest_retry: '공모전 재심사',
}

/** 테스트 광고. 실제 빌드에서는 AdMob / H5 게임 광고가 이 자리를 대신한다. */
export function AdModal() {
  const [req, setReq] = useState<{ placement: RewardPlacement; resolve: (ok: boolean) => void } | null>(null)
  const [left, setLeft] = useState(3)

  useEffect(() => {
    registerTestAdPresenter((placement) => new Promise<boolean>((resolve) => {
      setLeft(3)
      setReq({ placement, resolve })
    }))
  }, [])

  useEffect(() => {
    if (!req || left <= 0) return
    const t = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(t)
  }, [req, left])

  if (!req) return null
  const close = (ok: boolean) => {
    req.resolve(ok)
    setReq(null)
  }
  return (
    <div className="overlay" style={{ alignItems: 'center' }}>
      <div className="sheet" style={{ borderRadius: 20, margin: 16, width: 'calc(100% - 32px)' }}>
        <div className="ad-box">
          <div className="tiny" style={{ opacity: 0.6 }}>테스트 광고 · 보상: {LABEL[req.placement]}</div>
          <div className="count" style={{ margin: '14px 0' }}>{left > 0 ? left : '✓'}</div>
          <div className="small" style={{ opacity: 0.8 }}>출시 빌드에서는 보상형 광고가 재생됩니다</div>
        </div>
        <div className="grid2" style={{ marginTop: 12 }}>
          <button className="btn ghost" onClick={() => close(false)}>닫기</button>
          <button className="btn primary" disabled={left > 0} onClick={() => close(true)}>보상 받기</button>
        </div>
      </div>
    </div>
  )
}
