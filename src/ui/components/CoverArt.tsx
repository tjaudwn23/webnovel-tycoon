import { genre } from '../../core/data.ts'
import type { GenreId } from '../../core/types.ts'

export function CoverArt({ g, ep, size = 74 }: { g: GenreId; ep?: number; size?: number }) {
  return (
    <div className={`cover-art g-${g}`} style={{ width: size, minHeight: size * 1.4 }}>
      {genre(g).icon}
      {ep !== undefined && <span className="ep">{ep}화</span>}
    </div>
  )
}
