import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

export type LeverPos = 'up' | 'mid' | 'down';

export interface LeverSliderProps {
  /** 서버가 알려 준 레버 위치(state `pos`). 손잡이는 이 자리에 선다. */
  position: LeverPos;
  /** 손잡이를 끌어 놓은(또는 방향키) 자리. 트리거만 보내고, 손잡이는 서버 위치가 바뀌면 그 자리로 간다. */
  onMove: (to: LeverPos) => void;
}

const ORDER: LeverPos[] = ['up', 'mid', 'down'];
const LABEL: Record<LeverPos, string> = { up: 'Up', mid: 'Neutral', down: 'Down' };
/** 트랙 높이와 손잡이 높이(px, CSS와 같게). 손잡이 가운데가 설 자리: 위·중립·아래. */
const TRACK_H = 300;
const KNOB_H = 52;
const PAD = 8;
const STOP: Record<LeverPos, number> = { up: PAD + KNOB_H / 2, mid: TRACK_H / 2, down: TRACK_H - PAD - KNOB_H / 2 };
/** 서버가 위치를 바꿔 주지 않으면 이 시간 뒤 원래 자리로. */
const PENDING_MS = 2500;

const nearest = (y: number) => ORDER.reduce((a, b) => (Math.abs(STOP[b] - y) < Math.abs(STOP[a] - y) ? b : a));

/**
 * 레버 수동활성 ON일 때의 화면 레버: 세로 홈을 따라 손잡이를 끌어 올리고 내린다. 놓으면 가까운 자리(위·중립·아래)에 걸린다.
 * 트랙 아무 데나 눌러도 손잡이가 그리로 온다. 키보드는 ↑·↓.
 */
export function LeverSlider({ position, onMove }: LeverSliderProps) {
  const track = useRef<HTMLDivElement>(null);
  const [dragY, setDragY] = useState<number | null>(null);
  const [pending, setPending] = useState<LeverPos | null>(null);
  useEffect(() => setPending(null), [position]);
  useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => setPending(null), PENDING_MS);
    return () => window.clearTimeout(t);
  }, [pending]);
  const shown = pending ?? position;
  const y = dragY ?? STOP[shown];

  const send = (to: LeverPos) => {
    if (to === shown) return;
    setPending(to);
    onMove(to);
  };
  const toY = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    // 화면 틀이 배율로 줄어 있을 수 있어 트랙의 실제 높이로 나눈다.
    const ty = ((e.clientY - r.top) / r.height) * TRACK_H;
    return Math.max(STOP.up, Math.min(STOP.down, ty));
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragY(toY(e));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (dragY !== null) setDragY(toY(e));
  };
  const up = () => {
    if (dragY === null) return;
    const to = nearest(dragY);
    setDragY(null);
    send(to);
  };
  const key = (e: KeyboardEvent) => {
    const i = ORDER.indexOf(shown) + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0);
    if (i === ORDER.indexOf(shown) || i < 0 || i >= ORDER.length) return;
    e.preventDefault();
    send(ORDER[i]);
  };

  return (
    <div className="lever-slider" data-testid="lever-slider" data-position={shown}>
      <div className="lever-slider__track" ref={track} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="lever-slider__groove" aria-hidden="true" />
        {ORDER.map((p) => (
          <span key={p} className="lever-slider__tick" style={{ top: STOP[p] }} aria-hidden="true" />
        ))}
        <div
          className="lever-slider__knob"
          data-dragging={dragY !== null || undefined}
          style={{ top: y - KNOB_H / 2 }}
          role="slider"
          tabIndex={0}
          aria-label="Lever handle"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={ORDER.indexOf(shown)}
          aria-valuetext={LABEL[shown]}
          onKeyDown={key}
        >
          <span className="lever-slider__grip" aria-hidden="true" />
        </div>
      </div>
      <ul className="lever-slider__labels" aria-hidden="true">
        {ORDER.map((p) => (
          <li key={p} data-pos={p} data-on={p === shown} style={{ top: STOP[p] }}>
            {LABEL[p]}
          </li>
        ))}
      </ul>
    </div>
  );
}
