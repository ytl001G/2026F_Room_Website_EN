import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { VERIFY, boxCount } from '../../game/triggers';
import type { Person } from '../../game/types';
import { EntryLogo, questionLine, useShake } from './mainParts';
import { AUTO_X_MS, AUTO_X_FILL, WRONG_BACK_MS, NO_INPUT_MS } from '../../game/defaults';
export { AUTO_X_MS, AUTO_X_FILL, WRONG_BACK_MS, NO_INPUT_MS };


export interface IdentityCheckScreenProps {
  person: Person;
  /** auto-wrong: 알렉스·노아(저절로 X 입력 → 틀렸습니다) / no-input: 오펠리아·릴리(아무것도 입력되지 않음) */
  branch: 'auto-wrong' | 'no-input';
  paused?: boolean;
  onBack?: () => void;
  /** auto-wrong: X가 칸을 다 채워 "틀렸습니다."가 뜨는 순간 한 번(GameApp → `main:project-wrong:<인물>` — "틀렸습니다" 음성). */
  onAutoWrong?: () => void;
  /** 디버그 모드: **넘기기** 버튼(기다리지 않고 바로 이름 입력으로 돌아간다). */
  debug?: boolean;
  children?: ReactNode;
}

/**
 * 전환부 다른 이름의 확인 화면(§4.3, 클라이언트 전용 — 인사·질문 음성은 GameApp이 보낸 `main:project-intro:<인물>`로 서버가 낸다). 정답은 보여 주지 않는다.
 * 모양은 프롤로그 본인 확인(VerifyScreen, PDF p4)과 같다: "본인 확인 질문" + 질문 + 입력칸. 타이머·엔터 버튼은 없다(입력을 받지 않는 화면).
 * - auto-wrong: 입력을 받지 않고 AUTO_X_MS 간격으로 'X'가 입력칸을 넘쳐 앞 글자가 가려질 때까지 찍힌 뒤 제출 → 입력칸이 빨갛게 흔들리고 "틀렸습니다." + `onAutoWrong` → WRONG_BACK_MS 뒤 `onBack`.
 * - no-input: 키를 눌러도 아무것도 찍히지 않는다. 화면(커서 포함)이 천천히 흐려지며 인물색으로 물든다 → NO_INPUT_MS 뒤 `onBack`. BGM은 건드리지 않는다.
 * `paused`(대사 재생 중)면 X 찍기·카운트다운·돌아가기가 멈춘다.
 */
export function IdentityCheckScreen({ person, branch, paused = false, onBack, onAutoWrong, debug = false, children }: IdentityCheckScreenProps) {
  const { question, boxes } = VERIFY[person];
  const n = boxCount(boxes);
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  // 칸을 넘쳐도 계속 찍는다: 늘 마지막 글자가 보이게 끝으로 민다(앞의 X는 왼쪽으로 밀려 가려진다).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [typed]);
  const wrong = branch === 'auto-wrong' && typed.length >= AUTO_X_FILL;
  const wrongSent = useRef(false);
  const autoWrongRef = useRef(onAutoWrong);
  autoWrongRef.current = onAutoWrong;
  useEffect(() => {
    if (!wrong || wrongSent.current) return;
    wrongSent.current = true;
    autoWrongRef.current?.();
  }, [wrong]);
  useEffect(() => {
    if (paused) return;
    if (branch === 'no-input') {
      const t = window.setTimeout(() => onBack?.(), NO_INPUT_MS);
      return () => window.clearTimeout(t);
    }
    if (wrong) {
      const t = window.setTimeout(() => onBack?.(), WRONG_BACK_MS);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setTyped((s) => s + 'X'), AUTO_X_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch, typed, wrong, paused]);
  const shake = useShake(wrong);
  return (
    <section className="mm-screen mm-entry" data-screen="identity-check" data-person={person} data-branch={branch} data-blur={branch === 'no-input' || undefined}>
      <div className="mm-blurwrap">
        <EntryLogo />
        <div className="mm-prompt">
          <h1 className="mm-prompt__question">{questionLine(question)}</h1>
        </div>
        <div className="mm-field" data-state={wrong ? 'wrong' : undefined} data-shake={wrong ? shake : undefined}>
          <input className="mm-field__input" aria-label="Answer" ref={inputRef} placeholder={branch === 'no-input' ? '' : '(TYPE)'} value={typed} readOnly data-boxes={n} autoFocus />
        </div>
        {wrong && (
          <p className="mm-below mm-below--error" data-testid="identity-wrong" role="alert">
            Incorrect.
          </p>
        )}
        {/* no-input: 입력칸 글자 시작 자리에서 깜박이는 커서 — 화면과 함께 흐려진다. */}
        {branch === 'no-input' && <span className="mm-caret" data-testid="identity-caret" aria-hidden="true" />}
      </div>
      {/* no-input: 인물색(오펠리아 노랑·릴리 보라)으로 천천히 물든다. */}
      {branch === 'no-input' && <div className="mm-blurtint" aria-hidden="true" />}
      {debug && (
        <div className="mn-debug mm-debug" aria-label="테스트 버튼">
          <button type="button" className="mn-btn" onClick={() => onBack?.()}>
            넘기기
          </button>
        </div>
      )}
      {children}
    </section>
  );
}
