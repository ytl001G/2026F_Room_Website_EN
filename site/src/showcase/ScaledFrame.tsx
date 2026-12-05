import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Frame } from './registry';
import { SoftKeyboardHost } from '../components/ui/SoftKeyboard';

const SIZE: Record<Frame, { w: number; h: number }> = {
  landscape: { w: 1280, h: 720 },
  portrait: { w: 390, h: 844 },
};

/**
 * 쇼케이스 미리보기 틀: 기준 크기(가로 1280×720)의 화면을 가용 폭에 맞춰 축소해 보여 준다.
 * 실제 게임 화면은 뷰포트 비율을 따르는 components/ui/StageFrame을 쓴다(App.tsx).
 */
/**
 * 가로 화면의 논리 폭(960~1560). 기기 비율이 달라지면 StageFrame이 높이 720은 두고 폭만 바꾸는 것과 같다.
 * 주면 그 폭으로 그리고 `--np-screen-w`도 맞춘다(안에서 StageFrame fit="parent"를 쓰는 데모도 부모 크기를 따라간다).
 */
export function ScaledFrame({ frame, children, width, softKeyboard = true }: { frame: Frame; children: ReactNode; width?: number; /** false: 화면 키보드 없이(메인 컴퓨터 — 게임 App.tsx와 같게). */ softKeyboard?: boolean }) {
  const base = SIZE[frame];
  const w = frame === 'landscape' && width ? width : base.w;
  const h = base.h;
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // 목록 아래의 미리보기도 가용 너비로 표시한다. 세로 공간은 페이지 스크롤을 사용한다.
    const update = () => setScale(Math.min(1, el.clientWidth > 0 ? el.clientWidth / w : 1));
    update();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [w, h]);

  return (
    <div ref={ref} className="w-full">
      <div
        className="relative mx-auto overflow-clip rounded border border-neutral-300 bg-neutral-200 shadow"
        style={{ width: w * scale, height: h * scale }}
        data-testid="scaled-frame"
        data-frame={frame}
      >
        <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: 'top left', ...(frame === 'landscape' ? { '--np-screen-w': `${w}px`, '--np-screen-wn': String(w), '--np-screen-h': `${h}px` } : {}) } as CSSProperties}>{softKeyboard ? <SoftKeyboardHost>{children}</SoftKeyboardHost> : children}</div>
      </div>
    </div>
  );
}
