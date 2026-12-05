import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { CubeSession, type CubeView } from '../cube/CubeSession';
import { cubieTransform, FACE_COLORS, FACE_NORMALS } from '../cube/cubeModel';
import { MinimalDialog } from './MinimalDialog';
import { playSfx } from '../ui/sfx';
import { HintCodeSlot } from '../ui/HintCode';

/** 큐브 옆 화면 키보드(태블릿 — 실물 키보드가 없다): 영문자만, 누르는 즉시 한 글자씩 큐브에 들어간다(지우기·입력 키 없음). */
const CUBE_KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
/** 키보드가 열렸을 때 창(600)+사이(24)+키보드 상자(약 565)의 폭. 화면이 이보다 좁으면 한 묶음을 줄여 맞춘다. */
const CUBE_GROUP_W = 1189;

export interface CubeProgramProps {
  canSolve?: boolean; solved?: boolean; inputEnabled?: boolean; onSolved?: () => void; onClose?: () => void;
  /** 1부: 돌아가는 큐브만 보여 준다 — 진행 점·안내 글·화면 키보드·키 입력 없음(1부에 풀 수 있으면 안 된다, 2026-11-14). */
  displayOnly?: boolean;
  /** 디버그 모드: **정답 처리** 버튼(정렬 연출 없이 바로 `onSolved`). */
  debug?: boolean;
}
const FACE_TRANSFORMS = ['rotateY(90deg)', 'rotateY(-90deg)', 'rotateX(-90deg)', 'rotateX(90deg)', '', 'rotateY(180deg)'];

const KEYS_FALLBACK_MS = 4000;

export function CubeProgramDialog({ canSolve = false, solved = false, inputEnabled = true, onSolved, onClose, debug = false, displayOnly = false }: CubeProgramProps) {
  const latest = useRef({ canSolve, inputEnabled: inputEnabled && !displayOnly, onSolved });
  latest.current = { canSolve, inputEnabled: inputEnabled && !displayOnly, onSolved };
  const root = useRef<HTMLDivElement>(null);
  const session = useRef<CubeSession | null>(null);
  const [view, setView] = useState<CubeView | null>(null);
  // 큐브를 처음 누르거나 입력이 열리면 큐브가 왼쪽으로 비켜나고 오른쪽에 키보드가 나온다(창을 닫을 때까지 그대로).
  const [keys, setKeys] = useState(false);
  // 키보드는 창을 연 뒤 첫 비아 대사(잠금)가 끝나야 스르륵 나온다(2026-11-15). 잠금이 오지 않으면(대사 없음) KEYS_FALLBACK_MS 뒤. 이미 맞힌 큐브는 그대로.
  const ready = useRef(false);
  const sawLock = useRef(false);
  const showKeys = () => {
    if (displayOnly || solved) return;
    ready.current = true;
    setKeys(true);
  };
  useEffect(() => {
    if (!inputEnabled) sawLock.current = true;
    else if (sawLock.current) showKeys();
  }, [inputEnabled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = window.setTimeout(() => { if (!sawLock.current && latest.current.inputEnabled) showKeys(); }, KEYS_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 화면 폭(논리 960~1560)이 바뀌어도 큐브 창+키보드 한 묶음이 화면 안에 들어오도록 배율을 맞춘다(2026-11-14).
  const scope = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const el = scope.current?.closest<HTMLElement>('.mn-overlay') ?? scope.current?.firstElementChild as HTMLElement | null;
    if (!el) return;
    const measure = () => setFit(el.offsetWidth > 0 ? Math.max(0.5, Math.min(1, (el.offsetWidth - 32) / CUBE_GROUP_W)) : 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const s = new CubeSession({ solved, changed: setView, canSolve: () => latest.current.canSolve,
      onSolved: () => latest.current.onSolved?.() });
    session.current = s;
    setView(s.view);
    root.current?.focus({ preventScroll: true });
    return () => { s.dispose(); session.current = null; };
    // A newly opened program starts a fresh presentation; RoomKit owns the durable solved state.
  }, [solved]);
  useEffect(() => {
    if (!inputEnabled || displayOnly) session.current?.clearPending();
    else root.current?.focus({ preventScroll: true });
  }, [inputEnabled, displayOnly]);
  const keyDown = (e: KeyboardEvent) => {
    if (e.repeat || e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey || !/^[a-z]$/i.test(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (latest.current.inputEnabled) session.current?.input(e.key);
  };
  const pressKey = (k: string) => {
    if (!latest.current.inputEnabled) return;
    playSfx('type');
    session.current?.input(k.toLowerCase());
  };
  const keep = (e: { preventDefault: () => void }) => e.preventDefault();
  const phase = view?.phase ?? 'input';
  return (
    <div ref={scope} className="cube-key-scope" data-keys={keys || undefined} style={{ '--cube-fit': fit } as CSSProperties} onKeyDownCapture={keyDown}>
      <MinimalDialog title="Cube Program" kind="cube-program" theme="noah" onClose={onClose} closeIcon>
        <div ref={root} tabIndex={0} className="cube-program" aria-label="Cube keyboard input" data-phase={phase} data-turns={view?.turns ?? 0} data-keys={keys || undefined} onPointerDown={(e) => { if (!(e.target instanceof HTMLButtonElement)) root.current?.focus({ preventScroll: true }); }}>
          <div className="cube-main">
          <div className="cube-scene" onPointerDown={() => { if (ready.current) setKeys(true); }} role="img" aria-label="A 3×3 cube in six symbol colors">
            <div className="cube-ground" />
            <div className="cube-camera"><div className="cube-orbit">
              {view?.cube.map((c) => {
                const turning = view.active && c.position[view.active.axis] === view.active.layer;
                const axis = view.active ? ['X', 'Y', 'Z'][view.active.axis] : 'X';
                return <div key={c.id} className="cube-layer" data-turning={turning || undefined}
                  style={turning ? { '--cube-turn': `rotate${axis}(${view.active!.direction * 90}deg)`, animationDuration: `${view.duration}ms` } as CSSProperties : undefined}>
                  <div className="cube-cubie" data-cubie={c.id} style={{ transform: cubieTransform(c) }}>
                    {FACE_NORMALS.map((n, face) => {
                      const sticker = c.home.some((v, i) => n[i] !== 0 && v === n[i]);
                      return <div key={face} className="cube-face" style={{ transform: `${FACE_TRANSFORMS[face]} translateZ(33px)` }}>
                        {sticker && <div className="cube-sticker" data-color={FACE_COLORS[face]} style={{ '--sticker': `var(--c-${FACE_COLORS[face]})` } as CSSProperties} />}
                      </div>;
                    })}
                  </div>
                </div>;
              })}
            </div></div>
          </div>
          {!displayOnly && <div className="cube-progress" role="progressbar" aria-label="Input progress" aria-valuemin={0} aria-valuemax={5} aria-valuenow={view?.count ?? 0}>
            {Array.from({ length: 5 }, (_, i) => <span key={i} className="cube-progress__dot" data-filled={i < (view?.count ?? 0)} />)}
          </div>}
          {!displayOnly && <p className="cube-status" role="status" aria-live="polite">{phase === 'solving' ? 'Solving' : phase === 'complete' ? 'Solved' : phase === 'wrong' ? 'Please try again.' : phase === 'resetting' ? 'Resetting' : 'Enter letters.'}</p>}
          {debug && !solved && (
            <div className="mn-debug" aria-label="테스트 버튼">
              <button type="button" className="mn-btn" disabled={!canSolve} onClick={() => onSolved?.()}>
                정답 처리
              </button>
            </div>
          )}
          </div>
          </div>
      </MinimalDialog>
      {/* 화면 키보드: 창 밖 오른쪽(창은 왼쪽으로 비켜난다). */}
      {!displayOnly && <div className="cube-keys" role="group" aria-label="Cube on-screen keyboard" aria-hidden={!keys} data-testid="cube-keys">
            {CUBE_KEY_ROWS.map((row) => (
              <div key={row} className="cube-keys__row">
                {Array.from(row).map((k) => (
                  <button key={k} type="button" className="skb-key cube-key" disabled={!keys || !inputEnabled || phase !== 'input'} onPointerDown={keep} onClick={() => pressKey(k)}>{k}</button>
                ))}
              </div>
            ))}
      </div>}
      {/* 힌트 코드: 화면 오른쪽 아래 구석 */}
      <HintCodeSlot name="dlg-cube-program" className="cube-hint" />
    </div>
  );
}
