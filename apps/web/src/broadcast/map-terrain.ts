type Pair = readonly [x: number, y: number]
type Disc = readonly [x: number, y: number, r: number]
type Shape = readonly Pair[]

interface Look {
  /** Size against the drawn radius. */
  readonly scale?: number
  /** Shift as a part of the radius. */
  readonly shift?: Pair
}

/** The left jungle is drawn by hand; the top, bottom and right ones mirror it over the river and the mid lane. */
const QUARTERS: readonly ((point: Pair) => Pair)[] = [
  ([x, y]) => [x, y],
  ([x, y]) => [y, x],
  ([x, y]) => [100 - y, 100 - x],
  ([x, y]) => [100 - x, 100 - y],
]

const everywhere = (shapes: readonly Shape[]): Shape[] =>
  QUARTERS.flatMap((place) => shapes.map((shape) => shape.map(place)))

const discsEverywhere = (discs: readonly Disc[]): Disc[] =>
  QUARTERS.flatMap((place) => discs.map(([x, y, r]): Disc => [...place([x, y]), r]))

const short = (value: number) => Number(value.toFixed(2))

function discPath(discs: readonly Disc[], { scale = 1, shift: [dx, dy] = [0, 0] }: Look = {}): string {
  return discs
    .map(([x, y, radius]) => {
      const r = short(radius * scale)
      const left = short(x + dx * radius - r)
      return `M${left} ${short(y + dy * radius)}a${r} ${r} 0 1 0 ${short(2 * r)} 0a${r} ${r} 0 1 0 ${short(-2 * r)} 0`
    })
    .join("")
}

const linePath = (shapes: readonly Shape[], end = ""): string =>
  shapes.map((shape) => `M${shape.map(([x, y]) => `${short(x)} ${short(y)}`).join("L")}${end}`).join("")

const TRAILS = everywhere([
  [
    [13, 52],
    [20, 51],
    [26, 54],
    [31, 51],
    [39, 44],
  ],
  [
    [26, 54],
    [24, 64],
    [20, 74],
  ],
  [
    [20, 51],
    [22, 42],
    [27, 37],
  ],
  [
    [24, 64],
    [31, 66],
  ],
])

const WALLS = everywhere([
  [
    [16.4, 25],
    [19.4, 25.6],
    [20.6, 29],
    [22.4, 31.6],
    [21.4, 35.4],
    [19.2, 36.4],
    [19.6, 40],
    [17.6, 41.6],
    [16.4, 39],
  ],
  [
    [25, 44],
    [27.4, 41.8],
    [30.6, 42.6],
    [32, 44.2],
    [35.2, 45.8],
    [34.2, 48],
    [31, 47.6],
    [29, 50],
    [26.4, 49.2],
  ],
  [
    [32, 53.6],
    [35.2, 52.8],
    [36.4, 49.6],
    [39.6, 48.2],
    [42.6, 49],
    [41.4, 51.8],
    [38, 53.4],
    [36.8, 56.6],
    [33, 59.2],
    [30.4, 58],
  ],
  [
    [16.4, 56],
    [19.4, 55.6],
    [20.2, 58.6],
    [22, 60.6],
    [20.4, 63],
    [20.8, 66.2],
    [18.6, 67.2],
    [18.2, 69.4],
    [16.4, 69.4],
  ],
  [
    [28.4, 64.6],
    [26.6, 64.8],
    [25.4, 67.6],
    [22.6, 68.6],
    [21.4, 71.4],
    [23, 72.6],
    [27.4, 67.8],
  ],
])

const CAMPS = discsEverywhere([
  [23, 46.6, 2.6],
  [24.6, 61, 2.8],
])

const TREES = discsEverywhere([
  [3.6, 17, 2.7],
  [4.2, 22.4, 2.2],
  [3.2, 27, 2.6],
  [4.4, 32, 2],
  [3.4, 36.6, 2.7],
  [4.2, 42, 2.1],
  [3.2, 46.6, 2.6],
  [4.4, 51.6, 2],
  [3.4, 56.4, 2.7],
  [4.2, 61.8, 2.2],
  [3.2, 66.6, 2.6],
  [4.2, 71.4, 1.9],
  [18.2, 23.6, 2.1],
  [18.6, 31, 2.1],
  [18.4, 36.4, 1.8],
  [28.4, 45.6, 2.2],
  [31.6, 45.2, 1.6],
  [36.6, 52.4, 2.3],
  [33.2, 56.2, 2],
  [39.8, 50.2, 1.5],
  [18.4, 59.2, 1.9],
  [18.2, 64.4, 2.1],
  [29.4, 62.4, 1.7],
  [24.4, 70.6, 1.7],
])

const BUSHES = discsEverywhere([
  [17.2, 44.6, 1.3],
  [18.2, 46.4, 1.1],
  [37.4, 42.6, 1.2],
  [39.2, 44.2, 1.4],
  [29, 57, 1.2],
  [17.4, 71.8, 1.3],
  [15.8, 20.2, 1.2],
])

const MEADOWS = discsEverywhere([
  [22, 46, 5.4],
  [26, 54, 5],
  [24, 63, 5.2],
  [35, 47, 3.4],
])

const TOWERS: readonly Pair[] = [
  [11, 27],
  [11, 50],
  [11, 69],
  [31, 69],
  [24.4, 75.6],
  [73, 89],
  [50, 89],
  [31, 89],
]

const WAVES: readonly Pair[] = [
  [17.4, 19.6],
  [20.8, 20.6],
  [38.6, 36.4],
  [39.6, 40.2],
  [43.4, 42],
  [44.6, 46.4],
  [49.6, 47.4],
]
const downstream = WAVES.map(([x, y]): Pair => [100 - x, 100 - y])

const ROOK = "l-.5-2.9h-.6v-2.1h1v.7h.7v-.7h1.2v.7h.7v-.7h1v2.1h-.6l.5 2.9z"

const towerPath = (towers: readonly Pair[]) => towers.map(([x, y]) => `M${short(x - 1.2)} ${y + 2.2}${ROOK}`).join("")
const towerBases = (towers: readonly Pair[]) => discPath(towers.map(([x, y]): Disc => [x, y + 1, 2.7]))
const facing = (towers: readonly Pair[]) => towers.map(([x, y]): Pair => [y, x])

/** Every path of the terrain in the 100x100 box of `MAP`, light from the top left. */
export const terrain = {
  lanes: "M11 88V25Q11 11 25 11H88M12 88L88 12M12 89H75Q89 89 89 75V12",
  river: "M-8-8L8 7C18 15 20 26 32 32C40 36 43 45 50 50C57 55 60 64 68 68C80 74 82 85 92 93L108 108",
  meadows: discPath(MEADOWS),
  trails: linePath(TRAILS),
  walls: linePath(WALLS, "Z"),
  camps: discPath(CAMPS),
  campFires: discPath(CAMPS, { scale: 0.34 }),
  trees: discPath(TREES),
  treeTops: discPath(TREES, { scale: 0.76, shift: [-0.14, -0.18] }),
  treeLights: discPath(TREES, { scale: 0.36, shift: [-0.3, -0.36] }),
  bushes: discPath(BUSHES),
  waves: [...WAVES, ...downstream].map(([x, y]) => `M${short(x - 1.3)} ${short(y)}q.65-.8 1.3 0t1.3 0`).join(""),
  towers: [towerPath(TOWERS), towerPath(facing(TOWERS))],
  towerBases: towerBases([...TOWERS, ...facing(TOWERS)]),
} as const
