import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { boxCount } from '../../game/triggers';
import { COLOR_BOXES, PERSON_COLOR, type Person } from '../../game/types';
import { AccessDeniedAlert } from '../fx/AccessDenied';
import { toLatin } from '../ui/CodeBoxes';
import { HintCodeSlot } from '../ui/HintCode';
import { useLatinInput } from '../ui/useLatinInput';
import { EntryLogo, GoGlyph, TimerLine, XGlyph, questionLine, useShake } from './mainParts';
import { VERIFY_SECONDS, VERIFY_ALERT_MS } from '../../game/defaults';
export { VERIFY_SECONDS, VERIFY_ALERT_MS };


export interface VerifyScreenProps {
  person: Person;
  question: string;
  /** 정답 글자 수(lily 5·alex 3·ophelia 3·noah 4), 에바는 다섯 색 칸('alone'). */
  boxes: number | 'alone';
  seconds?: number;
  paused?: boolean;
  /** 제출하거나 0초가 되면 한 번. 무엇을 넣어도 오답이다(플레이어는 답을 알 수 없다). */
  onFail?: () => void;
  /** 디버그 모드: **넘기기** 버튼(기다리지 않고 바로 실패 처리 — 이 화면은 설계상 항상 실패한다). */
  debug?: boolean;
  /** 경고판(ACCESS DENIED)을 서버가 켠다(fx verify-alert). 주지 않으면 실패 `VERIFY_ALERT_MS` 뒤 저절로 뜬다(쇼케이스·단독 사용). */
  alert?: boolean;
  children?: ReactNode;
}

/**
 * 프롤로그 본인 확인(§4.2, main.verify{person}, 디자인 PDF p4). 남색 바탕, 회색 로고, "본인 확인 질문" + 질문(lines.md 1-03 — 머리 "질문: "은 뗀다),
 * 넓은 둥근 입력칸, 그 아래 "제한 시간 | 10" 카운트다운. 에바는 입력칸 대신 다섯 색 칸(빨강·보라·노랑·초록·파랑).
 * 제출(엔터·화살표)하거나 0초가 되면 입력을 잠그고 빨간 테두리·흔들림·X → `onFail`(→ `main:verify-failed:<person>`). "틀렸습니다"는 서버 대사가 맡는다.
 * 정답 칸 수는 화면에 쓰지 않는다(스크린리더용 글자만 — `verify-boxes`).
 */
export function VerifyScreen({ person, question, boxes, seconds = VERIFY_SECONDS, paused = false, onFail, debug = false, alert: alertProp, children }: VerifyScreenProps) {
  const [left, setLeft] = useState(seconds);
  const [value, setValue] = useState('');
  const [failed, setFailed] = useState(false);
  const failedRef = useRef(false);
  const fail = () => {
    if (failedRef.current) return;
    failedRef.current = true;
    setFailed(true);
    onFail?.();
  };
  useEffect(() => {
    if (failed || paused) return;
    if (left <= 0) {
      fail();
      return;
    }
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, failed, paused]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!paused) fail();
  };
  // 실패 뒤 "틀렸습니다 … 입니다." 대사가 지나가면 경고 화면(FX_MS가 아니라 대사 길이에 맞춘 값 — 어긋나면 VERIFY_ALERT_MS 조정).
  const [alertTimer, setAlert] = useState(false);
  const alert = alertProp ?? alertTimer;
  useEffect(() => {
    if (!failed || alertProp !== undefined) return;
    const t = window.setTimeout(() => setAlert(true), VERIFY_ALERT_MS);
    return () => window.clearTimeout(t);
  }, [failed, alertProp]);
  const shake = useShake(failed);
  const latin = useLatinInput(value, (raw) => setValue(toLatin(raw))); // 한글 자판으로 쳐도 한 글자씩 영문으로
  const n = boxCount(boxes);
  const go = (
    <button type="submit" className={`mm-go${failed ? ' mm-go__x' : ''}`} aria-label="Submit" disabled={failed || paused}>
      {failed ? <XGlyph testId="verify-x" /> : <GoGlyph />}
    </button>
  );
  return (
    <section className="mm-screen mm-entry" data-screen="verify" data-person={person} data-failed={failed || undefined}>
      <EntryLogo />
      <div className="mm-prompt">
        <h1 className="mm-prompt__question">{questionLine(question)}</h1>
      </div>
      {boxes === 'alone' ? (
        // 다섯 색 칸: 칸 위에 겹친 투명 입력 하나가 글자를 받고, 칸은 그 글자를 하나씩 보여 준다.
        <form className="mm-boxes" data-state={failed ? 'wrong' : undefined} data-shake={failed ? shake : undefined} onSubmit={submit}>
          <div className="mm-boxes__cells" aria-label="Color slots">
            {COLOR_BOXES.map((p, i) => (
              <span key={p} className="mm-box" data-box={p} data-active={!failed && i === Math.min(value.length, n - 1) ? 'true' : undefined} style={{ '--box': PERSON_COLOR[p] } as CSSProperties} aria-hidden="true">
                {value[i] ?? ''}
              </span>
            ))}
            <input
              className="mm-boxes__input"
              aria-label="Answer"
              {...latin}
              maxLength={n}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={failed || paused}
              autoFocus
            />
          </div>
          {go}
        </form>
      ) : (
        <form className="mm-field" data-state={failed ? 'wrong' : undefined} data-shake={failed ? shake : undefined} onSubmit={submit}>
          <input
            className="mm-field__input"
            aria-label="Answer"
            placeholder="(TYPE)"
            {...latin}
            maxLength={n}
            autoComplete="off"
            spellCheck={false}
            disabled={failed || paused}
            autoFocus
          />
          {go}
        </form>
      )}
      <span className="np-sr-only" data-testid="verify-boxes">
        ({n} letters)
      </span>
      <TimerLine left={left} total={seconds} testId="verify-timer" running={!failed && !paused} hideAtZero />
      {debug && !failed && (
        <div className="mn-debug mm-debug" aria-label="테스트 버튼">
          <button type="button" className="mn-btn" disabled={paused} onClick={fail}>
            넘기기
          </button>
        </div>
      )}
      {alert && (
        // 본인 확인 실패 경고(경보음과 함께): 서버 대사 "본인 확인에 실패했습니다. … 안전 모드를 가동합니다."가 흐르는 동안 떠 있다.
        // 붉은 비네트·주사선·테두리 경고판(깜박이지 않는다). 안전 모드 링으로 넘어갈 때는 GameApp의 SafeModeTransition이 이 판을 접는다.
        <AccessDeniedAlert />
      )}
      {/* 힌트 코드(문제 1 SELF): 이름 입력과 같은 화면 우하단. */}
      <HintCodeSlot name="verify" />
      {children}
    </section>
  );
}
