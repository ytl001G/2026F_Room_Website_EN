import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { COLOR_BOXES, PERSON_COLOR, type Person } from '../../game/types';
import { ColorBoxes } from '../ui/ColorBoxes';
import { EntryLogo, GoGlyph, questionLine } from './mainParts';
import { HintCodeSlot } from '../ui/HintCode';
import { VeaBadge } from '../ui/VeaBadge';
import { MORPH_FRAME_MS, DRAG_MIN_PX, COMPLETE_DELAY_MS } from '../../game/defaults';
export { MORPH_FRAME_MS };

/** 칸 옆의 제출 버튼(엔터와 같다). 본인 확인 화면과 같은 화살표 그림만(글자 없음 — 접근성 이름 "입력"). */
function SubmitButton({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="mn-submit" data-testid="alone-submit" aria-label="Enter" disabled={disabled} onClick={onClick}>
      <GoGlyph />
    </button>
  );
}

const EMPTY = COLOR_BOXES.map(() => '');
/** LOVE 장면에서 칸에 미리 채워져 있는 글자(칸 색 순서: 알렉스·릴리·오펠리아·노아·에바). */
const LOVE_LETTERS = ['A', 'L', 'O', 'N', 'E'];
/**
 * V의 변형(15-16 뒤 morph-out: V → VEA → EVA, 15-19 뒤 morph-back: EVA → VEA → V). 프레임마다 글자 V·E·A가 제자리로 미끄러진다.
 * 글자는 늘 세 개가 있고 프레임마다 자리(0·1·2)와 보임만 바뀐다 — CSS transition이 움직임을 만든다.
 */
const MORPHS: Record<string, string[]> = { 'morph-out': ['VEA', 'EVA'], 'morph-back': ['VEA', 'V'] };
/** 단계별 화면 연출 길이(변형은 프레임 수 × MORPH_FRAME_MS). 이 시간이 지나면 onFxDone을 부른다. */
export const LOVE_STEP_MS: Record<string, number> = {
  'v-appear': 900, 'morph-out': (MORPHS['morph-out'].length + 1) * MORPH_FRAME_MS, 'morph-back': (MORPHS['morph-back'].length + 1) * MORPH_FRAME_MS,
  'vanish-a': 900, 'n-gray': 900, 'v-ready': 300, correct: 1400, all: 0,
};
/** V 글자 칸 하나의 폭(em). */
const V_SLOT_EM = 1; // font-cyber의 V·A는 폭이 1em에 가깝다 — 0.78em이면 EVA 글자가 겹친다
/** 단어(V·VEA·EVA)에서 각 글자의 자리. 없으면 숨김. */
const slotOf = (word: string, ch: 'V' | 'E' | 'A') => {
  const i = word.indexOf(ch);
  return i < 0 ? null : i;
};

export interface AloneScreenProps {
  /** 승인 전 미리보기: LOVE 장면의 주황 V를 글자가 아니라 좌상단 비아 로고(VeaBadge)로 보여 준다(변형은 로고 안 글씨, 드래그도 로고 — 끄는 동안 크기는 그대로). */
  logoV?: boolean;
  /** 지금 대사를 치는 인물(메인 자막의 `sp-<인물>`). 그 인물의 글자(A 알렉스·L 릴리·O 오펠리아·N 노아·E 에바)가 대사 동안 흔들린다. */
  speaker?: Person | null;
  /** logoV일 때 로고의 파장(비아가 말하는 중). */
  veaSpeaking?: boolean;
  /** alone: 전환부(정답 ALONE). love: 클라이맥스(ALONE은 오답, LOVE 완성). */
  mode: 'alone' | 'love';
  /** love 모드에서 서버가 알려 주는 진행 단계: 'start' → ALONE 제출 후 'v-available'. */
  stage?: string;
  /**
   * alone 모드: 정답이면 true, 오답이면 false를 돌려준다. false면 화면이 "틀렸습니다."를 띄우고 칸을 비운다.
   * love 모드: 미리 채운 ALONE을 엔터로 제출할 때 호출(반환값 없음).
   */
  onSubmit?: (answer: string) => boolean | void;
  onLoveComplete?: () => void;
  /** LOVE가 완성되고(stage `love-ready`) 한 번 호출 → `main:love-submit`. 이 화면에서 V를 넣었으면 love-ready가 오자마자 저절로, 아니면(새로고침·건너뛰기) 엔터·입력 버튼으로. 이어서 서버가 fx `love-letters:correct`("정답입니다.")를 보낸다. */
  onLoveSubmit?: () => void;
  /**
   * 서버가 대사 줄 사이에 보내는 단계별 글자 연출(fx `love-letters:<step>`): v-appear → morph-out → morph-back → vanish-a → n-gray → v-ready.
   * 단계는 쌓인다(앞 단계의 결과가 남는다). 건너뛰기 폴백 `love-letters`는 'all'(끝난 모습을 한 번에).
   */
  fxStep?: string | null;
  /** 각 단계의 화면 연출이 끝났을 때 한 번 호출(GameApp이 서버 fx ack로 쓴다). */
  onFxDone?: () => void;
  /** fx lock-input 뒤: 입력 차단(빨강). */
  inputLocked?: boolean;
  /** 디버그 모드: alone은 **ALONE 정답 처리**, love는 **LOVE 완성** 버튼을 보인다(플레이 화면에는 없다). */
  debug?: boolean;
  children?: ReactNode;
}

/** 글자 연출 단계 설명(화면에 보이지 않는 확인용 문구). N은 사라지지 않는다 — 회색이 될 뿐이고, 그 자리에 V를 넣는다. */
const LOVE_STEP: Record<string, string> = {
  'v-appear': '주황색 V가 나타난다',
  'morph-out': 'V → VEA → EVA',
  'morph-back': 'EVA → VEA → V',
  'vanish-a': 'A가 사라지고 LONE이 남는다',
  'n-gray': 'N이 회색으로, 그 아래 밑줄이 주황색으로 바뀐다',
  'v-ready': 'V가 드래그 가능해진다',
  correct: '짧은 멈춤("정답입니다." 글자는 띄우지 않는다)',
  all: 'LONE + 회색 N(밑줄 주황) + 드래그 가능한 V',
};

/**
 * (릴리) ALONE 입력 — 알렉스 빨강·릴리 보라·오펠리아 노랑·노아 초록·에바 파랑 순서의 글자 칸 5개.
 * alone: 칸에 직접 입력하고 엔터 또는 옆의 **입력** 버튼으로 제출(제한 시간 없음). 오답이면 "틀렸습니다." 뒤 칸을 비우고 다시 입력한다.
 * love: 칸에 ALONE이 미리 채워져 있고 엔터 또는 **입력** 버튼이 그 ALONE을 제출한다(→ 오답, 설계대로) → 서버 fx lock-input(빨강·"틀렸습니다.") —
 *   입력 차단(inputLocked)·V 단계(v-available)에서는 버튼이 꺼진다 →
 *   서버 fx love-letters:*(주황 V 등장 → V가 VEA로 펼쳐졌다 EVA로 → 다시 VEA를 거쳐 V → A 소멸 → N 회색 → V 드래그 가능).
 *   단계는 누적되고, 각 단계가 끝나면 onFxDone(모르는 단계는 바로 — 서버 시퀀스가 기다리지 않도록).
 *   stage가 v-available이 되면 주황 V를 N 자리로 끌어 놓거나(터치 폴백: V 탭 → N 탭) LOVE가 완성된다. 다른 글자 위에 놓으면 되돌아간다.
 *   화면 틀(StageFrame)이 배율을 걸므로 끌기 이동량은 배율로 나눠 쓴다.
 */
export function AloneScreen({ speaker = null, logoV = false, veaSpeaking = false, mode, stage, onSubmit, onLoveComplete, onLoveSubmit, fxStep = null, onFxDone, inputLocked = false, debug = false, children }: AloneScreenProps) {
  const clues = COLOR_BOXES;
  const [letters, setLetters] = useState<string[]>(EMPTY);
  const [wrong, setWrong] = useState(false);
  /** 오답 뒤 칸을 새로 그려 첫 칸에 포커스를 되돌리기 위한 번호. */
  const [attempt, setAttempt] = useState(0);
  // LOVE 연출: 지금까지 받은 단계(누적)와 V 글자(변형 중 바뀐다).
  const [done, setDone] = useState<string[]>([]);
  const [vText, setVText] = useState('V');
  // LOVE 조작: V가 N 자리에 들어갔는가, 탭으로 V를 골랐는가, 끌고 있는 위치.
  const [placed, setPlaced] = useState(false);
  const [held, setHeld] = useState(false);
  /** love-ready에서 엔터를 이미 눌렀는가("정답입니다."가 뜨기까지 다시 보내지 않는다). */
  const [submittedLove, setSubmittedLove] = useState(false);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const dragStart = useRef<{ x: number; y: number; scale: number } | null>(null);
  const justDragged = useRef(false);
  const completed = useRef(false);
  // 전환부 ALONE 정답: 레버 화면으로 넘어가기 전(시스템 "본인 확인이 완료되었습니다…" 동안) 확인 문구와 진행 막대를 띄운다(2026-11-15).
  const [accepted, setAccepted] = useState(false);
  const completeTimer = useRef<number | null>(null);
  const loveRef = useRef<HTMLDivElement>(null);
  const fxDoneRef = useRef(onFxDone);
  fxDoneRef.current = onFxDone;

  const submitAlone = () => {
    if (accepted) return;
    const ok = onSubmit?.(letters.join(''));
    if (ok === true) setAccepted(true);
    if (ok === false) {
      setWrong(true);
      setLetters(EMPTY);
      setAttempt((n) => n + 1);
    }
  };
  const submitLove = () => {
    if (stage === 'love-ready') {
      // LOVE가 완성된 뒤 엔터(입력): "정답입니다."는 서버 fx로 뜬다. 한 번만 보낸다.
      if (inputLocked || submittedLove) return;
      setSubmittedLove(true);
      onLoveSubmit?.();
      return;
    }
    if (inputLocked || stage === 'v-available') return;
    onSubmit?.('ALONE');
  };

  // 서버가 단계를 보낼 때마다: 누적 → 화면 연출 → 끝나면 ack. 단계가 바뀌면 앞 연출의 타이머는 정리한다.
  useEffect(() => {
    if (!fxStep) {
      setDone([]);
      setVText('V');
      return;
    }
    setDone((d) => (fxStep === 'all' ? ['all'] : d.includes(fxStep) ? d : [...d, fxStep]));
    const timers: number[] = [];
    const frames = MORPHS[fxStep];
    if (frames) {
      // 변형: 시작 모양(morph-out은 V, morph-back은 EVA)에서 프레임마다 글자가 자리를 옮긴다.
      setVText(fxStep === 'morph-out' ? 'V' : 'EVA');
      frames.forEach((word, i) => timers.push(window.setTimeout(() => setVText(word), (i + 1) * MORPH_FRAME_MS)));
    } else setVText('V');
    timers.push(window.setTimeout(() => fxDoneRef.current?.(), LOVE_STEP_MS[fxStep] ?? 0));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [fxStep]);

  // V를 넣어 LOVE를 완성했으면 엔터를 기다리지 않는다(2026-11-15): 서버가 love-ready(비아의 "그래, 그거야." 뒤)를 알리는 즉시 제출한다.
  // 넣은 V는 늘 정답이다. 새로고침·건너뛰기로 love-ready에 온 화면(placed 아님)은 예전처럼 엔터로 낸다. 중복은 submittedLove가 막는다.
  useEffect(() => {
    if (placed && stage === 'love-ready') submitLove();
  }, [placed, stage, inputLocked]); // eslint-disable-line react-hooks/exhaustive-deps

  // LOVE 시작 화면은 칸에 포커스를 두어 바로 엔터를 받는다.
  useEffect(() => {
    if (mode === 'love' && stage !== 'v-available') loveRef.current?.focus();
  }, [mode, stage]);
  // 칸 밖을 눌러 포커스가 빠져도 엔터는 받는다(2026-11-15 실전: 미리 채운 ALONE을 다시 엔터로 내지 못했다). 칸에 포커스가 있으면 칸의 onKeyDown이 맡는다.
  const loveKey = useRef<(e: KeyboardEvent) => void>(() => {});
  loveKey.current = (e) => {
    if (e.key !== 'Enter' || e.target === loveRef.current) return;
    e.preventDefault();
    if (interactive && held) place();
    else submitLove();
  };
  useEffect(() => {
    if (mode !== 'love') return;
    const on = (e: KeyboardEvent) => loveKey.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [mode]);
  // 완성 뒤 빛나는 동안의 타이머는 화면을 떠나면 정리한다.
  useEffect(
    () => () => {
      if (completeTimer.current !== null) window.clearTimeout(completeTimer.current);
    },
    [],
  );

  /** 그 단계의 결과가 화면에 반영되어 있는가. v-available(durable state)이면 전부 끝난 상태다. */
  const has = (step: string) => stage === 'v-available' || stage === 'love-ready' || done.includes('all') || done.includes(step);
  /** V를 만질 수 있는가: durable state(v-available)가 되었고 아직 넣기 전. */
  const interactive = mode === 'love' && stage === 'v-available' && !placed;
  /** LOVE가 완성되어 빛나는 상태: 방금 넣었거나, 서버가 love-ready(엔터 입력 대기)를 알린다. */
  const lit = placed || stage === 'love-ready';

  const complete = () => {
    if (completed.current) return;
    completed.current = true;
    onLoveComplete?.();
  };
  /** V를 N 자리에 넣는다: 글자가 빛나고, 잠시 뒤 onLoveComplete(한 번). */
  const place = () => {
    if (!interactive) return;
    setPlaced(true);
    setHeld(false);
    setDrag(null);
    completeTimer.current = window.setTimeout(complete, COMPLETE_DELAY_MS);
  };
  /** 지금 화면 좌표(x, y)가 어느 글자 칸 위인가(사라진 칸은 제외, 조금 넉넉하게). */
  const letterAt = (x: number, y: number) => {
    const cells = loveRef.current?.querySelectorAll<HTMLElement>('[data-letter]');
    for (const c of Array.from(cells ?? [])) {
      if (c.dataset.gone === 'true') continue;
      const r = c.getBoundingClientRect();
      if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 12 && y <= r.bottom + 12) return c.dataset.letter ?? null;
    }
    return null;
  };

  const vShown = stage === 'v-available' || done.includes('all') ? 'V' : vText;
  // 주황 V는 첫 단계(v-appear)부터 보인다 — 어느 단계든 받았으면 V가 있다.
  const vVisible = stage === 'v-available' || done.length > 0;

  const vButton = (
            <button
              type="button"
              className={`mn-love__v${logoV ? ' mn-love__v--logo' : ''}`}
              data-testid="love-v"
              data-ready={has('v-ready')}
              data-held={held}
              data-dragging={drag ? true : undefined}
              disabled={!interactive}
              aria-label={interactive ? 'Orange V (drag it onto the N, or tap it and then tap the N slot)' : `Orange ${vShown}`}
              style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
              onPointerDown={(e) => {
                if (!interactive) return;
                // 화면 배율(StageFrame): 실제 px 이동량을 논리 px로 바꿔야 V가 손가락을 따라온다.
                const box = loveRef.current;
                const rect = box?.getBoundingClientRect();
                const scale = box && rect && rect.width > 0 && box.offsetWidth > 0 ? rect.width / box.offsetWidth : 1;
                dragStart.current = { x: e.clientX, y: e.clientY, scale };
                e.currentTarget.setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                const s = dragStart.current;
                if (!s) return;
                setDrag({ dx: (e.clientX - s.x) / s.scale, dy: (e.clientY - s.y) / s.scale });
              }}
              onPointerUp={(e) => {
                const s = dragStart.current;
                dragStart.current = null;
                if (!s) return;
                setDrag(null);
                if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < DRAG_MIN_PX) return; // 탭: onClick이 처리한다
                // 끌기 직후에 따라오는 click은 무시한다(탭으로 오해하지 않도록).
                justDragged.current = true;
                window.setTimeout(() => (justDragged.current = false), 0);
                if (letterAt(e.clientX, e.clientY) === 'N') place(); // 다른 글자·빈 곳이면 V가 제자리로 돌아간다
              }}
              onPointerCancel={() => {
                dragStart.current = null;
                setDrag(null);
              }}
              onClick={() => {
                if (justDragged.current) return;
                if (interactive) setHeld((h) => !h);
              }}
            >
              {/* 글자는 ::before(data-ch)로 그리고, 지금 단어는 보이지 않는 글자로 둔다(스크린 리더·테스트). 폭은 보이는 글자 수만큼. */}
              <span className="np-sr-only">{vShown}</span>
              {logoV ? (
                <VeaBadge speaking={veaSpeaking} word={vShown} />
              ) : (
              <span className="mn-love__word" aria-hidden="true" style={{ '--v-n': vShown.length, '--v-slot': `${V_SLOT_EM}em` } as CSSProperties}>
                {(['V', 'E', 'A'] as const).map((ch) => {
                  const at = slotOf(vShown, ch);
                  return <span key={ch} className="mn-love__vch" data-ch={ch} data-shown={at !== null} style={{ '--v-at': at ?? (ch === 'V' ? 0 : 1) } as CSSProperties} />;
                })}
              </span>
              )}
            </button>
  );

  return (
    <section className="mm-screen mm-entry mm-alone" data-screen="alone" data-mode={mode} data-stage={stage ?? ''} data-fx={fxStep ?? ''} data-locked={inputLocked || undefined}>
      {/* 본인 확인 화면과 같은 틀: 로고 · 질문(머리 "질문:"은 뗀다) · 밑줄 다섯 칸 */}
      <EntryLogo />
      {logoV && vVisible && !lit && vButton}
      <div className="mm-prompt">
        <h1 className="mm-prompt__question">{questionLine("Question: What is Eva's favorite word?")}</h1>
      </div>
      <HintCodeSlot name="alone" />
      {mode === 'alone' ? (
        <>
          <div className="mn-alone-row">
            <ColorBoxes
              key={attempt}
              letters={letters}
              onChange={(l) => {
                setLetters(l);
                setWrong(false);
              }}
              onEnter={submitAlone}
              disabled={accepted}
              autoFocus
            />
            <SubmitButton onClick={submitAlone} />
          </div>
          {accepted && (
            <div className="mm-alone-ok" role="status" data-testid="alone-ok">
              <p className="mm-below mm-below--ok">Input confirmed. Running Project ESCAPE…</p>
              <div className="mm-progress"><span className="mm-progress__bar" /></div>
            </div>
          )}
          {wrong && (
            <p className="mm-below mm-below--error" role="alert" data-testid="alone-wrong">
              Incorrect.
            </p>
          )}
          {debug && (
            <div className="mn-debug" aria-label="테스트 버튼">
              <button type="button" className="mn-btn" onClick={() => onSubmit?.('ALONE')}>
                ALONE 정답 처리
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {/* 미리 채운 ALONE: 엔터나 옆의 입력 버튼으로 제출한다(오답 — 서버가 lock-input을 보낸다). */}
          <div className="mn-alone-row">
          <div
            ref={loveRef}
            className="mn-love"
            role="group"
            aria-label="LOVE slots"
            data-testid="love-letters"
            data-locked={(inputLocked && done.length === 0 && stage !== 'v-available' && !lit) || undefined}
            data-glow={lit || undefined}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.target !== e.currentTarget) return;
              e.preventDefault();
              if (interactive && held) place();
              else submitLove();
            }}
          >
            {LOVE_LETTERS.map((ch, i) => {
              const gone = ch === 'A' && has('vanish-a');
              const isN = ch === 'N';
              const gray = isN && has('n-gray') && !lit;
              return (
                <span
                  key={ch}
                  className="mn-love__cell"
                  data-letter={ch}
                  data-box={clues[i]}
                  data-gone={gone}
                  data-gray={gray}
                  data-placed={isN && lit}
                  data-speaking={(!gone && speaker === clues[i]) || undefined}
                  data-target={isN && interactive && held}
                  aria-hidden={gone || undefined}
                  style={{ '--cell': PERSON_COLOR[clues[i]] } as CSSProperties}
                  onClick={() => {
                    // 탭 폴백: V를 고른 뒤 N을 누르면 들어가고, 다른 글자를 누르면 선택이 풀린다.
                    if (!interactive || !held) return;
                    if (isN) place();
                    else setHeld(false);
                  }}
                >
                  <span className="mn-love__ch">{isN && lit ? 'V' : ch}</span>
                </span>
              );
            })}
            {vVisible && !lit && !logoV && vButton}
          </div>
          <SubmitButton onClick={submitLove} disabled={inputLocked || stage === 'v-available' || submittedLove || (placed && stage !== 'love-ready')} />
          </div>
          {inputLocked && done.length === 0 && (
            <p className="mm-below mm-below--error" role="alert" data-testid="love-wrong">
              Incorrect.
            </p>
          )}
          {/* LOVE 제출 뒤 "정답입니다." 글자는 띄우지 않는다(2026-11-14). fx love-letters:correct는 짧은 멈춤으로만 남는다. */}
          {fxStep && (
                        <p className="mn-text np-sr-only" aria-hidden="true" data-testid="love-fx">
              (글자 연출 단계: {fxStep}{LOVE_STEP[fxStep] ? ` — ${LOVE_STEP[fxStep]}` : ''})
            </p>
          )}
          {debug && (
            <div className="mn-debug" aria-label="테스트 버튼">
              {/* 디버그 버튼: 실제로는 V를 N 자리에 끌어 놓는다(또는 탭·탭). 바로 완성 처리한다. */}
              <button
                type="button"
                className="mn-btn"
                onClick={() => {
                  setPlaced(true);
                  setHeld(false);
                  complete();
                }}
                disabled={stage !== 'v-available'}
              >
                LOVE 완성
              </button>
              <button type="button" className="mn-btn" onClick={submitLove} disabled={stage !== 'love-ready' || submittedLove}>
                LOVE 입력(엔터)
              </button>
            </div>
          )}
        </>
      )}
      {children}
    </section>
  );
}