// 보상형 광고. 인터페이스 하나에 플랫폼별 구현을 둔다.
// 웹: 구글 H5 게임 광고(Ad Placement API), 앱: Capacitor AdMob 플러그인.
// MVP 빌드에는 테스트용 구현만 들어 있다. 실제 광고 SDK는 출시 전 연결한다.

export type RewardPlacement = 'stamina' | 'double_bonus' | 'contest_retry'

export interface AdService {
  readonly name: string
  isReady(): boolean
  /** 끝까지 보면 true */
  showRewarded(placement: RewardPlacement): Promise<boolean>
}

type Presenter = (placement: RewardPlacement) => Promise<boolean>
let presenter: Presenter | null = null

/** 테스트 광고 화면을 그리는 함수를 UI가 등록한다 */
export function registerTestAdPresenter(p: Presenter) {
  presenter = p
}

class TestAdService implements AdService {
  readonly name = 'test'
  isReady() {
    return presenter !== null
  }
  showRewarded(placement: RewardPlacement) {
    return presenter ? presenter(placement) : Promise.resolve(false)
  }
}

export const ads: AdService = new TestAdService()
