import { useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent } from 'react';
import { COLOR_BOXES, PERSON_COLOR } from '../../game/types';
import { toLatin } from './CodeBoxes';

export interface ColorBoxesProps {
  /** 칸마다 한 글자씩(길이 5). 빈 칸은 ''. */
  letters: string[];
  onChange?: (letters: string[]) => void;
  /** 엔터를 눌렀을 때. */
  onEnter?: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** 알렉스 빨강·릴리 보라·오펠리아 노랑·노아 초록·에바 파랑 순서의 글자 입력 칸 5개. */
export function ColorBoxes({ letters, onChange, onEnter, disabled = false, autoFocus = false }: ColorBoxesProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const last = COLOR_BOXES.length - 1;
  // 마지막으로 옮기려던 칸: blur()가 방금 옮긴 포커스를 지우므로(Chrome), flush가 돌려놓을 칸을 여기서 안다.
  const want = useRef<number | null>(null);
  const focus = (i: number) => {
    want.current = i;
    refs.current[i]?.focus();
  };
  // 포커스는 늘 다음에 칠 칸(첫 빈 칸, 다 찼으면 마지막 칸) — 칸을 눌러도, 다른 데를 눌러도 그대로(2026-11-15).
  const lettersRef = useRef(letters);
  lettersRef.current = letters;
  const target = () => {
    const k = COLOR_BOXES.findIndex((_, j) => !lettersRef.current[j]);
    return k < 0 ? last : k;
  };
  // 한글 자판 상태로 칠 때(2026-11-14): 조합 중인 글자('ㄴ' → '나')를 그대로 칸에 맡기면 영문으로 바꿔 넣는 순간 입력기가 같은 글자를 다시 내놓아 여러 개가 들어갔다.
  // 조합이 시작되면 칸을 잠깐 벗어났다 돌아와(blur) 조합을 바로 끝내고, 끝난 글자(compositionend)만 한 번 영문으로 바꿔 넣는다. 조합 중에는 그 글자를 칸에 그대로 보인다.
  const [comp, setComp] = useState<{ i: number; text: string } | null>(null);
  const flushing = useRef(false);
  const flush = (el: HTMLInputElement) => {
    if (flushing.current) return;
    flushing.current = true;
    window.setTimeout(() => {
      want.current = null;
      el.blur(); // compositionend → onInput이 다음 칸으로 포커스를 옮긴다(want)
      // blur()가 그 포커스까지 지우므로 옮기려던 칸(없으면 이 칸)으로 되돌린다 — 이 칸으로 돌아오면 커서가 다음 칸으로 넘어가지 않는다.
      if (document.activeElement === document.body || document.activeElement === null) (refs.current[(want.current as number | null) ?? refs.current.indexOf(el)] ?? el).focus({ preventScroll: true });
      flushing.current = false;
    }, 0);
  };

  const setAt = (i: number, ch: string) => {
    const next = letters.slice();
    next[i] = ch;
    onChange?.(next);
  };
  // 다섯 칸이 다 차면 새 글자는 받지 않는다(지우기·Enter만) — 2026-11-15.
  const full = COLOR_BOXES.every((_, k) => !!letters[k]);
  const onInput = (i: number, raw: string) => {
    // 영문만: 한글 자판으로 친 글자는 같은 자리 영문으로 바꾸고(한 칸에 조합된 '미'는 'AL' 두 글자) 그 밖의 글자는 버린다.
    const typed = toLatin(raw.replace(letters[i] ?? '', ''));
    if (!typed) {
      if (!raw) setAt(i, '');
      return;
    }
    if (full) return;
    const next = letters.slice();
    let at = i;
    for (const ch of typed) {
      if (at > last) break;
      next[at++] = ch;
    }
    onChange?.(next);
    focus(Math.min(at, last));
  };
  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter?.();
    } else if (e.key === 'Backspace' && letters[i]) {
      e.preventDefault(); // 찬 칸은 바로 비운다(커서 위치·선택과 상관없이)
      setAt(i, '');
    } else if (e.key === 'Backspace' && i > 0) {
      e.preventDefault();
      setAt(i - 1, '');
      focus(i - 1);
    } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Home', 'End'].includes(e.key)) {
      e.preventDefault(); // 키보드로 칸·커서를 옮기지 않는다 — 2026-11-15
    } else if (full && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (full) return;
    const text = toLatin(e.clipboardData.getData('text')).slice(0, COLOR_BOXES.length);
    onChange?.(COLOR_BOXES.map((_, i) => text[i] ?? ''));
    focus(Math.min(text.length, last));
  };

  return (
    <div className="mn-letters" role="group" aria-label="Color slots">
      {COLOR_BOXES.map((p, i) => (
        <input
          key={p}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="mn-letter"
          data-box={p}
          aria-label={`Letter ${i + 1}`}
          style={{ borderColor: PERSON_COLOR[p], '--box': PERSON_COLOR[p] } as CSSProperties}
          value={comp?.i === i ? comp.text : (letters[i] ?? '')}
          maxLength={2}
          autoComplete="off"
          autoCapitalize="characters"
          autoFocus={autoFocus && i === 0}
          disabled={disabled}
          onChange={(e) => {
            if ((e.nativeEvent as InputEvent).isComposing) {
              if (full) {
                flush(e.target);
                return;
              }
              setComp({ i, text: e.target.value });
              flush(e.target);
              return;
            }
            onInput(i, e.target.value);
          }}
          onCompositionEnd={(e) => {
            const raw = e.currentTarget.value;
            setComp(null);
            onInput(i, raw);
          }}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          onMouseDown={(e) => {
            e.preventDefault();
            if (!disabled) focus(target());
          }}
          onBlur={() => {
            if (disabled || flushing.current) return;
            window.setTimeout(() => {
              if (flushing.current || refs.current.includes(document.activeElement as HTMLInputElement)) return;
              const el = refs.current[target()];
              if (el?.isConnected && !el.disabled) el.focus({ preventScroll: true });
            }, 0);
          }}
        />
      ))}
    </div>
  );
}