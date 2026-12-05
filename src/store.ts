// 앱 상태. 게임 규칙은 core/engine에 있고, 여기서는 화면 전환과 저장만 맡는다.
import { create } from 'zustand'
import * as E from './core/engine.ts'
import { randomSeedString } from './core/rng.ts'
import type { ArcPlan, ArcResult, CompletedNovel, GameState, NovelPlan, Stats } from './core/types.ts'
import { loadGame, saveGame } from './platform/storage.ts'
import { ads, type RewardPlacement } from './platform/ads.ts'
import { track } from './platform/analytics.ts'

export type Screen = 'title' | 'home' | 'plan' | 'arc' | 'result' | 'shop' | 'ranking' | 'plot' | 'settings' | 'complete' | 'ending'

interface Store {
  loaded: boolean
  game: GameState | null
  screen: Screen
  lastResult: ArcResult | null
  lastCompleted: CompletedNovel | null
  toast: string | null
  init(): Promise<void>
  go(screen: Screen): void
  newGame(penName: string, seed?: string): void
  loadState(state: GameState): void
  resetAll(): void
  startNovel(plan: NovelPlan): void
  prepareArc(): void
  resolveEvent(choice: number): void
  playArc(plan: ArcPlan): void
  completeNovel(): void
  buyStat(stat: keyof Stats): void
  buyItem(id: string): void
  fireHelper(id: string): void
  watchAd(placement: RewardPlacement): Promise<void>
  showToast(msg: string): void
}

function persist(game: GameState | null) {
  void saveGame(game)
}

export const useStore = create<Store>((set, get) => {
  const update = (game: GameState, extra: Partial<Store> = {}) => {
    set({ game, ...extra })
    persist(game)
  }
  return {
    loaded: false,
    game: null,
    screen: 'title',
    lastResult: null,
    lastCompleted: null,
    toast: null,

    async init() {
      const game = await loadGame()
      set({ loaded: true, game, screen: 'title' })
    },

    go(screen) {
      const g = get().game
      if (screen === 'arc' && g) {
        const prepared = E.prepareArc(g)
        if (prepared !== g) update(prepared)
      }
      set({ screen })
      window.scrollTo(0, 0)
    },

    newGame(penName, seed) {
      const s = (seed?.trim() || randomSeedString()).toUpperCase()
      const game = E.newGame(s, penName)
      track('game_start', { origin: game.originId, seed: s })
      update(game, { screen: 'plan', lastResult: null, lastCompleted: null })
    },

    loadState(state) {
      update(state, { screen: state.ending ? 'ending' : 'home' })
    },

    resetAll() {
      set({ game: null, screen: 'title', lastResult: null, lastCompleted: null })
      persist(null)
    },

    startNovel(plan) {
      const g = get().game!
      const game = E.prepareArc(E.startNovel(g, plan))
      track('novel_start', { genre: plan.genre, tropes: plan.tropes.join('+'), n: game.novelCount })
      update(game, { screen: 'arc' })
      window.scrollTo(0, 0)
    },

    prepareArc() {
      const g = get().game
      if (!g) return
      const next = E.prepareArc(g)
      if (next !== g) update(next)
    },

    resolveEvent(choice) {
      const g = get().game!
      const id = g.pendingEvent?.id
      update(E.resolveEvent(g, choice))
      track('event_choice', { id, choice })
    },

    playArc(plan) {
      const g = get().game!
      const { state, result } = E.playArc(g, plan)
      track('arc_played', { ep: result.toEp, rank: result.rankAfter, readers: result.readersAfter })
      if (result.toEp === 1 || (state.novelCount === 1 && result.toEp === 10)) track('tutorial_step', { ep: result.toEp })
      const screen: Screen = state.ending ? 'ending' : 'result'
      if (state.ending) track('bankrupt', { novels: state.completed.length })
      update(state, { lastResult: result, screen })
      window.scrollTo(0, 0)
    },

    completeNovel() {
      const g = get().game!
      const { state, done } = E.completeNovel(g)
      track('novel_complete', { rank: done.bestRank, early: done.early, n: state.completed.length })
      update(state, { lastCompleted: done, screen: 'complete' })
      window.scrollTo(0, 0)
    },

    buyStat(stat) {
      const g = get().game!
      const next = E.buyStat(g, stat)
      if (next !== g) {
        update(next)
        track('buy_stat', { stat })
      }
    },

    buyItem(id) {
      const g = get().game!
      const next = E.buyItem(g, id)
      if (next !== g) {
        update(next)
        track('buy_item', { id })
      }
    },

    fireHelper(id) {
      update(E.fireHelper(get().game!, id))
    },

    async watchAd(placement) {
      const ok = await ads.showRewarded(placement)
      track('ad_reward', { placement, ok })
      if (!ok) return
      const g = get().game!
      if (placement === 'stamina') {
        update(E.rewardStamina(g))
        get().showToast('체력 +50')
      } else if (placement === 'double_bonus') {
        update(E.rewardDoubleBonus(g))
        get().showToast('결산 보너스 2배!')
      } else if (placement === 'contest_retry') {
        update(E.rewardContestRetry(g))
        get().showToast('다음 아크에 공모전 재심사를 받습니다')
      }
    },

    showToast(msg) {
      set({ toast: msg })
      setTimeout(() => {
        if (get().toast === msg) set({ toast: null })
      }, 2200)
    },
  }
})
