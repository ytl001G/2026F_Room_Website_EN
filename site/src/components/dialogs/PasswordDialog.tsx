import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { PasswordLayout } from '../../game/content';
import { matches, normalize } from '../../game/triggers';
import { PERSON_COLOR, type Person } from '../../game/types';
import { FX_MS } from '../fx/timing';
import { CodeBoxes, toLatin } from '../ui/CodeBoxes';
import { useLatinInput } from '../ui/useLatinInput';
import { softText } from '../ui/hangul';
import { useSoftKeyboard, useSoftKeyboardAvailable, type SoftKey } from '../ui/SoftKeyboard';
import { playSfx } from '../ui/sfx';
import { MinimalDialog } from './MinimalDialog';
import { PW_CLEAR_MS } from '../../game/defaults';
export { PW_CLEAR_MS };

export type PasswordResult = 'correct' | 'wrong';

/** 글자 칸(CodeBoxes)으로 받는 배치. text는 칸 하나(알렉스 2부 잠금 줄·뇌파 전송 코드). */
const BOX_LAYOUTS: PasswordLayout[] = ['boxes', 'noah-dual', 'lily-badge', 'security-image'];

export interface PasswordFormProps {
  /** 입력창 테마: 그 인물색 / 시스템 회색(뇌파 전송 코드). 지금은 테두리 색·data 속성만. */
  theme?: Person | 'system';
  /** 2부 금고 암호(data-part로만 구분한다 — 화면에 글자로 쓰지 않는다). */
  part?: 1 | 2;
  /** text: 칸 하나 / boxes: 글자 수 칸 / noah-dual: 상단 6칸·가운뎃점·하단 6칸 / lily-badge: 사원증 네모 구멍 칸 / security-image: 보안 절차 단계 그림 + 숫자 4자리 */
  layout?: PasswordLayout;
  prompt?: string;
  image?: { src: string; alt: string };
  /** 칸 수(글자 칸 배치). 없으면 정답 글자 수(노아 이중 칸은 한 줄의 글자 수). */
  maxLength?: number;
  numeric?: boolean;
  /** 정답(노아 이중 칸은 `상단·하단`으로 합친 값). */
  answer: string;
  onResult?: (result: PasswordResult) => void;
  /** 디버그 모드: **정답 처리** 버튼을 보인다(기본은 숨김 — GameApp이 디버그 스토어 값을 넘긴다). */
  debug?: boolean;
  /** 정답 뒤 잠금 해제 연출 길이. 이 뒤에 `onResult`를 부른다. 0이면 바로 부른다(테스트). */
  successMs?: number;
  /** 입력을 받지 않는다(대사 재생 중 등). */
  disabled?: boolean;
  /** 첫 칸에 바로 포커스를 둔다(로그인 화면·암호 입력창). */
  autoFocus?: boolean;
  /** 정답을 맞힌 순간(잠금 해제 연출 시작, `onResult`보다 먼저). 로그인 화면이 제목을 "입력 완료"로 바꾼다. */
  onSolved?: () => void;
}

/** 글자 칸 배치의 칸 수: maxLength, 없으면 정답 글자 수. */
const boxCount = (answer: string, maxLength?: number) => maxLength ?? Math.max(1, normalize(answer).length);

/**
 * 암호 입력 폼(PasswordDialog·로그인 화면·TransmitScreen 코드 단계 공용). 검증은 여기서 한다(`matches`).
 * 정답 → 입력칸이 열림 색으로 바뀌고 자물쇠가 풀린 뒤(`successMs`) `onResult('correct')`,
 * 오답 → 빨간 테두리·흔들림 + "틀렸습니다." + `onResult('wrong')`(통계용).
 * 글자 칸 배치(boxes·lily-badge·noah-dual·security-image)는 CodeBoxes로 받고, 칸이 다 차야 Enter·입력이 먹으며, 오답이면 흔들린 뒤 칸을 비운다.
 * 칸 하나(text)도 오답이면 흔들린 뒤 입력을 비운다. 노아 이중 칸은 둘 다 맞아야 정답(두 칸을 `·`로 합쳐 비교). 오답음은 서버 sfx가 맡는다.
 */
export function PasswordForm({ theme = 'system', part = 1, layout = 'text', prompt, image, maxLength, numeric = false, answer, onResult, debug = false, successMs = FX_MS.pwUnlock, disabled = false, autoFocus = false, onSolved }: PasswordFormProps) {
  const [value, setValue] = useState('');
  const [top, setTop] = useState('');
  const [bottom, setBottom] = useState('');
  const [status, setStatus] = useState<'wrong' | 'ok' | null>(null);
  // 오답마다 흔들림을 다시 재생하려고 번갈아 쓰는 번호.
  const [shake, setShake] = useState(0);
  // 칸 배치: 오답 직후 칸이 빨갛게 남아 있는 동안(비우기 전).
  const [flash, setFlash] = useState(false);
  const [imageBroken, setImageBroken] = useState(false);
  const okTimer = useRef<number | null>(null);
  const clearTimer = useRef<number | null>(null);
  const firstInput = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const secondInput = useRef<HTMLInputElement | null>(null);
  useEffect(
    () => () => {
      if (okTimer.current !== null) window.clearTimeout(okTimer.current);
      if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    },
    [],
  );
  const boxed = BOX_LAYOUTS.includes(layout);
  const dual = layout === 'noah-dual';
  const [answerTop = '', answerBottom = ''] = dual ? answer.split('·') : [answer];
  const cells = dual ? boxCount(answerTop, maxLength) : boxCount(answer, maxLength);
  const cellsBottom = dual ? boxCount(answerBottom, maxLength) : 0;
  const full = dual ? top.length >= cells && bottom.length >= cellsBottom : value.length >= cells;
  const color = theme === 'system' ? 'var(--np-ink-3)' : PERSON_COLOR[theme];
  const solved = status === 'ok';
  const cancelClear = () => {
    if (clearTimer.current === null) return;
    window.clearTimeout(clearTimer.current);
    clearTimer.current = null;
  };
  const wrong = () => {
    playSfx('wrong'); // 오답음은 기기가 바로 낸다(서버 <room>:wrong은 기록만)
    setStatus('wrong');
    setShake((n) => n + 1);
    onResult?.('wrong');
    // 흔들림이 끝나면 입력을 비우고 첫 칸(칸 하나면 그 칸)으로 돌아간다 — 칸 배치든 칸 하나든 같다(2026-11-14). 그 전에 다시 입력하면(테스트·빠른 수정) 비우지 않는다.
    setFlash(true);
    cancelClear();
    clearTimer.current = window.setTimeout(() => {
      clearTimer.current = null;
      setFlash(false);
      setValue('');
      setTop('');
      setBottom('');
      (firstInput.current ?? formRef.current?.querySelector<HTMLInputElement>('input'))?.focus({ preventScroll: true });
    }, PW_CLEAR_MS);
  };
  /** 정답: 잠금 해제 연출 뒤 결과를 넘긴다. */
  const succeed = () => {
    cancelClear();
    setFlash(false);
    onSolved?.();
    if (successMs <= 0) {
      onResult?.('correct');
      return;
    }
    setStatus('ok');
    okTimer.current = window.setTimeout(() => {
      okTimer.current = null;
      onResult?.('correct');
    }, successMs);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (solved || disabled) return;
    if (status === 'wrong') return; // 오답 표시 중: 같은 답을 거듭 내지 않는다(고쳐 입력하면 edit가 풀어 준다)
    if (boxed && !full) return; // 칸이 다 차야 제출한다
    const v = dual ? `${top}·${bottom}` : value;
    if (!normalize(dual ? top + bottom : value)) return; // 빈 입력은 무시
    if (matches(v, answer)) succeed();
    else wrong();
  };
  /** 입력이 바뀌면 오답 표시를 걷고 예약된 비우기를 취소한다. */
  const edit = (set: (s: string) => void) => (s: string) => {
    cancelClear();
    setFlash(false);
    set(s);
    setStatus(null);
  };
  const boxStatus = solved ? 'ok' : flash ? 'wrong' : null;
  const boxes = (label: string, v: string, set: (s: string) => void, n: number, extra: Partial<Parameters<typeof CodeBoxes>[0]> = {}) => (
    <CodeBoxes label={label} length={n} value={v} onChange={edit(set)} numeric={numeric} status={boxStatus} readOnly={solved || disabled} locked={flash} {...extra} />
  );
  const input = (label: string, v: string, set: (s: string) => void, len?: number) => (
    <PlainInput label={label} value={v} maxLength={len} numeric={numeric} latin={!numeric && !/[ㄱ-ㅣ가-힣]/.test(answer)} digits={/d/.test(answer)} readOnly={solved || disabled} autoFocus={autoFocus} color={color} submitLocked={status === 'wrong'}
      onChange={(next) => edit(set)(numeric ? next.replace(/\D/g, '') : next)} />
  );
  const keyboard = useSoftKeyboardAvailable();
  return (
    <div
      className="mn-pw"
      data-testid="password-form"
      data-theme={theme}
      data-part={part}
      data-layout={layout}
      data-boxed={boxed || undefined}
      data-status={status ?? undefined}
      data-shake={shake % 2 ? 'a' : 'b'}
      style={{ display: 'flex', flexDirection: 'column', gap: 12, '--pw-accent': color } as CSSProperties}
    >
      {prompt && (
        <p className="mn-text" data-testid="password-prompt">
          {prompt}
        </p>
      )}
      {layout === 'security-image' && (
        // 보안 절차 단계 그림: 파일이 있으면 그림을, 없거나 읽지 못하면 눈에 띄지 않는 틀만 둔다.
        <div className="mn-pw__image" data-testid="password-image">
          {image?.src && !imageBroken ? <img src={image.src} alt="Security procedure step" onError={() => setImageBroken(true)} /> : 'Security procedure step'}
        </div>
      )}
      <form ref={formRef} className={`mn-row mn-pw__fields${boxed ? ' mn-pw__fields--boxes' : ''}`} onSubmit={submit}>
        {dual ? (
          <div className="mn-pw__dual">
            {boxes('Upper password', top, setTop, cells, {
              inputRef: firstInput,
              autoFocus,
              onFull: () => secondInput.current?.focus({ preventScroll: true }),
            })}
            <span className="mn-pw__dot" aria-hidden="true" />
            {boxes('Lower password', bottom, setBottom, cellsBottom, {
              inputRef: secondInput,
              onEmptyBackspace: () => firstInput.current?.focus({ preventScroll: true }),
            })}
          </div>
        ) : boxed ? (
          boxes('Password', value, setValue, cells, { inputRef: firstInput, autoFocus })
        ) : (
          input('Password', value, setValue, maxLength)
        )}
        {/* 화면 키보드가 있으면 입력 버튼 없이 키보드의 입력 키로 제출한다. */}
        {!keyboard && <button type="submit" className="mn-btn mn-pw__submit" disabled={solved || disabled || (boxed && !full)} data-ready={boxed && full && !solved ? true : undefined}>
          Enter
        </button>}
      </form>
      <div className="mn-pw__status" aria-live="polite">
        {status === 'wrong' && (
          // 오답은 글 없이 입력칸이 빨갛게 흔들린다(2026-11-11) — "틀렸습니다."는 화면 낭독기에만 남긴다.
          <p className="mn-text mn-pw__error np-sr-only" role="alert" data-testid="password-error" style={{ color: 'var(--np-error)' }}>
            Incorrect.
          </p>
        )}
        {solved && (
          <p className="mn-text mn-pw__ok" role="status" data-testid="password-ok">
            <svg viewBox="0 0 120 140" aria-hidden="true">
              <path d="M30 64 V40 a30 30 0 0 1 60 0 V100" fill="none" stroke="currentColor" strokeWidth="12" strokeLinecap="round" />
              <rect x="14" y="62" width="92" height="70" rx="12" fill="currentColor" />
            </svg>
            Unlocked
          </p>
        )}
      </div>
      {debug && !solved && (
        <div className="mn-debug" aria-label="테스트 버튼">
          <button type="button" className="mn-btn" onClick={() => onResult?.('correct')}>
            정답 처리
          </button>
        </div>
      )}
    </div>
  );
}

export interface PasswordDialogProps extends Omit<PasswordFormProps, 'answer'> {
  open: boolean;
  title?: string;
  /** 제목 띠를 가운데에 둔다(알렉스 말소된 기록 복구 창). */
  centerTitle?: boolean;
  answer?: string;
  onClose?: () => void;
}

/**
 * 암호 입력 다이얼로그(§5.1): 로그인 화면과 같은 어두운 창(남색 바탕·흰 칸)에 그 인물색 표시. 검증은 PasswordForm이 하고 결과만 `onResult`로 넘긴다.
 * 힌트 코드 배지(알렉스 MIND·메인 SECU)는 창 밖 화면 우하단에 둔다(2026-11-15). 화면 키보드가 올라오면 키보드 위로 함께 올라간다.
 * 1부 로그인 승인 코드는 이 창이 아니라 로그인 화면에 바로 뜬다(LoginScreen `code`). 이 창은 잠금 줄·보안 파일 같은 그 밖의 잠금용.
 */
export function PasswordDialog({ open, title = 'Enter password', centerTitle, answer = '', onClose, ...form }: PasswordDialogProps) {
  if (!open) return null;
  const accent = !form.theme || form.theme === 'system' ? '#8d9295' : `var(--desk-${form.theme}-ink, ${PERSON_COLOR[form.theme]})`;
  return (
    <MinimalDialog title={title} centerTitle={centerTitle} kind="password" variant="code" accent={accent} onClose={onClose} hideTitle={form.layout === 'security-image'} hintOutside hintTint={form.layout === 'security-image' || !form.theme || form.theme === 'system' ? undefined : PERSON_COLOR[form.theme]} sideKeyboard={form.layout === 'security-image'}>
      <PasswordForm answer={answer} autoFocus {...form} />
    </MinimalDialog>
  );
}

/** 칸이 없는 암호 입력칸. 태블릿 화면 키보드(숫자 암호는 숫자판, 그 밖은 한·영 — 한글은 자모 조합)를 붙인다. */
function PlainInput({ label, value, maxLength, numeric, latin = false, digits = false, readOnly, autoFocus, color, submitLocked = false, onChange }: {
  label: string; value: string; maxLength?: number; numeric: boolean;
  /** 영문 전용(정답에 한글이 없을 때): 영문 자판만 띄우고, 한글로 친 글자는 같은 자리 영문으로 바꾼다. */
  latin?: boolean; /** 정답에 숫자가 있으면 숫자 줄이 있는 영문·숫자 자판(code)으로, 없으면 한/영 자판을 영어로 시작한다. */ digits?: boolean; readOnly: boolean; autoFocus?: boolean; color?: string;
  /** 오답 표시 중: 고쳐 입력하기 전에는 입력 키를 받지 않는다. */
  submitLocked?: boolean; onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const onSoftKey = (k: SoftKey) => {
    if (k.type !== 'enter') {
      const next = softText(value, k);
      if (k.type === 'back' || maxLength === undefined || [...next].length <= maxLength) onChange(next);
    } else {
      if (submitLocked) return false;
      ref.current?.form?.requestSubmit();
    }
  };
  const soft = useSoftKeyboard(ref, numeric ? 'numeric' : latin && digits ? 'code' : 'text', onSoftKey, !readOnly, latin ? 'en' : 'ko'); // 정답이 영어면 영어 자판, 한글이면 한글 자판으로 연다(한/영 키로 바꿀 수 있다)
  const comp = useLatinInput(value, (raw) => onChange(toLatin(raw))); // 영문 전용 칸: 한글 자판 조합을 한 글자씩 영문으로(실물 키보드)
  return (
    <input
      ref={ref}
      className="mn-input"
      aria-label={label}
      value={latin ? comp.value : value}
      maxLength={maxLength}
      inputMode={soft.inputMode ?? (numeric ? 'numeric' : undefined)}
      onFocus={soft.onFocus}
      onBlur={soft.onBlur}
      readOnly={readOnly}
      autoFocus={autoFocus}
      autoComplete="off"
      onChange={latin ? comp.onChange : (e) => onChange(e.target.value)}
      onCompositionUpdate={latin ? comp.onCompositionUpdate : undefined}
      onCompositionEnd={latin ? comp.onCompositionEnd : undefined}
      style={{ borderColor: color }}
    />
  );
}
