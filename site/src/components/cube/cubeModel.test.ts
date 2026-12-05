import { describe, expect, it } from 'vitest';
import { FACE_NORMALS, inverseHistory, inverseTurn, isCubeComplete, randomUnsolvingTurn, rotate, scrambleCube, solvedCube, turnCube, type Turn } from './cubeModel';

describe('physical cube geometry', () => {
  it('detects uniform faces even when the complete cube is globally rotated or a center is twisted', () => {
    const initial = solvedCube();
    expect(isCubeComplete(initial)).toBe(true);
    let rotated = initial;
    for (const axis of [0, 1, 2] as const) {
      for (const layer of [-1, 0, 1] as const) rotated = turnCube(rotated, { axis, layer, direction: 1 });
      expect(isCubeComplete(rotated)).toBe(true);
    }
    expect(isCubeComplete(turnCube(initial, { axis: 0, layer: 1, direction: 1 }))).toBe(false);
    const centerTwisted = initial.map((c) => c.id === '0,0,1' ? { ...c, basis: c.basis.map((v) => rotate(v, 2, 1)) as typeof c.basis } : c);
    expect(isCubeComplete(centerTwisted)).toBe(true);
  });
  it('rejects a random move that would solve the cube and retains a reversible alternative', () => {
    const nearComplete = turnCube(solvedCube(), { axis: 0, layer: 1, direction: 1 });
    const values = [.1, .9, .1]; // proposes the exact inverse: x, layer +1, -90 degrees
    const safe = randomUnsolvingTurn(nearComplete, () => values.shift()!);
    expect(safe).not.toEqual({ axis: 0, layer: 1, direction: -1 });
    const mixed = turnCube(nearComplete, safe);
    expect(isCubeComplete(mixed)).toBe(false);
    expect(turnCube(mixed, inverseTurn(safe))).toEqual(nearComplete);
  });
  it('keeps every initial scramble step mixed, even with a fixed random source', () => {
    const { cube, history } = scrambleCube(100, () => 0);
    let pose = solvedCube();
    for (const turn of history) { pose = turnCube(pose, turn); expect(isCubeComplete(pose)).toBe(false); }
    expect(pose).toEqual(cube);
    expect(inverseHistory(history).reduce(turnCube, cube)).toEqual(solvedCube());
  });
  it('has 26 cubies and 54 attached stickers, and every layer turn is exactly reversible', () => {
    const initial = solvedCube();
    expect(initial).toHaveLength(26);
    expect(initial.flatMap((c) => FACE_NORMALS.filter((n) => c.home.some((v, i) => n[i] !== 0 && v === n[i])))).toHaveLength(54);
    for (const axis of [0, 1, 2] as const) for (const layer of [-1, 0, 1] as const) for (const direction of [-1, 1] as const) {
      const turn: Turn = { axis, layer, direction };
      const changed = turnCube(initial, turn);
      expect(changed).not.toEqual(initial);
      expect(turnCube(changed, inverseTurn(turn))).toEqual(initial);
      expect([1, 2, 3, 4].reduce((c) => turnCube(c, turn), initial)).toEqual(initial);
    }
    expect(rotate([1, 0, 0], 1, 1)).toEqual([0, 0, -1]);
  });
  it('survives 600 mixed turns without overlapping positions or non-orthogonal orientations, then returns exactly home', () => {
    const { cube, history } = scrambleCube(600);
    expect(new Set(cube.map((c) => c.position.join(','))).size).toBe(26);
    for (const c of cube) {
      expect(c.position.every((v) => Number.isInteger(v) && Math.abs(v) <= 1)).toBe(true);
      for (const v of c.basis) expect(v.reduce((sum, n) => sum + n * n, 0)).toBe(1);
      const [a, b, z] = c.basis;
      expect([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map((n) => n || 0)).toEqual(z);
    }
    expect(inverseHistory(history).reduce(turnCube, cube)).toEqual(solvedCube());
  });
});
