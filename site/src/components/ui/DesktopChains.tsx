import { useEffect, useMemo, useRef } from 'react';
import { Chain, radialLines, scatterLines } from './Chain';
import { attachRopes } from './ropes';

const W = 1280;
const H = 720;

/**
 * 노아 추가 잠금: 알렉스 바탕화면(폴더·파일 전체 페이지)을 초록 사슬로 묶고 검은 반투명으로 덮어 누를 수 없음을 보여 준다.
 * 사슬 줄은 마운트마다 무작위(대칭 아님). 손가락이 지나가면 밧줄이 밀렸다가 출렁이며 다시 팽팽해진다(ropes.ts). 문서 창(.mn-overlay)이 위에 열려 있으면 그 창이 위.
 */
export function DesktopChains({ radial = false }: { /** 화면 가운데(창 자리)에서 사방으로 뻗는다 — 노아 메모. 아니면 판을 얼기설기 가로지른다(알렉스 바탕화면). */ radial?: boolean } = {}) {
  const lines = useMemo(() => (radial ? radialLines(W, H, 10) : scatterLines(W, H, 11)), [radial]);
  const svg = useRef<SVGSVGElement>(null);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => attachRopes(svg.current!, host.current!, { sway: radial }), [radial]);
  return (
    <div className="desk-chains" data-testid="desktop-chains" data-radial={radial || undefined} aria-hidden="true" ref={host}>
      <svg ref={svg} className="mm-noah-lock" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Chain id="noah" tether lines={lines} away={{ x: 0, y: 1 }} broken={false} delay={0} />
      </svg>
    </div>
  );
}
