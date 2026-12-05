import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Blackout, ScreenFade } from './Fade';
import { FlashOverlay, FreezeOverlay, GlitchOverlay, VeaAppear, VeaMark, type GlitchKind } from './Glitch';
import { HeartbeatPulse } from './HeartbeatPulse';
import { FX_MS } from './timing';

export type HeartbeatMode = 'off' | 'beat' | 'slow';

/**
 * 공통 연출 API — 어느 기기·화면에서든 같은 방법으로 부른다. 모든 함수는 연출이 끝날 때 풀리는 Promise를 돌려주므로
 * 서버가 기다리는(awaited) fx 핸들러에서 그대로 반환하면 된다.
 *
 *   const fx = useFx();
 *   await fx.glitch();                      // 환청 직전 짧은 지직거림
 *   await fx.freeze();                      // 화면이 순간 멈춤
 *   await fx.veaAppear();                   // 주황 V 등장(띠가 모여 V) — 다 나타나면 풀리고, V는 veaClear()까지 남는다
 *   fx.veaClear();                          // 남아 있던 V를 걷는다(서버 fx orange-v-clear)
 *   await fx.flash({ text: '[…]' });        // 파란 메모 한 줄이 스친다
 *   await fx.flash({ image: <LeverRig ring className="fx-flash__lever" /> });
 *   await fx.fadeOut(); swap(); await fx.fadeIn();   // 또는 fx.transition(swap)
 *   fx.blackout(true);                      // 암전(자막은 Player가 위에 그린다)
 *   fx.heartbeat('beat' | 'slow' | 'off');  // 심장박동 펄스
 */
export interface FxApi {
  glitch: (opts?: { kind?: GlitchKind; ms?: number; /** 환청 화자 색(CSS 색) — 지직거림이 그 색으로 물든다. */ color?: string; /** 작은 지직거림(환청 끝 꼬리). */ small?: boolean }) => Promise<void>;
  freeze: (ms?: number) => Promise<void>;
  /** 주황 V 등장. V가 다 나타나면 풀리고, V는 `veaClear()`·`clear()`까지 화면에 남는다. */
  veaAppear: (ms?: number) => Promise<void>;
  /** 남아 있던 주황 V를 걷는다(짧게 사라진다). 없으면 아무 일도 없다. */
  veaClear: () => void;
  flash: (opts: { text?: string; image?: ReactNode; ms?: number }) => Promise<void>;
  fadeOut: (ms?: number) => Promise<void>;
  fadeIn: (ms?: number) => Promise<void>;
  transition: (swap: () => void, ms?: number) => Promise<void>;
  blackout: (on: boolean, caption?: ReactNode) => void;
  heartbeat: (mode: HeartbeatMode) => void;
  /** 진행 중인 연출을 모두 끝낸다(건너뛰기 ui.reset). 기다리던 Promise는 풀린다. */
  clear: () => void;
}

type Entry =
  | { id: number; type: 'glitch'; kind?: GlitchKind; ms?: number; color?: string; small?: boolean; done: () => void }
  | { id: number; type: 'freeze'; ms?: number; done: () => void }
  | { id: number; type: 'vea'; ms?: number; done: () => void }
  | { id: number; type: 'flash'; text?: string; image?: ReactNode; ms?: number; done: () => void };

const noop = () => Promise.resolve();
const NOOP_API: FxApi = {
  glitch: noop,
  freeze: noop,
  veaAppear: noop,
  veaClear: () => {},
  flash: noop,
  fadeOut: noop,
  fadeIn: noop,
  transition: (swap) => {
    swap();
    return Promise.resolve();
  },
  blackout: () => {},
  heartbeat: () => {},
  clear: () => {},
};

const FxContext = createContext<FxApi>(NOOP_API);

/** 하위 컴포넌트에서 공통 연출을 부른다. FxLayer 밖이면 아무 일도 하지 않는다. */
export const useFx = () => useContext(FxContext);
export const FxProvider = FxContext.Provider;

/**
 * 연출 레이어를 만든다. `layer`를 화면 맨 위(.game 안)에 그리고, `freezing`이면 루트에 data-fx-freeze를 켠다.
 * GameApp이 서버 fx 메시지를 받아 이 api를 부르고, 하위 컴포넌트는 `<FxProvider value={api}>` 안에서 `useFx()`로 부른다.
 */
export function useFxController(): { api: FxApi; layer: ReactNode; freezing: boolean; veaHold: boolean } {
  const [entries, setEntries] = useState<Entry[]>([]);
  // 다 나타난 주황 V(fx orange-v 뒤): hold = 남아 있음, leaving = 사라지는 중.
  const [veaHold, setVeaHold] = useState<'hold' | 'leaving' | null>(null);
  const veaLeaveTimer = useRef<number | null>(null);
  const stopVeaLeave = () => {
    if (veaLeaveTimer.current !== null) window.clearTimeout(veaLeaveTimer.current);
    veaLeaveTimer.current = null;
  };
  const [fade, setFade] = useState<{ mode: 'in' | 'out'; ms: number; key: number } | null>(null);
  const [black, setBlack] = useState<{ on: boolean; caption?: ReactNode }>({ on: false });
  const [heart, setHeart] = useState<HeartbeatMode>('off');
  const nextId = useRef(0);
  const fadeDone = useRef<(() => void) | null>(null);
  const pending = useRef(new Set<() => void>());

  const push = useCallback((make: (id: number, done: () => void) => Entry) => {
    return new Promise<void>((resolve) => {
      const id = ++nextId.current;
      const done = () => {
        if (!pending.current.has(done)) return;
        pending.current.delete(done);
        setEntries((es) => es.filter((e) => e.id !== id));
        resolve();
      };
      pending.current.add(done);
      setEntries((es) => [...es, make(id, done)]);
    });
  }, []);

  const runFade = useCallback((mode: 'in' | 'out', ms: number = FX_MS.fade) => {
    return new Promise<void>((resolve) => {
      fadeDone.current?.();
      const done = () => {
        if (fadeDone.current !== done) return;
        fadeDone.current = null;
        if (mode === 'in') setFade(null);
        resolve();
      };
      fadeDone.current = done;
      setFade({ mode, ms, key: ++nextId.current });
    });
  }, []);

  const api = useMemo<FxApi>(
    () => ({
      glitch: (o) => push((id, done) => ({ id, type: 'glitch', kind: o?.kind, ms: o?.ms, color: o?.color, small: o?.small, done })),
      freeze: (ms) => push((id, done) => ({ id, type: 'freeze', ms, done })),
      // 등장이 끝나면(ack) 같은 모양의 V를 남겨 둔다 — 등장 항목이 빠지는 렌더에서 남은 V가 함께 그려져 끊기지 않는다.
      veaAppear: (ms) => {
        stopVeaLeave();
        setVeaHold(null);
        return push((id, done) => ({ id, type: 'vea', ms, done: () => { done(); setVeaHold('hold'); } }));
      },
      veaClear: () => {
        stopVeaLeave();
        setVeaHold((h) => (h ? 'leaving' : h));
        veaLeaveTimer.current = window.setTimeout(() => {
          veaLeaveTimer.current = null;
          setVeaHold(null);
        }, FX_MS.veaLeave);
      },
      flash: (o) => push((id, done) => ({ id, type: 'flash', text: o.text, image: o.image, ms: o.ms, done })),
      fadeOut: (ms) => runFade('out', ms),
      fadeIn: (ms) => runFade('in', ms),
      transition: async (swap, ms) => {
        await runFade('out', ms);
        swap();
        await runFade('in', ms);
      },
      blackout: (on, caption) => setBlack({ on, caption }),
      heartbeat: (mode) => setHeart(mode),
      clear: () => {
        // 기다리던 연출을 모두 풀되(ack), 그 때문에 남는 V는 남기지 않는다.
        [...pending.current].forEach((d) => d());
        stopVeaLeave();
        setVeaHold(null);
        fadeDone.current?.();
        setFade(null);
        setBlack({ on: false });
        setHeart('off');
      },
    }),
    [push, runFade], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const freezing = entries.some((e) => e.type === 'freeze');
  const layer = (
    <div className="fx-layer" data-testid="fx-layer">
      {black.on && <Blackout caption={black.caption} />}
      {heart !== 'off' && <HeartbeatPulse slowing={heart === 'slow'} />}
      {veaHold && <VeaMark key="vea-hold" phase={veaHold} testId="fx-vea-hold" />}
      {entries.map((e) => {
        switch (e.type) {
          case 'glitch':
            return <GlitchOverlay key={e.id} kind={e.kind} color={e.color} small={e.small} durationMs={e.ms} onDone={e.done} />;
          case 'freeze':
            return <FreezeOverlay key={e.id} durationMs={e.ms} onDone={e.done} />;
          case 'vea':
            return <VeaAppear key={e.id} durationMs={e.ms} onDone={e.done} />;
          case 'flash':
            return <FlashOverlay key={e.id} text={e.text} image={e.image} durationMs={e.ms} onDone={e.done} />;
        }
      })}
      {fade && <ScreenFade key={fade.key} mode={fade.mode} durationMs={fade.ms} onDone={() => fadeDone.current?.()} />}
    </div>
  );
  return { api, layer, freezing, veaHold: veaHold !== null };
}
