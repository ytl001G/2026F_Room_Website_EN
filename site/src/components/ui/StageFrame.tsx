import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SoftKeyboardHost } from './SoftKeyboard';

/** 논리 화면 높이(고정). 화면 안의 px 값은 전부 이 높이를 기준으로 쓴다. */
export const STAGE_H = 720;
/** 논리 화면 폭의 범위: 4:3(960) ~ 약 19.5:9(1560). 뷰포트 비율이 이 범위 안이면 여백 없이 꽉 찬다. */
export const STAGE_MIN_W = 960;
export const STAGE_MAX_W = 1560;

export interface StageSize {
  /** 논리 폭(px, 정수). */
  width: number;
  /** 논리 높이(px) = STAGE_H. */
  height: number;
  /** 논리 px → 실제 px 배율. */
  scale: number;
}

/**
 * 뷰포트(가로 모드)에 맞는 논리 화면 크기. 높이는 720으로 두고 폭을 화면 비율에 맞춘다:
 * `width = clamp(960, 720 × vw/vh, 1560)`, `scale = min(vh/720, vw/width)`.
 * 크기를 알 수 없으면(jsdom 등) 1280×720, 배율 1.
 */
export function stageSize(vw: number, vh: number): StageSize {
  if (!(vw > 0) || !(vh > 0)) return { width: 1280, height: STAGE_H, scale: 1 };
  const width = Math.round(Math.min(STAGE_MAX_W, Math.max(STAGE_MIN_W, (STAGE_H * vw) / vh)));
  return { width, height: STAGE_H, scale: Math.min(vh / STAGE_H, vw / width) };
}

export interface StageFrameProps {
  children: ReactNode;
  /** 여백(비율이 범위를 벗어난 화면) 색. 생략하면 지금 그려진 화면의 배경색을 따라간다. */
  background?: string;
  /** viewport(기본): 창 전체를 덮는다(position: fixed). parent: 부모 상자를 채운다(쇼케이스·미리보기). */
  fit?: 'viewport' | 'parent';
  className?: string;
  /** 화면 키보드(태블릿)를 둔다. 메인 컴퓨터는 실물 키보드만 쓰므로 false. 기본 true. */
  softKeyboard?: boolean;
}

const viewportOf = (el: HTMLElement | null, fit: 'viewport' | 'parent') => {
  if (fit === 'parent' && el) return { vw: el.clientWidth, vh: el.clientHeight };
  return { vw: window.innerWidth, vh: window.innerHeight };
};

/**
 * 해상도에 묶이지 않는 화면 틀. 실제 기기 해상도가 정해지지 않았으므로 고정 캔버스를 쓰지 않는다(가로 모드 전제).
 * - 틀(.stage-frame)은 뷰포트를 꽉 채우고(100vw×100vh, overflow hidden), 안의 논리 캔버스(.stage-frame__canvas)는
 *   높이 720·폭 960~1560(뷰포트 비율)으로 잡아 `scale`만큼 키워 가운데에 놓는다.
 * - 틀 루트에 `--np-screen-w` / `--np-screen-h`를 써 두므로 `.game`·`.mn-screen`·`.np-screen`·`.fx-*`가 그 폭으로 다시 흐른다.
 *   화면 CSS는 폭 1280을 가정하지 말고 이 변수(또는 %·flex)로 배치한다.
 * - 포인터 좌표를 쓰는 조작은 배율이 1이 아니므로 `getBoundingClientRect()` 비율로 환산한다(`rect.width / el.offsetWidth`).
 * - 창 크기가 바뀌면 다시 계산한다(resize·ResizeObserver — 없는 환경에서는 건너뛴다).
 */
export function StageFrame({ children, background, fit = 'viewport', className, softKeyboard = true }: StageFrameProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<StageSize>(() => (typeof window === 'undefined' ? stageSize(0, 0) : stageSize(window.innerWidth, window.innerHeight)));
  const [sampled, setSampled] = useState<string | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const { vw, vh } = viewportOf(root.current, fit);
      const next = stageSize(vw, vh);
      setSize((cur) => (cur.width === next.width && cur.scale === next.scale ? cur : next));
    };
    update();
    const ro = typeof ResizeObserver === 'undefined' || !root.current ? null : new ResizeObserver(update);
    if (ro && root.current) ro.observe(root.current);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [fit]);

  // 여백이 생기는 비율(4:3보다 좁거나 19.5:9보다 넓은 화면)에서만: 지금 화면의 배경색을 읽어 여백에 칠한다.
  const { vw, vh } = typeof window === 'undefined' ? { vw: 0, vh: 0 } : viewportOf(root.current, fit);
  const letterboxed = vw > 0 && vh > 0 && (size.width * size.scale < vw - 1 || size.height * size.scale < vh - 1);
  useLayoutEffect(() => {
    if (background !== undefined || !letterboxed || typeof MutationObserver === 'undefined') {
      setSampled(null);
      return;
    }
    const el = canvas.current;
    if (!el) return;
    let raf = 0;
    const sample = () => {
      raf = 0;
      const target = el.querySelector<HTMLElement>('[data-screen]') ?? (el.firstElementChild as HTMLElement | null);
      const color = target ? window.getComputedStyle(target).backgroundColor : '';
      if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') setSampled(color);
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(sample);
    };
    sample();
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-screen', 'data-variant', 'class'] });
    return () => {
      mo.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [background, letterboxed]);

  const rootStyle = {
    '--np-screen-w': `${size.width}px`,
    // 같은 폭을 단위 없는 수로도 둔다(CSS calc에서 배율을 만들 때 — px ÷ px 나눗셈은 아직 못 쓴다).
    '--np-screen-wn': String(size.width),
    '--np-screen-h': `${size.height}px`,
    '--stage-scale': String(size.scale),
    background: background ?? sampled ?? undefined,
  } as CSSProperties;
  return (
    <div
      ref={root}
      className={`stage-frame${className ? ` ${className}` : ''}`}
      data-testid="stage-frame"
      data-fit={fit}
      data-stage-w={size.width}
      data-stage-scale={size.scale.toFixed(4)}
      style={rootStyle}
    >
      <div ref={canvas} className="stage-frame__canvas" style={{ width: size.width, height: size.height, transform: `translate(-50%, -50%) scale(${size.scale})` }}>
        {/* 태블릿 화면 키보드: 입력칸에 포커스가 들어오면 스테이지 아래에서 올라온다. 메인 컴퓨터는 없음(실물 키보드). */}
        {softKeyboard ? <SoftKeyboardHost>{children}</SoftKeyboardHost> : children}
      </div>
    </div>
  );
}
