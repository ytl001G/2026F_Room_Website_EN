import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent, type Ref } from 'react';
import { hangulToKeys, toCode, toLatin } from './hangul';
import { useSoftKeyboard, type SoftKey } from './SoftKeyboard';

export { hangulToKeys, toCode, toLatin };

export interface CodeBoxesProps {
  /** 칸 수(정답 글자 수). */
  length: number;
  value: string;
  onChange: (value: string) => void;
  /** 접근성 이름(입력칸 aria-label). 테스트도 이 이름으로 찾는다. */
  label: string;
  numeric?: boolean;
  /** wrong: 빨간 칸 / ok: 열림 색 칸. 흔들림은 감싼 폼이 맡는다. */
  status?: 'wrong' | 'ok' | 'already' | null;
  /** 입력을 받지 않는다(정답 처리 뒤·대사 중). */
  readOnly?: boolean;
  autoFocus?: boolean;
  /** 칸이 다 찼을 때(노아 이중 칸: 다음 줄로 포커스를 넘긴다). */
  onFull?: () => void;
  /** 빈 칸에서 Backspace(노아 이중 칸: 윗줄로 돌아간다). */
  onEmptyBackspace?: () => void;
  inputRef?: Ref<HTMLInputElement>;
  /** 칸에 글자 대신 점을 그린다(이미 승인된 코드 표시). */
  masked?: boolean;
  /** 오답 표시 중: 화면 키보드의 키(글자·지우기·입력)를 받지 않는다 — 칸이 비워지면 풀린다. */
  locked?: boolean;
  className?: string;
}

/**
 * 글자 칸 입력(로그인 승인 코드·암호 입력창). 화면에는 둥근 네모 칸이 글자 수만큼 있고, 실제 입력은 칸 줄 전체를 덮는
 * 투명한 `<input>` 하나가 받는다 — 하드웨어 키보드·화상 키보드·붙여넣기·한글 자판이 모두 같은 길로 들어온다.
 * 글자를 넣으면 다음 칸으로 넘어가고 Backspace는 마지막 글자를 지운다. 커서는 늘 끝에 둔다. Enter는 감싼 `<form>`이 받는다.
 */
export function CodeBoxes({ length, value, onChange, label, numeric = false, status = null, readOnly = false, autoFocus = false, onFull, onEmptyBackspace, inputRef, masked = false, locked = false, className }: CodeBoxesProps) {
  const own = useRef<HTMLInputElement | null>(null);
  const [focused, setFocused] = useState(false);
  // 한글 자판으로 친 글자(ㄷㄴ…)는 입력칸에 그대로 두고 칸에만 영문(ES…)을 그린다. raw = 입력칸에 실제로 든 글자(null이면 value 그대로).
  // 조합이 끝날 때 입력칸을 영문으로 바꿔 쓰면, 같은 키로 IME가 바로 시작한 다음 조합(ㄷ 뒤의 ㄴ)이 앞 글자를 덮어 E가 사라졌다(2026-11-14).
  const [raw, setRaw] = useState<string | null>(null);
  const [ime, setIme] = useState(false);
  // 바깥에서 값이 바뀌면(화면 키보드·오답 뒤 비우기) 입력칸도 그 값으로 돌아간다. 조합 중에는 아직 값에 넣지 않았으므로 건드리지 않는다.
  if (raw !== null && !ime && toCode(raw, length, numeric) !== value) setRaw(null);
  // 칸에는 조합 중에도 바뀔 영문을 미리 그리고 다음 칸으로 넘어간다 — 조합 글자(ㄴ)를 그대로 두면 다음 키를 칠 때까지 칸이 한 글자씩 늦었다.
  const shown = raw === null ? value : toCode(raw, length, numeric);
  const setRef = (el: HTMLInputElement | null) => {
    own.current = el;
    if (typeof inputRef === 'function') inputRef(el);
    else if (inputRef) (inputRef as { current: HTMLInputElement | null }).current = el;
  };
  const commit = (raw: string) => {
    const next = toCode(raw, length, numeric);
    if (next !== value) {
      onChange(next);
      if (next.length === length && value.length < length) onFull?.();
    }
  };
  const toEnd = () => {
    const el = own.current;
    if (!el || ime) return;
    const n = el.value.length;
    if (el.selectionStart !== n || el.selectionEnd !== n) el.setSelectionRange?.(n, n);
  };
  useEffect(() => {
    if (autoFocus) own.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    if ((e.nativeEvent as InputEvent).isComposing) {
      setIme(true);
      setRaw(e.target.value);
      return;
    }
    // 조합 없이 들어온 글자(영문 자판·붙여넣기): 이어질 조합이 없으니 입력칸도 영문 값으로 둔다.
    // 단 조합이 끝난 뒤의 입력칸(raw)에 글자를 덧붙인 경우도 여기로 온다 — 그때도 영문으로 맞춘다.
    setRaw(null);
    commit(e.target.value);
  };
  // 태블릿 화면 키보드(영문 대문자·숫자, 숫자 칸은 숫자판): 글자는 끝에 붙이고, 지우기는 마지막 글자, 입력은 감싼 폼 제출.
  const onSoftKey = (k: SoftKey) => {
    if (locked) return false;
    if (k.type === 'char') commit(value + k.ch);
    else if (k.type === 'back') {
      if (value.length === 0) onEmptyBackspace?.();
      else onChange(value.slice(0, -1));
    } else own.current?.form?.requestSubmit();
  };
  const soft = useSoftKeyboard(own, numeric ? 'numeric' : 'code', onSoftKey, !readOnly);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !e.nativeEvent.isComposing && !ime) {
      if (value.length === 0) onEmptyBackspace?.();
      // 입력칸에 한글 음절(묻 = N·E·T)이 남아 있으면 지우기가 음절째 지운다 — 지우기 전에 영문으로 맞춰 한 글자씩 지워지게 한다.
      else if (raw !== null && own.current) {
        own.current.value = value;
        setRaw(null);
      }
    }
    // 엔터 = 입력: 화면 키보드 폼에는 제출 버튼이 없고 노아처럼 칸이 둘이면 브라우저 기본 제출도 없다 — 직접 제출한다.
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && !locked) {
      e.preventDefault();
      own.current?.form?.requestSubmit();
    }
  };
  const active = focused && !readOnly && shown.length < length ? shown.length : -1;
  return (
    <div
      className={`code-boxes${className ? ` ${className}` : ''}`}
      data-status={status ?? undefined}
      data-focused={focused || undefined}
      data-full={value.length === length || undefined}
      style={{ '--cb-n': length } as CSSProperties}
    >
      <span className="code-boxes__row">
        {Array.from({ length }, (_, i) => {
          const ch = shown[i];
          return (
            <span key={i} className="code-boxes__cell" data-filled={ch ? true : undefined} data-active={i === active || undefined} aria-hidden="true">
              {ch ? (masked ? '•' : ch) : ''}
            </span>
          );
        })}
        <input
          ref={setRef}
          className="code-boxes__input"
          aria-label={label}
          value={raw ?? value}
          maxLength={raw === null ? length : length * 2}
          inputMode={soft.inputMode ?? (numeric ? 'numeric' : 'text')}
          pattern={numeric ? '[0-9]*' : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          readOnly={readOnly}
          onChange={onInput}
          onCompositionStart={() => setIme(true)}
          onCompositionEnd={(e) => {
            setIme(false);
            setRaw(e.currentTarget.value); // 입력칸은 친 글자 그대로 — 영문으로 바꿔 쓰지 않는다
            commit(e.currentTarget.value);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => {
            setFocused(true);
            soft.onFocus?.();
            window.setTimeout(toEnd, 0);
          }}
          onBlur={() => {
            setFocused(false);
            if (!ime) setRaw(null);
            soft.onBlur?.();
          }}
          onSelect={toEnd}
          onClick={toEnd}
        />
      </span>
    </div>
  );
}
