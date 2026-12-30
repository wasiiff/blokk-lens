export interface Tile<T> {
  item: T
  x: number
  y: number
  width: number
  height: number
}

/** Squarified treemap: areas proportional to value, tiles kept close to square. Items must be sorted largest first. */
export function treemap<T>(items: T[], value: (item: T) => number, width: number, height: number): Tile<T>[] {
  const total = items.reduce((sum, item) => sum + value(item), 0)
  if (!total || width <= 0 || height <= 0) return []

  const scale = (width * height) / total
  const tiles: Tile<T>[] = []
  let x = 0
  let y = 0
  let start = 0

  while (start < items.length) {
    const freeWidth = width - x
    const freeHeight = height - y
    const side = Math.min(freeWidth, freeHeight)
    const largest = value(items[start]) * scale

    // Grow the strip for as long as that makes its worst tile squarer.
    let end = start
    let area = 0
    let worst = Infinity
    while (end < items.length) {
      const next = value(items[end]) * scale
      const sum = area + next
      const ratio = Math.max((side * side * largest) / (sum * sum), (sum * sum) / (side * side * next))
      if (ratio > worst) break
      worst = ratio
      area = sum
      end++
    }

    const thickness = area / side
    let offset = 0
    for (const item of items.slice(start, end)) {
      const length = (value(item) * scale) / thickness
      tiles.push(
        freeWidth >= freeHeight
          ? { item, x, y: y + offset, width: thickness, height: length }
          : { item, x: x + offset, y, width: length, height: thickness }
      )
      offset += length
    }

    if (freeWidth >= freeHeight) x += thickness
    else y += thickness
    start = end
  }

  return tiles
}
