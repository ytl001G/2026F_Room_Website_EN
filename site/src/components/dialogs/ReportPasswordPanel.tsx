import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { softText } from '../ui/hangul';
import { useSoftKeyboard, useSoftKeyboardAvailable, type SoftKey } from '../ui/SoftKeyboard';
import { PERSON_NAME, type Person } from '../../game/types';
import { ChainLink, Padlock } from './ReportBinder';
import { LiftableBadge } from '../ui/HintCode';

/** 입력칸 상태: 오답이면 흔들리고(틀렸습니다.), 정답이면 자물쇠가 잠깐 열린다. */
/** 영어판: 암호가 길다(ENDLESSRESEARCH 15자) — 20자까지만 받고, 글자는 칸 폭에 맞춰 줄어든다(아래 useLayoutEffect). */
const MAX_LEN = 20;
const clip = (v: string) => [...v].slice(0, MAX_LEN).join('');

export type ReportPanelStatus = 'ok' | 'wrong' | 'already' | 'locked' | null;

/**
 * 보고서의 실제 입력과 노아의 가짜 입력을 같은 DOM·스타일로 그린다(디자인 PDF 13쪽: 자물쇠 + 둥근 입력칸).
 * - 설명(기록 열람 암호)은 화면에 쓰지 않고 스크린 리더용으로만 둔다(디자인에 글자가 없다).
 * - linked: 노아 추가 잠금 중 "연결된 잠금" 띠.
 * - status·attempt: 오답이면 입력칸이 흔들린다(attempt가 바뀔 때마다 다시). 결과 문구는 children으로 받는다.
 */
export function ReportPasswordPanel({ lang, description = 'Record access password', hintCode, tone, linked, value = '', disabled = false, fake = false, attention = false, status = null, attempt = 0, unlocked = false, onChange, onSubmit, onAttempt, children }: {
  /** 화면 키보드를 처음 띄울 언어(정답 언어). */ lang?: 'ko' | 'en';
  description?: string; hintCode?: string; tone?: 'noah' | 'joint'; linked?: Person; value?: string; disabled?: boolean; fake?: boolean;
  /** fx attention {target:'input'}: 입력칸이 맥동한다. */
  attention?: boolean;
  /** 마지막 제출 결과(흔들림·자물쇠 표시). */
  status?: ReportPanelStatus;
  /** 제출 횟수. 같은 오답이 이어져도 다시 흔들리도록 쓴다. */
  attempt?: number;
  /** 잠긴 기록이 하나도 없으면 자물쇠를 열린 모양으로 그린다. */
  unlocked?: boolean;
  onChange?: (value: string) => void; onSubmit?: () => void; onAttempt?: () => void; children?: ReactNode;
}) {
  // 태블릿 화면 키보드(한·영): 한글 자모는 앞 글자와 조합하고, 지우기는 자모 단위. 노아의 가짜 입력은 어떤 키든 시도로 센다.
  const input = useRef<HTMLInputElement>(null);
  const onSoftKey = (k: SoftKey) => {
    if (fake) return onAttempt?.();
    if (k.type !== 'enter') onChange?.(clip(softText(value, k)));
    else {
      if (status === 'wrong') return false; // 오답 표시 중: 고쳐 입력하기 전에는 다시 내지 않는다(소리도 없음)
      input.current?.form?.requestSubmit();
    }
  };
  const soft = useSoftKeyboard(input, 'text', onSoftKey, !disabled, lang);
  // 정답이 받아들여지면 입력이 끝난 것 — 포커스를 놓아 화면 키보드를 내린다(blur → useSoftKeyboard가 숨김).
  useEffect(() => { if (status === 'ok') input.current?.blur(); }, [status, attempt]);
  // 영어판: 긴 암호 — 글이 칸 안쪽 폭을 넘으면 넘지 않을 때까지 글자를 줄인다(칸 크기는 그대로, 가장 작게 10px). 지우면 다시 커진다.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.fontSize = '';
    for (let px = 19; px > 10 && el.scrollWidth > el.clientWidth; px -= 1) el.style.fontSize = `${px - 1}px`;
  }, [value]);
  const keyboard = useSoftKeyboardAvailable();
  const alignHangul = !fake && /\p{Script=Hangul}/u.test(value) && !/\p{Script=Latin}/u.test(value);
  return (
    <div className="report-password-panel" data-testid={fake ? 'fake-input' : 'report-input'} data-linked={linked} data-tone={tone}
      data-status={status ?? undefined} data-shake={status === 'wrong' ? (attempt % 2 ? 'a' : 'b') : undefined}>
      <Padlock open={unlocked || status === 'ok'} />
      <p className="report-password-panel__desc">{description}</p>
      {linked && (
        <p className="report-password-panel__linked" data-testid="linked-lock">
          <ChainLink />
          <span>Linked lock: {PERSON_NAME[linked]}&apos;s account</span>
        </p>
      )}
      <form className={`report-password-panel__form${attention ? ' is-attention' : ''}`} onSubmit={(e) => { e.preventDefault(); if (!disabled) { if (fake) onAttempt?.(); else onSubmit?.(); } }}>
        <input ref={input} {...soft} className="report-password-panel__input" aria-label={fake ? 'Extra lock input' : 'Report password'} value={fake ? '' : value}
          data-align-hangul={alignHangul || undefined} placeholder={fake ? undefined : 'Password'} disabled={disabled} readOnly={fake} autoComplete="off" autoCapitalize="off" spellCheck={false}
          // 실물 키보드의 영문도 화면 키보드처럼 대문자로 보인다(정답 비교는 원래 대소문자 무시). 한글은 그대로.
          onChange={(e) => fake ? onAttempt?.() : onChange?.(clip(e.target.value.toUpperCase()))}
          onKeyDown={fake ? (e) => { if (e.key !== 'Tab') { e.preventDefault(); onAttempt?.(); } } : undefined}
          onPaste={fake ? (e) => { e.preventDefault(); onAttempt?.(); } : undefined}
          onDrop={fake ? (e) => { e.preventDefault(); onAttempt?.(); } : undefined}
          onBeforeInput={fake ? (e) => { e.preventDefault(); onAttempt?.(); } : undefined}
          onCompositionStart={fake ? () => onAttempt?.() : undefined} />
        {/* 화면 키보드가 있으면 입력 버튼 없이 키보드의 입력 키로 제출한다. */}
        {!keyboard && (
          <button type="submit" className="report-password-panel__submit" aria-label="Enter" disabled={disabled}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M14 6l6 6-6 6" /></svg>
          </button>
        )}
        {!fake && (
          <svg className="report-password-panel__drag-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 13V5a1.5 1.5 0 0 1 3 0v6l4.8 1.2a2.8 2.8 0 0 1 2.2 3l-.5 5.8h-8l-4-5a1.6 1.6 0 0 1 2.5-2Z" />
            <path className="report-drag-trail" d="m14 4 2.4-2M15 7h3.5" />
          </svg>
        )}
      </form>
      {hintCode && <LiftableBadge code={hintCode} className="hint-slot hint-slot--report" joint={tone === 'joint'} />}
      {children}
    </div>
  );
}
