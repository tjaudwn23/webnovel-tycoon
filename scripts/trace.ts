// 한 판의 아크별 흐름 출력: node scripts/trace.ts [skilled|random] [seed]
import { newGame } from '../src/core/engine.ts'
import { Rng } from '../src/core/rng.ts'
import { playNovel, randomBot, skilledBot } from '../src/core/bots.ts'

const bot = process.argv[2] === 'random' ? randomBot : skilledBot
const seed = process.argv[3] ?? 'trace'
let s = newGame(seed, 'bot')
console.log('출신', s.originId, '돈', s.money)
for (let k = 0; k < 2 && !s.ending; k++) {
  const { state, outcome, results } = playNovel(s, bot, new Rng(k + 1))
  console.log(`\n# 작품 ${k + 1}`, outcome.genre, outcome.tropes.join('+'), outcome.completed ? '완결' : '', outcome.bankrupt ? '파산' : '')
  for (const r of results) {
    console.log(
      `${String(r.fromEp).padStart(3)}-${String(r.toEp).padStart(3)} q=${r.quality.toFixed(2)} ret=${r.retention.toFixed(3)} 독자 ${r.readersAfter.toLocaleString().padStart(8)} 순위 ${String(r.rankAfter).padStart(2)} 수익 ${Math.round(r.revenue / 10000).toLocaleString().padStart(6)}만 ${r.keyEpisode ? 'K' + r.keyEpisode : ''} ${r.skipped ? '휴재' : ''} ${r.notes.join(' / ')}`,
    )
  }
  s = state
  console.log('돈', s.money.toLocaleString(), '스탯', JSON.stringify(s.stats), '팬', s.fans, '아이템', s.items.join(','))
}
