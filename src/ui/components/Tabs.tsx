import { useStore, type Screen } from '../../store.ts'

const TABS: { id: Screen; icon: string; label: string }[] = [
  { id: 'home', icon: '🖥️', label: '작업실' },
  { id: 'ranking', icon: '🏆', label: '랭킹' },
  { id: 'shop', icon: '🛒', label: '성장·상점' },
  { id: 'plot', icon: '📜', label: '줄거리' },
  { id: 'settings', icon: '⚙️', label: '설정' },
]

export function Tabs() {
  const screen = useStore((s) => s.screen)
  const go = useStore((s) => s.go)
  return (
    <nav className="tabs">
      {TABS.map((t) => (
        <button key={t.id} className={screen === t.id ? 'on' : ''} onClick={() => go(t.id)}>
          <span className="ic">{t.icon}</span>
          {t.label}
        </button>
      ))}
    </nav>
  )
}
