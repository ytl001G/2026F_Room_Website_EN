import type { CSSProperties, ReactNode } from 'react';
import { useTimeout } from './Glitch';
import { FX_MS } from './timing';

/**
 * 화면 페이드. out = 투명 → 검정(화면이 어두워진다), in = 검정 → 투명(화면이 밝아진다). `durationMs` 뒤 `onDone`.
 * 전환은 out → (화면 교체) → in 순서로 쓴다(`useFx().transition()`).
 */
export function ScreenFade({ mode, durationMs = FX_MS.fade, color = '#000', onDone }: { mode: 'in' | 'out'; durationMs?: number; color?: string; onDone?: () => void }) {
  useTimeout(onDone, durationMs);
  return <div className="fx-fade" data-testid="fx-fade" data-mode={mode} style={{ '--fx-dur': `${durationMs}ms`, '--fx-fade-color': color } as CSSProperties} aria-hidden="true" />;
}

/**
 * 암전: 화면을 완전히 검게 덮는다. 자막은 Player가 그 위에 그리고, 화면 안에 자막을 직접 띄워야 하면 `caption`을 쓴다.
 * 꺼진 것처럼 보이지만 기기는 켜져 있다(심장박동 펄스 등은 children으로 겹친다).
 */
export function Blackout({ caption, children }: { caption?: ReactNode; children?: ReactNode }) {
  return (
    <div className="fx-blackout" data-testid="fx-blackout">
      {children}
      {caption && <p className="fx-blackout__caption">{caption}</p>}
    </div>
  );
}
