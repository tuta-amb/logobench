export type Point = readonly [number, number]
export const WIDTH = 14
export const HEIGHT = 47
export const sections = [
  { id: '01', name: 'The Launch', detail: 'A long bank. The first actual test of who rolls.', end: 8 },
  { id: '02', name: 'The Fork', detail: 'Two exits into an off-center gap. Take the short route or find it the hard way.', end: 16 },
  { id: '03', name: 'Patent Troll Alley', detail: 'Two counter-rotating bats and a field of bevels.', end: 23 },
  { id: '04', name: 'The Hairpin', detail: 'A curved rail reverses the field. A high line catches the bat.', end: 31 },
  { id: '05', name: 'Context Window', detail: 'A narrowing throat. Being wide suddenly has consequences.', end: 39 },
  { id: '06', name: 'Last Token', detail: 'An offset rail and an open drop to the timing beam.', end: 45 },
] as const
export const rails: readonly Point[][] = [
  [[-0.3, 2.04], [11.24, 7.64]],
  [[14.3, 10.4], [11, 12.02], [8.75, 13.68]],
  [[-0.3, 9.6], [4.75, 12.6]],
  [[-0.3, 15.06], [3.72, 17.25]],
  [[14.3, 22.84], [12.2, 23.85], [9.8, 25.04], [7.7, 26.15], [5.55, 27.41], [3.28, 29.02]],
  [[14.3, 28.8], [11.74, 30.16]],
  [[-0.3, 32.24], [2.65, 33.43], [4.72, 35.5], [5.72, 37.07]],
  [[14.3, 31.93], [11.46, 33.5], [9.79, 35.32], [8.64, 37.16]],
  [[-0.3, 39.36], [3.48, 41.2], [5.4, 42.42]],
  [[14.3, 39.15], [9.66, 41.56]],
]
export const wedges = [
  [[6.47, 13.68], [7.24, 14.91], [6.76, 15.11], [6.08, 14.73]],
  [[11.95, 16.54], [13.12, 17.38], [12.63, 17.85], [11.48, 17.51]],
  [[4.42, 19.2], [5.31, 20.2], [4.93, 20.75], [3.95, 20.32]],
  [[9.0, 21.04], [10.19, 22.28], [9.85, 22.69], [8.17, 22.2]],
  [[7.38, 38.38], [8.02, 39.29], [7.21, 39.68], [6.66, 39.11]],
] as const satisfies Point[][]
export const bumpers = [
  { x: 2.4, y: 19.15, r: 0.27 },
  { x: 7.15, y: 17.02, r: 0.26 },
  { x: 12.6, y: 20.9, r: 0.35 },
  { x: 6.03, y: 31.24, r: 0.32 },
  { x: 4.12, y: 39.11, r: 0.32 },
  { x: 10.92, y: 37.76, r: 0.34 },
] as const
export const bats = [
  { x: 5.35, y: 17.76, length: 2.64, spin: 2.7 },
  { x: 9.7, y: 19.1, length: 3.08, spin: -3.05 },
  { x: 11.55, y: 27.74, length: 2.74, spin: 2.3 },
] as const
export const BAT_RADIUS = 0.11
export const GRIP = { ice: 0.035, track: 0.36, glue: 0.82 } as const
export type Surface = keyof typeof GRIP
