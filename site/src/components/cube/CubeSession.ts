import { ANSWERS } from '../../game/triggers';
import { inverseHistory, isCubeComplete, randomUnsolvingTurn, solvedCube, turnCube, type Axis, type Cubie, type Turn } from './cubeModel';
import { CUBE_TURN_MS, CUBE_SETTLE_MS, CUBE_RESULT_MS } from '../../game/defaults';
export { CUBE_TURN_MS, CUBE_SETTLE_MS, CUBE_RESULT_MS };

/** 글자마다 정해진 한 번의 회전(A=0 … Z=25). 같은 글자는 늘 같은 회전 — 정답 다섯 글자의 회전을 차례로 하면 맞춰지도록 시작 상태를 만든다. */
export function letterTurn(letter: string): Turn {
  const i = letter.toUpperCase().charCodeAt(0) - 65;
  return { axis: (i % 3) as Axis, layer: ([-1, 0, 1] as const)[Math.floor(i / 3) % 3], direction: Math.floor(i / 9) % 2 ? 1 : -1 };
}
/** 정답의 회전을 거꾸로 되돌려 둔 시작 상태. */
function answerScramble(): { cube: Cubie[]; history: Turn[] } {
  const history = inverseHistory(Array.from(ANSWERS.noah2, letterTurn));
  return { cube: history.reduce(turnCube, solvedCube()), history };
}

export type CubePhase = 'input' | 'wrong' | 'resetting' | 'solving' | 'complete';
export interface CubeView { cube: Cubie[]; active: Turn | null; duration: number; count: number; phase: CubePhase; turns: number }

/** Presentation only: queues key turns and reverses their exact history. Never unlocks game state. */
export class CubeSession {
  view: CubeView;
  private history: Turn[];
  private readonly scrambleLength: number;
  private queue: string[] = [];
  private word = '';
  private running = false;
  private disposed = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private options: { changed: (v: CubeView) => void; canSolve: () => boolean; onSolved: () => void; solved?: boolean }) {
    // 정답 다섯 글자의 회전을 차례로 하면 맞춰지는 상태에서 시작한다. 다른 글자는 다른 회전이라 맞춰지지 않는다.
    const start = options.solved ? { cube: solvedCube(), history: [] } : answerScramble();
    this.history = start.history;
    this.scrambleLength = start.history.length;
    this.view = { cube: start.cube, active: null, duration: CUBE_TURN_MS, count: options.solved ? 5 : 0, phase: options.solved ? 'complete' : 'input', turns: 0 };
  }
  private publish(patch: Partial<CubeView>) { this.view = { ...this.view, ...patch }; this.options.changed(this.view); }
  private later(ms: number, fn: () => void) { this.timer = setTimeout(() => { if (!this.disposed) fn(); }, ms); }
  input(key: string) {
    if (this.disposed || !/^[a-z]$/i.test(key) || this.view.phase !== 'input') return;
    // One five-letter attempt includes both animated and queued letters. Discard overflow.
    if (this.word.length + this.queue.length >= 5) return;
    this.queue.push(key.toUpperCase());
    this.nextInput();
  }
  clearPending() { this.queue = []; }
  private animate(turn: Turn, duration: number, done: () => void) {
    this.publish({ active: turn, duration });
    this.later(duration, () => {
      this.publish({ cube: turnCube(this.view.cube, turn), active: null, turns: this.view.turns + 1 });
      // Give the committed integer pose a paint before starting another layer animation.
      this.later(CUBE_SETTLE_MS, done);
    });
  }
  private nextInput() {
    if (this.running || !this.queue.length || this.disposed) return;
    this.running = true;
    this.word += this.queue.shift()!;
    this.publish({ count: this.word.length, phase: 'input' });
    const n = this.word.length;
    const right = n === 5 && this.word === ANSWERS.noah2 && this.options.canSolve();
    // 누른 글자의 회전. 정답이 아닌데 맞춰지게 되면(우연·풀기 전 잠금) 맞춰지지 않는 다른 회전으로 바꾼다.
    let turn = letterTurn(this.word[n - 1]);
    if (!right && isCubeComplete(turnCube(this.view.cube, turn))) turn = randomUnsolvingTurn(this.view.cube, Math.random, this.history.at(-1));
    this.animate(turn, CUBE_TURN_MS, () => {
      this.history.push(turn);
      if (n === 5) {
        if (right) {
          this.queue = [];
          this.history = [];
          this.publish({ phase: 'complete' });
          this.later(CUBE_RESULT_MS, () => { if (this.options.canSolve()) this.options.onSolved(); });
          return;
        }
        this.publish({ phase: 'wrong' });
        this.later(320, () => {
          this.publish({ phase: 'resetting' });
          this.resetAttempt(inverseHistory(this.history.slice(this.scrambleLength)));
        });
      } else { this.running = false; this.nextInput(); }
    });
  }
  private resetAttempt(moves: Turn[]) {
    const turn = moves.shift();
    if (turn) { this.animate(turn, 100, () => this.resetAttempt(moves)); return; }
    this.history.length = this.scrambleLength;
    this.word = '';
    this.publish({ count: 0, phase: 'input' });
    this.running = false;
  }
  private solve(moves: Turn[]) {
    const turn = moves.shift();
    if (turn) {
      // Accelerated, but every real 90-degree turn is shown; no sticker replacement.
      this.animate(turn, 115, () => this.solve(moves));
      return;
    }
    this.history = [];
    this.publish({ phase: 'complete' });
    this.later(CUBE_RESULT_MS, () => { if (this.options.canSolve()) this.options.onSolved(); });
  }
  dispose() { this.disposed = true; clearTimeout(this.timer); this.queue = []; }
}
