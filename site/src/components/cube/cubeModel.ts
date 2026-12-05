/** Exact integer geometry. CSS and this model use the same right-handed x/y/z axes. */
export type Vec = [number, number, number];
export type Axis = 0 | 1 | 2;
export interface Turn { axis: Axis; layer: -1 | 0 | 1; direction: -1 | 1 }
export interface Cubie { id: string; home: Vec; position: Vec; basis: [Vec, Vec, Vec] }
export const FACE_NORMALS: Vec[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Right/left/bottom/top/front/back. Stickers stay attached to their original cubie.
export const FACE_COLORS = ['alex', 'vea', 'ophelia', 'noah', 'eva', 'lily'] as const;

export function solvedCube(): Cubie[] {
  const result: Cubie[] = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (x || y || z) result.push({ id: `${x},${y},${z}`, home: [x, y, z], position: [x, y, z], basis: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
  }
  return result;
}
export function rotate(v: Vec, axis: Axis, direction: number): Vec {
  const [x, y, z] = v;
  const positive: Vec = axis === 0 ? [x, -z, y] : axis === 1 ? [z, y, -x] : [-y, x, z];
  return positive.map((n, i) => (i === axis ? n : n * direction) || 0) as Vec;
}
export function turnCube(cube: Cubie[], turn: Turn): Cubie[] {
  return cube.map((c) => c.position[turn.axis] !== turn.layer ? c : {
    ...c, position: rotate(c.position, turn.axis, turn.direction),
    basis: c.basis.map((v) => rotate(v, turn.axis, turn.direction)) as Cubie['basis'],
  });
}
export const inverseTurn = (t: Turn): Turn => ({ ...t, direction: t.direction === 1 ? -1 : 1 });
export const inverseHistory = (history: Turn[]): Turn[] => history.slice().reverse().map(inverseTurn);
export function randomTurn(random = Math.random, previous?: Turn): Turn {
  // Change axes between moves, so consecutive turns remain visually distinct.
  const axes: Axis[] = previous ? ([0, 1, 2] as Axis[]).filter((a) => a !== previous.axis) : [0, 1, 2];
  return { axis: axes[Math.floor(random() * axes.length)], layer: (Math.floor(random() * 3) - 1) as Turn['layer'], direction: random() < .5 ? -1 : 1 };
}
/** Visual completion, including a solved cube rotated as a whole and invisible center twists. */
export function isCubeComplete(cube: Cubie[]): boolean {
  const faces = new Map<string, number[]>();
  for (const c of cube) for (let face = 0; face < FACE_NORMALS.length; face++) {
    const n = FACE_NORMALS[face];
    if (!c.home.some((v, i) => n[i] !== 0 && v === n[i])) continue;
    const world = [0, 1, 2].map((i) => c.basis[0][i] * n[0] + c.basis[1][i] * n[1] + c.basis[2][i] * n[2]).join(',');
    const colors = faces.get(world) ?? [];
    colors.push(face);
    faces.set(world, colors);
  }
  return faces.size === 6 && [...faces.values()].every((colors) => colors.length === 9 && colors.every((color) => color === colors[0]));
}
/** Choose before animation; never briefly show an accidentally completed cube then scramble again. */
export function randomUnsolvingTurn(cube: Cubie[], random = Math.random, previous?: Turn): Turn {
  const candidate = randomTurn(random, previous);
  if (!isCubeComplete(turnCube(cube, candidate))) return candidate;
  // Bounded fallback also works with an unlucky or deterministic random source.
  for (const axis of [0, 1, 2] as const) for (const layer of [-1, 0, 1] as const) for (const direction of [-1, 1] as const) {
    const turn = { axis, layer, direction };
    if (!isCubeComplete(turnCube(cube, turn))) return turn;
  }
  throw new Error('No non-completing cube turn available');
}
export function scrambleCube(count = 14, random = Math.random): { cube: Cubie[]; history: Turn[] } {
  let cube = solvedCube();
  const history: Turn[] = [];
  for (let i = 0; i < count; i++) { const t = randomUnsolvingTurn(cube, random, history.at(-1)); history.push(t); cube = turnCube(cube, t); }
  return { cube, history };
}
export function cubieTransform(c: Cubie): string {
  const b = c.basis;
  return `translate3d(${c.position[0] * 68}px,${c.position[1] * 68}px,${c.position[2] * 68}px) matrix3d(${[...b[0], 0, ...b[1], 0, ...b[2], 0, 0, 0, 0, 1].join(',')})`;
}
