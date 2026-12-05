/**
 * 임시 그림(TEMP). 실제 아트가 나오면 각 컴포넌트를 <img src=…>로 바꾼다 — 위치는 TODO.txt 참고.
 * 색은 currentColor라 감싼 요소의 color를 따른다.
 */
/** 『행성·탈출』 로고(최종, components/ui/Logo.tsx). 기존 호출부를 위해 같은 이름으로 다시 낸다. */
export { Logo } from '../ui/Logo';

/** TEMP 릴리 로그인 배경 — 문제 7의 글자판(원형으로 쓰인 글자, 가운데 삼각형과 L·I·Y). 실제 문제지 그림으로 교체. */
export function LilyBoard({ size = 620 }: { size?: number }) {
  const letters = 'ABCDEFGHIJKMNOPQRSTUVWXZ'.split('');
  return (
    <svg data-testid="lily-board" data-temp-asset="lily-board" width={size} height={size} viewBox="-160 -160 320 320" aria-label="Letter board" role="img">
      <circle r="150" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle r="118" fill="none" stroke="currentColor" strokeWidth="1" />
      {letters.map((ch, i) => {
        const a = (i / letters.length) * Math.PI * 2 - Math.PI / 2;
        return (
          <text key={ch} x={Math.cos(a) * 134} y={Math.sin(a) * 134 + 6} textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor" fontFamily="var(--np-font-mono)">
            {ch}
          </text>
        );
      })}
      <polygon points="0,-70 61,35 -61,35" fill="none" stroke="currentColor" strokeWidth="3" />
      {[
        ['L', 0, -84],
        ['I', 74, 48],
        ['Y', -74, 48],
      ].map(([ch, x, y]) => (
        <text key={ch as string} x={x as number} y={(y as number) + 7} textAnchor="middle" fontSize="22" fontWeight="800" fill="currentColor">
          {ch}
        </text>
      ))}
    </svg>
  );
}

