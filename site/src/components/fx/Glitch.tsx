import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { FX_MS, VEA_SPELL_MS } from './timing';

export type GlitchKind = 'plain' | 'vea' | 'noah';

/** ms 뒤에 한 번 부른다(언마운트되면 취소). */
export function useTimeout(fn: (() => void) | undefined, ms: number, deps: unknown[] = []) {
  useEffect(() => {
    if (!fn) return;
    const t = window.setTimeout(fn, ms);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * 짧은 지직거림(공통 글리치). 화면 위에 겹쳐 그리고 `durationMs` 뒤 `onDone`.
 * kind: plain(환청 직전) / vea(주황 — 비아 등장) / noah(초록 — 노아 기록 펼침).
 * 어디서든 `<GlitchOverlay />`를 겹치거나, GameApp 밖에서는 `useFx().glitch()`로 부른다.
 */
export function GlitchOverlay({ kind = 'plain', color, durationMs = FX_MS.glitch, onDone, slices, small = false }: { kind?: GlitchKind; /** 환청 화자 색(CSS 색). 주면 지직거림이 그 색으로 물든다. */ color?: string; durationMs?: number; onDone?: () => void; slices?: number; /** 작은 지직거림(환청이 끝날 때 잦아드는 꼬리): 띠가 적고 얇고 흐리다. */ small?: boolean }) {
  slices ??= small ? 5 : 16;
  useTimeout(onDone, durationMs);
  // 매번 다른 찢김: 높이가 제각각(가는 선 · 중간 띠 · 두꺼운 덩어리)이고 좌우로 어긋난 정도·시작 시각·색이 띠마다 다르다(같은 마운트 안에서는 고정).
  const bands = useMemo(() => Array.from({ length: slices }, (_, i) => {
    const r = Math.random();
    const height = r < 0.55 ? 0.3 + Math.random() * 1.1 : r < 0.88 ? 1.8 + Math.random() * 4.2 : 7 + Math.random() * 9;
    const dir = Math.random() < 0.5 ? -1 : 1;
    return {
      top: Math.random() * (100 - height), height, dx: dir * (1.5 + Math.random() * 13), delay: Math.random() * durationMs * 0.55,
      tone: i % 4 === 0 ? 'white' : i % 4 === 1 ? 'deep' : 'tint', alpha: 0.5 + Math.random() * 0.45,
    };
  }), [slices, durationMs]);
  const lines = useMemo(() => [0, 1, 2].map(() => ({ top: 4 + Math.random() * 90, delay: Math.random() * durationMs * 0.5 })), [durationMs]);
  return (
    <div className="fx-glitch" data-testid="fx-glitch" data-kind={kind} data-small={small ? '' : undefined} data-tint={color ? 'true' : undefined}
      style={{ '--fx-dur': `${durationMs}ms`, ...(color ? { '--fx-tint': color } : {}) } as CSSProperties} aria-hidden="true">
      <div className="fx-glitch__rgb" />
      <div className="fx-glitch__noise" />
      {color && <div className="fx-glitch__vignette" />}
      {bands.map((b, i) => (
        <div key={i} className="fx-glitch__tear" data-tone={b.tone}
          style={{ top: `${b.top}%`, height: `${b.height}%`, animationDelay: `${b.delay}ms`, '--dx': `${b.dx}%`, '--a': b.alpha } as CSSProperties} />
      ))}
      {lines.map((l, i) => <div key={`l${i}`} className="fx-glitch__hair" style={{ top: `${l.top}%`, animationDelay: `${l.delay}ms` }} />)}
    </div>
  );
}

/** 환청이 들리는 동안 이어지는 지직거림: 띠 모양을 `stepMs`마다 새로 뽑아 계속 찢어진다. 안전장치로 `maxMs` 뒤에는 스스로 멈춘다(끄는 명령이 오지 않아도 화면에 남지 않게). */
export function GlitchLoop({ color, stepMs = 420, maxMs = 60000, onTimeout }: { color?: string; stepMs?: number; maxMs?: number; onTimeout?: () => void }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), stepMs);
    return () => window.clearInterval(t);
  }, [stepMs]);
  useTimeout(onTimeout, maxMs);
  return <div className="fx-layer" data-testid="fx-glitch-loop"><GlitchOverlay key={tick} color={color} durationMs={stepMs} /></div>;
}

/** 화면이 순간적으로 멈춘다(fx freeze): 루트에 data-fx-freeze를 켜는 동안 겹치는 띠. 실제 멈춤은 fx.css가 맡는다. */
export function FreezeOverlay({ durationMs = FX_MS.freeze, onDone }: { durationMs?: number; onDone?: () => void }) {
  useTimeout(onDone, durationMs);
  return (
    <div className="fx-glitch" data-testid="fx-freeze" aria-hidden="true">
      <div className="fx-freeze-bar" />
    </div>
  );
}

/** V를 가로로 자른 띠(위·아래 잘라 낼 %, 들어오는 거리, 늦게 시작하는 시간). 화면마다 같은 모양이 되도록 고정값이다. */
const VEA_SLICES = [
  { t: 0, b: 84, dx: -130, d: 0 },
  { t: 14, b: 70, dx: 96, d: 50 },
  { t: 28, b: 56, dx: -64, d: 110 },
  { t: 42, b: 42, dx: 150, d: 20 },
  { t: 56, b: 28, dx: -108, d: 80 },
  { t: 70, b: 14, dx: 74, d: 140 },
  { t: 84, b: 0, dx: -46, d: 40 },
];
/** 화면을 스치는 주황 가로 막대(위치 %, 두께 px, 시작 ms). */
const VEA_BARS = [
  { y: 31, h: 7, d: 0 },
  { y: 54, h: 3, d: 120 },
  { y: 66, h: 10, d: 60 },
];

export type VeaMarkPhase = 'appear' | 'hold' | 'leaving';

/**
 * 주황 V(비아). appear: 가로로 잘린 주황 띠들이 좌우로 어긋난 채(붉은·호박색 번짐) 들어와 V 하나로 모이고, 은은한 빛으로 고정된다 —
 * `durationMs` 뒤 `onDone`(서버 ack 시점 = V가 다 나타난 때). hold: 다 나타난 V가 그대로 남아 있다(깜박임·맥동 없음). leaving: 사라진다.
 * `backdrop`이면 화면을 어둡게 덮고 주사선을 깐다(fx orange-v). 차례 아님 알림(VeaTurnNotice)은 자기 바탕을 쓰므로 끈다.
 */
export function VeaMark({ phase = 'hold', durationMs = FX_MS.veaAppear, size = 220, backdrop = true, spread, onDone, testId = 'fx-vea' }: {
  phase?: VeaMarkPhase;
  durationMs?: number;
  size?: number;
  backdrop?: boolean;
  /** 주면 V 옆에 E·A를 숨겨 두고, true면 V가 VEA로 벌어진다(E·A는 VEA_SPELL_MS대로 늦게), false면 V로 접힌다(비아 소개). */
  spread?: boolean;
  onDone?: () => void;
  testId?: string;
}) {
  useTimeout(phase === 'appear' ? onDone : undefined, durationMs, [phase]);
  const k = size / 220;
  const spell = { '--vea-e-delay': `${VEA_SPELL_MS.e - VEA_SPELL_MS.v}ms`, '--vea-a-delay': `${VEA_SPELL_MS.a - VEA_SPELL_MS.v}ms` };
  return (
    <div className="fx-vea" data-testid={testId} data-phase={phase} data-backdrop={backdrop} data-spread={spread} style={{ '--fx-dur': `${durationMs}ms`, '--fx-vea-size': `${size}px`, ...spell } as CSSProperties} aria-hidden="true">
      {phase === 'appear' && backdrop && VEA_BARS.map((b, i) => <span key={i} className="fx-vea__bar" style={{ '--y': `${b.y}%`, '--h': `${b.h}px`, '--d': `${b.d}ms` } as CSSProperties} />)}
      <div className="fx-vea__stack">
        {phase === 'appear' &&
          VEA_SLICES.map((sl, i) => (
            <span key={i} className="fx-vea__glyph fx-vea__slice" style={{ '--t': `${sl.t}%`, '--b': `${sl.b}%`, '--dx': `${Math.round(sl.dx * k)}px`, '--d': `${sl.d}ms` } as CSSProperties}>
              V
            </span>
          ))}
        <span className="fx-vea__glyph fx-vea__glyph--main">V</span>
        {spread !== undefined && (['e', 'a'] as const).map((c) => <span key={c} className={`fx-vea__glyph fx-vea__glyph--spell fx-vea__glyph--${c}`}>{c.toUpperCase()}</span>)}
      </div>
    </div>
  );
}

/** 주황 V 등장(fx orange-v, awaited): V가 다 나타나면 `onDone`. 그 뒤 V를 남겨 두는 일은 연출 레이어(FxLayer의 veaHold)가 맡는다. */
export function VeaAppear({ durationMs = FX_MS.veaAppear, onDone }: { durationMs?: number; onDone?: () => void }) {
  return <VeaMark phase="appear" durationMs={durationMs} onDone={onDone} />;
}

/**
 * 남는 플래시(문제 16 레버 대기 2·5단계, 2026-11-16): FlashOverlay와 같은 모양으로 뜬 뒤 서버가 off를 보낼 때까지 남는다.
 * 떠 있는 동안 지직거림도 계속된다(GlitchLoop — 한 번만 찢고 마지막 장면에 굳어 화면이 멈춘 것처럼 보였다).
 */
export function HeldFlash({ text, image }: { text?: string; image?: ReactNode }) {
  return (
    <div className="fx-layer">
      <div className="fx-flash fx-flash--hold" data-testid="fx-flash-hold">
        <GlitchLoop />
        {text && <p className="fx-flash__memo">{text}</p>}
        {image && <div className="fx-flash__image">{image}</div>}
      </div>
    </div>
  );
}

/**
 * 플래시(문제 16): 화면이 지직거리며 파란 메모 한 줄(text) 또는 그림(image)이 1~2초 스친다.
 */
export function FlashOverlay({ text, image, durationMs = FX_MS.flash, onDone }: { text?: string; image?: ReactNode; durationMs?: number; onDone?: () => void }) {
  useTimeout(onDone, durationMs);
  return (
    <div className="fx-flash" data-testid="fx-flash" style={{ '--fx-dur': `${durationMs}ms` } as CSSProperties}>
      <GlitchOverlay durationMs={Math.min(durationMs, 500)} />
      {text && <p className="fx-flash__memo">{text}</p>}
      {image && <div className="fx-flash__image">{image}</div>}
    </div>
  );
}
