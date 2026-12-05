import { useEffect } from 'react'
import { useStore } from './store.ts'
import { StatusBar } from './ui/components/StatusBar.tsx'
import { Tabs } from './ui/components/Tabs.tsx'
import { EventModal } from './ui/components/EventModal.tsx'
import { AdModal } from './ui/components/AdModal.tsx'
import { Title } from './ui/screens/Title.tsx'
import { Home } from './ui/screens/Home.tsx'
import { Plan } from './ui/screens/Plan.tsx'
import { Arc } from './ui/screens/Arc.tsx'
import { Result } from './ui/screens/Result.tsx'
import { Shop } from './ui/screens/Shop.tsx'
import { Ranking } from './ui/screens/Ranking.tsx'
import { Plot } from './ui/screens/Plot.tsx'
import { Settings } from './ui/screens/Settings.tsx'
import { Complete } from './ui/screens/Complete.tsx'
import { Ending } from './ui/screens/Ending.tsx'

export function App() {
  const loaded = useStore((s) => s.loaded)
  const init = useStore((s) => s.init)
  const screen = useStore((s) => s.screen)
  const game = useStore((s) => s.game)
  const toast = useStore((s) => s.toast)

  useEffect(() => {
    void init()
  }, [init])

  if (!loaded) return <div className="app" />

  if (screen === 'title' || !game) {
    return (
      <div className="app">
        <Title />
        <AdModal />
      </div>
    )
  }

  const body = {
    home: <Home />,
    plan: <Plan />,
    arc: <Arc />,
    result: <Result />,
    shop: <Shop />,
    ranking: <Ranking />,
    plot: <Plot />,
    settings: <Settings />,
    complete: <Complete />,
    ending: <Ending />,
  }[screen]

  const showTabs = screen !== 'ending' && !(screen === 'plan' && game.novelCount === 0)

  return (
    <div className="app">
      <StatusBar g={game} />
      <main className="main" key={screen}>{body}</main>
      {showTabs && <Tabs />}
      {screen !== 'ending' && <EventModal />}
      <AdModal />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
