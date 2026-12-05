import { useRef, useState, type ChangeEvent, type CompositionEvent } from 'react';

/**
 * 영문만 받는 입력칸의 한글 자판 대응(메인 컴퓨터 실물 키보드, 2026-11-14). 한글 상태로 치면 조합 중인 글자('ㄴ' → '나')를 영문('S'·'SK')으로 바꿔 칸에 넣는 순간
 * 입력기가 같은 글자를 다시 내놓아 여러 개가 들어갔다. 조합이 시작되면 칸을 잠깐 벗어났다 돌아와(blur → focus) 조합을 바로 끝내게 하고,
 * 끝난 글자(compositionend)만 `commit`(영문 변환)으로 한 번 넣는다. 조합 중에는 그 글자를 칸에 그대로 보인다.
 * NameEntryScreen이 먼저 쓰던 방식을 다른 칸들도 쓰게 한 것.
 */
export function useLatinInput(value: string, commit: (raw: string) => void) {
  const [composing, setComposing] = useState<string | null>(null);
  const flushing = useRef(false);
  const flush = (el: HTMLInputElement) => {
    if (flushing.current) return;
    flushing.current = true;
    window.setTimeout(() => {
      el.blur();
      el.focus({ preventScroll: true });
      flushing.current = false;
    }, 0);
  };
  return {
    value: composing ?? value,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      if ((e.nativeEvent as InputEvent).isComposing) {
        setComposing(e.target.value);
        flush(e.target);
        return;
      }
      setComposing(null);
      commit(e.target.value);
    },
    onCompositionUpdate: (e: CompositionEvent<HTMLInputElement>) => flush(e.currentTarget),
    onCompositionEnd: (e: CompositionEvent<HTMLInputElement>) => {
      setComposing(null);
      commit(e.currentTarget.value);
    },
  };
}
