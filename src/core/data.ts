// JSON 게임 데이터를 타입과 함께 내보낸다. 수치는 data/*.json만 고치면 된다.
import genresJson from './data/genres.json' with { type: 'json' }
import tropesJson from './data/tropes.json' with { type: 'json' }
import cardsJson from './data/cards.json' with { type: 'json' }
import directionsJson from './data/directions.json' with { type: 'json' }
import originsJson from './data/origins.json' with { type: 'json' }
import itemsJson from './data/items.json' with { type: 'json' }
import titleWordsJson from './data/titleWords.json' with { type: 'json' }
import eventsJson from './data/events.json' with { type: 'json' }
import textJson from './data/text.json' with { type: 'json' }
import balanceJson from './data/balance.json' with { type: 'json' }
import arcsJson from './data/arcs.json' with { type: 'json' }
import type {
  ArcMaterialDef, CardDef, CardSlot, DirectionDef, DirectionId, EventDef, GenreDef, GenreId, ItemDef, OriginDef, TitleWord, TropeDef,
} from './types.ts'

export const GENRES = genresJson as unknown as GenreDef[]
export const TROPES = tropesJson as TropeDef[]
export const CARDS = cardsJson as unknown as CardDef[]
export const DIRECTIONS = directionsJson as unknown as DirectionDef[]
export const ORIGINS = originsJson as OriginDef[]
export const ITEMS = itemsJson as unknown as ItemDef[]
export const TITLE_WORDS = titleWordsJson as unknown as { mod: TitleWord[]; ident: TitleWord[]; end: TitleWord[] }
export const EVENTS = eventsJson as unknown as EventDef[]
export const TEXT = textJson
export const BAL = balanceJson
export const ARCS = arcsJson as unknown as ArcMaterialDef[]

export const GENRE_IDS = GENRES.map((g) => g.id) as GenreId[]

const byId = <T extends { id: string }>(arr: T[]) => Object.fromEntries(arr.map((x) => [x.id, x])) as Record<string, T>
const genreMap = byId(GENRES)
const tropeMap = byId(TROPES)
const cardMap = byId(CARDS)
const dirMap = byId(DIRECTIONS)
const originMap = byId(ORIGINS)
const itemMap = byId(ITEMS)
const eventMap = byId(EVENTS)
const arcMap = byId(ARCS)

export const genre = (id: GenreId) => genreMap[id]
export const trope = (id: string) => tropeMap[id]
export const card = (id: string) => cardMap[id]
export const direction = (id: DirectionId) => dirMap[id]
export const origin = (id: string) => originMap[id]
export const item = (id: string) => itemMap[id]
export const eventDef = (id: string) => eventMap[id]
export const material = (id: string) => arcMap[id]
export const cardsBySlot = (slot: CardSlot) => CARDS.filter((c) => c.slot === slot)
