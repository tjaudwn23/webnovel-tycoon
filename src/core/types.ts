export type GenreId = 'hyeonpan' | 'hunter' | 'murim' | 'fantasy'
export type Pov = 'first' | 'third'
export type CardSlot = 'intro' | 'dev' | 'cliff'
export type DirectionId = 'battle' | 'growth' | 'twist' | 'daily' | 'intrigue'

export interface GenreDef {
  id: GenreId
  name: string
  icon: string
  desc: string
  /** 신규 독자 풀 크기 배율 */
  pool: number
  /** 1인칭 선택 시 적합도 보정 (음수면 3인칭 선호) */
  firstPersonFit: number
  /** 아크 방향별 품질 배율 */
  directionFit: Partial<Record<DirectionId, number>>
  /** 연재 카드별 보너스 (카드 id → 품질 가산) */
  cardBonus: Record<string, number>
  /** 장르 정석 트로프 → 적합도 가산 */
  tropeFit: Record<string, number>
}

export interface TropeDef {
  id: string
  name: string
  desc: string
  /** 줄거리 첫 줄 */
  premise: string
}

export interface CardDef {
  id: string
  slot: CardSlot
  name: string
  desc: string
  /** intro: 1화 이탈 보정, dev: 품질 가산, cliff: 유지율 배율 */
  value: number
  /** 줄거리 로그 조각 */
  log: string[]
}

export interface ArcFx {
  /** 품질 배율 가산 (0.05 = +5%) */
  q?: number
  /** 체력 소모 배율 가산 */
  stamina?: number
  /** 상투 표현 추가 */
  cliche?: number
  /** 유입 배율 가산 */
  inflow?: number
  /** 유지율 가산 */
  retention?: number
  /** 자동 연재 화 절단 가산 */
  cliff?: number
  fans?: number
  money?: number
  writing?: number
  structure?: number
}

/** 아크 소재: 방향(전투·성장…) 하나에 붙는 구체적인 이야기 거리. 아크마다 몇 개만 손에 들어온다 */
export interface ArcMaterialDef {
  id: string
  name: string
  dir: DirectionId
  desc: string
  fx: ArcFx
  genres?: GenreId[]
  log?: string[]
  /** 나오는 연재 단계 (없으면 언제나) */
  stages?: Stage[]
  /** 고르면 몇 아크 뒤 이어지는 소재 */
  next?: { id: string; after: number }
  /** 앞 소재를 골라야만 나오는 후속 소재 */
  chainOnly?: boolean
}

export type Stage = 'early' | 'mid' | 'late'

/** 이어질 예정인 후속 소재 */
export interface PendingChain {
  id: string
  from: string
  ready: number
  expire: number
}

export interface CardHand {
  intro: string[]
  dev: string[]
  cliff: string[]
}

export interface DirectionDef {
  id: DirectionId
  name: string
  desc: string
  quality: number
  staminaMul: number
  clicheGain: number
  log: string[]
}

export interface OriginDef {
  id: string
  name: string
  desc: string
  money: number
  stamina: number
  maxStamina: number
  fans: number
  stats: { writing: number; structure: number; speed: number }
  livingCost: number
  contestBonus: number
  events: string[]
}

export type ItemKind = 'env' | 'helper'
export interface ItemDef {
  id: string
  kind: ItemKind
  name: string
  desc: string
  price: number
  /** helper는 월 비용 */
  monthly: number
  perNovel?: boolean
  effects: {
    quality?: number
    staminaCost?: number
    staminaRegen?: number
    clicheGain?: number
    clicheDecay?: number
    ctr?: number
    rent?: number
  }
}

export interface TitleWord {
  text: string
  /** 인기 키워드 여부 */
  hot?: boolean
  genres?: GenreId[]
}

export interface EventChoice {
  label: string
  desc: string
  effects: EventEffects
}

export interface EventEffects {
  money?: number
  stamina?: number
  fans?: number
  readersPct?: number
  cliche?: number
  inflowMul?: number
  inflowArcs?: number
  qualityMul?: number
  retentionAdd?: number
  skipArc?: boolean
  enterContest?: boolean
  extendFree?: number
  writing?: number
  structure?: number
  trendChange?: boolean
  ipDeal?: boolean
}

export interface EventDef {
  id: string
  title: string
  text: string
  /** generic | origin | forced */
  pool: 'generic' | 'origin' | 'system'
  /** 핵심 화로 만드는지 */
  keyEpisode: boolean
  choices: EventChoice[]
}

// ---------------- 상태 ----------------

export interface Stats {
  writing: number
  structure: number
  speed: number
}

export interface NovelPlan {
  genre: GenreId
  tropes: string[]
  pov: Pov
  titleParts: [string, string, string]
}

export interface Competitor {
  id: number
  title: string
  score: number
  age: number
  life: number
  trend: number
}

export interface PlotLine {
  ep: number
  text: string
}

export interface Novel {
  id: number
  plan: NovelPlan
  title: string
  startDay: number
  episodes: number
  readers: number
  peakReaders: number
  favorites: number
  totalViews: number
  revenue: number
  rank: number | null
  bestRank: number | null
  paidStart: number
  conversion: number | null
  freeQualitySum: number
  freeQualityCount: number
  ep1Hook: number
  /** 최근 핵심 화에 쓴 카드 id (상투 표현 판정) */
  recentKeyCards: string[]
  lastDirection: DirectionId | null
  directionStreak: number
  inflowMul: number
  inflowArcs: number
  contest: 'none' | 'entered' | 'won' | 'lost'
  contestDeadlineEp: number | null
  promoUsed: boolean
  ipDeal: boolean
  ipOffered: boolean
  coverBought: boolean
  /** 떡밥을 깔아 두었는지 (다음 반전 아크에서 회수) */
  foreshadow?: boolean
  /** 떡밥을 깐 아크 번호 (오래 묵힐수록 회수 보너스가 커진다) */
  foreshadowArc?: number
  /** 이번 작품에서 이미 본 일반 이벤트 (반복 방지) */
  seenEvents?: string[]
  /** 최근 아크들에 손에 들어왔던 소재 (반복 방지) */
  recentOffers?: string[][]
  /** 이번 작품에서 소재별로 손에 들어온 횟수 */
  offerCounts?: Record<string, number>
  /** 이번 작품에서 소재별로 쓴 횟수 */
  usedMaterials?: Record<string, number>
  /** 이어질 예정인 후속 소재 */
  chains?: PendingChain[]
  /** 마지막 악플 이벤트가 뜬 아크 (쿨다운) */
  badCommentArc?: number
  /** 최근 아크 품질 (화면 표시용) */
  lastQuality: number
  plot: PlotLine[]
  cast: Record<string, string>
  rankHistory: (number | null)[]
  readerHistory: number[]
}

export interface PendingEvent {
  id: string
  /** 템플릿 변수 채운 본문 */
  text: string
  data?: Record<string, string | number>
}

export interface CompletedNovel {
  title: string
  genre: GenreId
  episodes: number
  totalViews: number
  bestRank: number | null
  revenue: number
  honor: string
  early: boolean
}

export type EndingId = 'bankrupt' | 'retire'

export interface GameState {
  version: 1
  seed: string
  penName: string
  originId: string
  day: number
  money: number
  stamina: number
  maxStamina: number
  fans: number
  stats: Stats
  statLevels: Stats
  mastery: Record<GenreId, number>
  cliche: number
  items: string[]
  helpers: string[]
  trendTrope: string
  trendUntilDay: number
  novel: Novel | null
  novelCount: number
  completed: CompletedNovel[]
  competitors: Record<GenreId, Competitor[]>
  competitorSeq: number
  pendingEvent: PendingEvent | null
  /** 이번 아크 준비(이벤트 롤·핵심 화 판정)를 마쳤는지 */
  arcReady: boolean
  /** 완결 직후 결산 보너스 (광고로 2배) */
  pendingBonus: number
  /** 이번 아크 독자 요청 (그 방향을 고르면 보너스) */
  readerRequest?: ReaderRequest | null
  /** 이번 아크에 손에 들어온 아크 소재 */
  arcOffers?: string[]
  /** 이번 핵심 화에 손에 들어온 카드 */
  cardHand?: CardHand | null
  /** 마지막 완결작 줄거리 요약 */
  lastPlot?: string[]
  /** 아크 시작 시 이번 아크의 핵심 화 사유 */
  keyReason: string | null
  /** 지금까지 이벤트 롤에 쓴 시드 스트림 */
  rngEvent: number
  rngNoise: number
  rngText: number
  ending: EndingId | null
  arcsPlayed: number
  tutorialDone: boolean
  lastMonthCharge: number
  log: string[]
  qualityMulNext: number
  retentionAddNext: number
  skipNextArc: boolean
  eventsSeen: string[]
}

export interface ReaderRequest {
  direction: DirectionId
  nick: string
  text: string
}

export interface Cause {
  text: string
  good: boolean
  /** 정렬용 크기 */
  weight: number
}

export interface ArcPlan {
  direction: DirectionId
  length: number
  /** 이번 아크에 떡밥을 깐다 (품질 조금 −, 다음 반전 아크에서 크게 +) */
  foreshadow?: boolean
  /** 핵심 화일 때만 [intro, dev, cliff] */
  cards?: [string, string, string]
  /** 고른 아크 소재 id (direction은 소재의 방향과 같아야 한다) */
  material?: string
}

export interface Comment {
  nick: string
  text: string
  likes: number
}

export interface ArcResult {
  fromEp: number
  toEp: number
  skipped: boolean
  quality: number
  retention: number
  readersBefore: number
  readersAfter: number
  views: number
  newFavorites: number
  revenue: number
  rankBefore: number | null
  rankAfter: number | null
  comments: Comment[]
  plot: PlotLine[]
  notes: string[]
  staminaUsed: number
  livingCost: number
  keyEpisode: number | null
  paidSwitched: boolean
  completed: boolean
  bankrupt: boolean
  /** 결과의 이유 (좋은 것·나쁜 것) */
  causes: Cause[]
  /** 이번 아크에 추월한 작품 / 나를 추월한 작품 */
  overtook: string[]
  overtakenBy: string[]
  /** 랭킹 소식 (경쟁작 급상승·급락) */
  news: string[]
  /** 독자 요청: 들어줌 true, 안 들어줌 false, 요청 없음 null */
  requestMet: boolean | null
  /** 떡밥 회수 성공 */
  payoff: boolean
}
