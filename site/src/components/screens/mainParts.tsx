import { useEffect, useState, type CSSProperties } from 'react';
import { Logo } from '../ui/Logo';

/**
 * 메인 컴퓨터 화면(design/main.css, 디자인 PDF main computer.pdf)이 함께 쓰는 조각들.
 * 아이콘은 선 색이 currentColor라 감싼 요소의 color를 따른다.
 */

/** 메인 데이터베이스 원통(PDF p5~p7). `size`는 높이(px). */
export function DbIcon({ size = 104, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={(size * 140) / 176} height={size} viewBox="0 0 140 176" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="70" cy="32" rx="57" ry="24" />
      <path d="M13 32 V144 A57 24 0 0 0 127 144 V32" />
      <path d="M13 88 A57 24 0 0 0 127 88" />
    </svg>
  );
}

/** 자물쇠(잠긴 보안 파일, PDF p7). `size`는 높이(px). */
export function PadlockIcon({ size = 94, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={(size * 120) / 152} height={size} viewBox="0 0 120 152" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="13" strokeLinejoin="round">
      <path d="M30 66 V44 a30 30 0 0 1 60 0 V66" />
      <rect x="10.5" y="66.5" width="99" height="78" rx="9" />
    </svg>
  );
}

/** 바탕화면 일반 항목: 실행 파일(창 + 프롬프트) / 문서(귀퉁이 접힌 낱장). */
export function FileGlyph({ kind, size = 100 }: { kind: 'exec' | 'doc' | 'folder'; size?: number }) {
  if (kind === 'exec')
    return (
      <svg width={(size * 120) / 100} height={size} viewBox="0 0 120 100" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6" width="108" height="88" rx="10" />
        <path d="M6 28 H114 M28 52 l14 12 -14 12 M54 76 H82" />
      </svg>
    );
  if (kind === 'folder')
    return (
      <svg width={(size * 124) / 100} height={size} viewBox="0 0 124 100" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
        <path d="M6 14 a8 8 0 0 1 8 -8 h30 l10 12 h56 a8 8 0 0 1 8 8 v60 a8 8 0 0 1 -8 8 H14 a8 8 0 0 1 -8 -8 z" />
      </svg>
    );
  return (
    <svg width={(size * 84) / 100} height={size} viewBox="0 0 84 100" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="8" strokeLinejoin="round">
      <path d="M8 10 a6 6 0 0 1 6 -6 h38 l24 24 v58 a6 6 0 0 1 -6 6 H14 a6 6 0 0 1 -6 -6 z M52 4 v24 h24" />
    </svg>
  );
}

/** 입력칸 오른쪽 끝 제출 버튼 그림(엔터 화살표). */
export function GoGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 5 v7 a3 3 0 0 1 -3 3 H5 M9 11 l-4 4 4 4" />
    </svg>
  );
}

/** 실패 표시(빨간 X). */
export function XGlyph({ testId }: { testId?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" data-testid={testId}>
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </svg>
  );
}

/** p3·p4 위쪽의 회색 로고. */
export function EntryLogo() {
  return (
    <div className="mm-entry__logo">
      <Logo size={197} title="" />
    </div>
  );
}

/** 질문 문구: 화면에는 위에 "본인 확인 질문"이 따로 있으므로 음성 문구의 머리 "질문: "을 뗀다. */
export const questionLine = (question: string) => question.replace(/^(?:질문|Question)\s*[:：]\s*/, '');

/**
 * 제한 시간 시계: 입력칸 바로 옆의 파이 모양 시계. 남은 시간만큼의 부채꼴이 12시 방향부터 시계 방향으로 줄어든다(깜박이지 않는다). 3초 이하는 빨갛게.
 * 화면 읽기·테스트용 글자는 "제한 시간 N".
 */
/** `hideAtZero`: 0초가 되면 시계가 서서히 사라진다(맨 처음 본인 확인 질문, 2026-11-14). */
export function TimerLine({ left, total = 10, testId, running = true, hideAtZero = false }: { left: number; total?: number; testId?: string; running?: boolean; hideAtZero?: boolean }) {
  const n = Math.max(left, 0);
  // 부채꼴은 1초 동안 선형으로 줄어든다(CSS transition). 매 초가 시작될 때 '그 초가 끝날 때의 값'((n-1)/total)을 주어,
  // 0초가 되는 순간 정확히 비게 한다(현재 값 n/total을 주면 1초 늦게 따라와 실패가 뜰 때 아직 남아 보인다).
  // 처음 그릴 때는 가득 찬 채로 두었다가 다음 프레임에 줄기 시작한다(첫 transition이 걸리도록).
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setStarted(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const target = running ? Math.max(n - 1, 0) : n;
  const frac = !started ? Math.min(1, n / Math.max(total, 1)) : total > 0 ? Math.min(1, target / total) : 0;
  return (
    <div className="mm-clock" data-testid={testId} data-low={n <= 3 || undefined} data-gone={(hideAtZero && n <= 0) || undefined} aria-hidden={(hideAtZero && n <= 0) || undefined} role="timer" style={{ '--pie': frac } as CSSProperties}>
      <span className="np-sr-only">Time limit {n}</span>
      <span className="mm-clock__n" aria-hidden="true">{n}</span>
    </div>
  );
}

/**
 * 오답 흔들림: `trigger`가 참이 될 때마다(또는 `nonce`가 바뀔 때마다) 'a'/'b'를 번갈아 돌려준다 — 같은 오답이 이어져도 애니메이션이 다시 돈다.
 */
export function useShake(trigger: boolean, nonce = 0): 'a' | 'b' | undefined {
  const [flip, setFlip] = useState<'a' | 'b' | undefined>(undefined);
  useEffect(() => {
    if (!trigger) {
      setFlip(undefined);
      return;
    }
    setFlip((f) => (f === 'a' ? 'b' : 'a'));
  }, [trigger, nonce]);
  return flip;
}
