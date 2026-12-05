import { afterEach, describe, expect, it, vi } from 'vitest';
import { CUBE_RESULT_MS, CUBE_SETTLE_MS, CUBE_TURN_MS, CubeSession, letterTurn } from './CubeSession';
import { solvedCube } from './cubeModel';

afterEach(() => vi.useRealTimers());
const step = CUBE_TURN_MS + CUBE_SETTLE_MS;
const setup = (canSolve = true) => {
  vi.useFakeTimers();
  const onSolved = vi.fn();
  const s = new CubeSession({ changed: vi.fn(), canSolve: () => canSolve, onSolved });
  return { s, onSolved };
};
describe('cube keyboard and solution presentation', () => {
  it('caps a rapid burst at five letters, ignores input through wrong feedback, then accepts a fresh attempt', () => {
    const { s, onSolved } = setup();
    const initial = s.view.cube;
    s.input('1'); expect(s.view.count).toBe(0);
    for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(10)) s.input(c);
    expect(s.view.count).toBe(1);
    vi.advanceTimersByTime(step - 1); expect(s.view.turns).toBe(1);
    vi.advanceTimersByTime(1 + step * 4);
    expect(s.view.phase).toBe('wrong');
    expect(s.view.turns).toBe(5);
    for (const c of 'BRAIN') s.input(c); // feedback is still part of the previous attempt
    vi.runAllTimers();
    expect(s.view.turns).toBe(10); // five input turns, then five inverse turns back to the initial mix
    expect(s.view.count).toBe(0);
    expect(s.view.phase).toBe('input');
    expect(s.view.cube).toEqual(initial);
    expect(onSolved).not.toHaveBeenCalled();
    for (const c of 'FGHIJ') s.input(c);
    vi.runAllTimers();
    expect(s.view.turns).toBe(20);
    expect(s.view.count).toBe(0);
    expect(onSolved).not.toHaveBeenCalled();
    s.dispose();
  });
  it('solves with the fifth BRAIN turn itself, holds the result, then reports once', () => {
    const { s, onSolved } = setup();
    for (const c of 'brain') s.input(c);
    vi.advanceTimersByTime(step * 5 - 1);
    expect(s.view.phase).toBe('input');
    expect(onSolved).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    // 다섯 번째 글자의 회전이 곧 마지막 회전 — 따로 되돌리는 연출 없이 맞춰져 있다.
    expect(s.view.phase).toBe('complete');
    expect(s.view.cube).toEqual(solvedCube());
    expect(s.view.turns).toBe(5);
    for (const c of 'BRAIN') s.input(c); // ignored while complete
    expect(onSolved).not.toHaveBeenCalled();
    vi.advanceTimersByTime(CUBE_RESULT_MS);
    expect(onSolved).toHaveBeenCalledTimes(1);
    s.input('B'); vi.runAllTimers();
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(s.view.turns).toBe(5);
    s.dispose();
  });
  it('maps each letter to one fixed turn, so only BRAIN in order solves (wrong letters never complete it)', () => {
    expect(letterTurn('b')).toEqual(letterTurn('B'));
    for (const word of ['BRAIX', 'NIARB', 'XXXXX', 'BRAAN']) {
      const { s, onSolved } = setup();
      const initial = s.view.cube;
      for (const c of word) s.input(c);
      vi.advanceTimersByTime(step * 5);
      expect(s.view.phase).toBe('wrong');
      expect(s.view.cube).not.toEqual(solvedCube());
      vi.runAllTimers();
      expect(s.view.cube).toEqual(initial);
      expect(onSolved).not.toHaveBeenCalled();
      s.dispose();
    }
  });
  it('rejects keys during reset and still solves exactly after a failed attempt', () => {
    const { s, onSolved } = setup();
    const initial = s.view.cube;
    for (const key of 'WRONG') s.input(key);
    vi.advanceTimersByTime(step * 5 + 320);
    expect(s.view.phase).toBe('resetting');
    for (const key of 'BRAIN') s.input(key);
    vi.runAllTimers();
    expect(s.view.cube).toEqual(initial);
    expect(s.view.count).toBe(0);
    expect(s.view.turns).toBe(10);
    expect(onSolved).not.toHaveBeenCalled();
    for (const key of 'BRAIN') s.input(key);
    vi.runAllTimers();
    expect(s.view.cube).toEqual(solvedCube());
    expect(s.view.phase).toBe('complete');
    expect(onSolved).toHaveBeenCalledTimes(1);
    s.dispose();
  });
  it('keeps BRAIN in part one mixed and never reports success', () => {
    const { s, onSolved } = setup(false);
    const initial = s.view.cube;
    for (const c of 'BRAIN') s.input(c);
    vi.runAllTimers();
    expect(s.view.count).toBe(0);
    expect(s.view.turns).toBe(10);
    expect(s.view.cube).toEqual(initial);
    expect(s.view.cube).not.toEqual(solvedCube());
    expect(onSolved).not.toHaveBeenCalled();
    s.dispose();
  });
  it('cancels an unfinished solve on close and rechecks server eligibility before reporting', () => {
    const { s, onSolved } = setup();
    for (const c of 'BRAIN') s.input(c);
    vi.advanceTimersByTime(step * 5 + 100);
    s.dispose(); vi.runAllTimers();
    expect(onSolved).not.toHaveBeenCalled();
    let eligible = true;
    const other = new CubeSession({ changed: vi.fn(), canSolve: () => eligible, onSolved });
    for (const c of 'BRAIN') other.input(c);
    vi.advanceTimersByTime(step * 5);
    eligible = false; vi.runAllTimers();
    expect(onSolved).not.toHaveBeenCalled();
    other.dispose();
  });
});
