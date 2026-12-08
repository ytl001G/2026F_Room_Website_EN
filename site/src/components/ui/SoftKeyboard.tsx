import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { DUBEOL } from './hangul';
import { playSfx } from './sfx';

/**
 * 태블릿 화면 키보드(2026-11-11): 방 기기는 패드라 OS 키보드 대신 화면 아래에 자체 키보드를 띄운다.
 * - SoftKeyboardHost가 화면(스테이지) 아래에 키보드를 두고, 입력칸에 포커스가 들어오면 올라온다.
 *   키보드가 입력칸을 가리면 화면 내용을 그만큼 위로 올린다(가리지 않으면 그대로).
 * - 입력칸은 useSoftKeyboard로 붙는다: 키보드 종류(code: 영문 대문자·숫자 / numeric: 숫자 / text: 한·영)와 키 처리(onKey).
 *   호스트가 없으면(쇼케이스 일부·테스트) 아무것도 하지 않는다 — OS 키보드·실물 키보드가 그대로 쓰인다.
 * - 키를 눌러도 입력칸 포커스를 빼앗지 않는다(onPointerDown preventDefault). 실물 키보드 입력도 그대로 된다.
 */
export type SoftKeyKind = 'code' | 'numeric' | 'text';
/** 글자 하나(영문 대문자·숫자·한글 자모), 지우기, 입력. */
export type SoftKey = { type: 'char'; ch: string } | { type: 'back' } | { type: 'enter' };

/** onKey가 false를 돌려주면 그 키는 받지 않은 것이다(오답 표시 중 등) — 키 소리도 내지 않는다. */
interface Target { kind: SoftKeyKind; el: HTMLElement; onKey: (key: SoftKey) => boolean | void; /** 한·영 자판을 처음 띄울 언어(정답 언어). 한/영 키로 바꿀 수 있다. */ lang?: 'ko' | 'en' }
interface HostApi { show: (t: Target) => void; hide: (t: Target, fromBlur?: boolean) => void }
const HostCtx = createContext<HostApi | null>(null);
/** 힌트 코드 배지용: 키보드가 올라와 있는가, 호스트 상자(배지를 키보드 위에 얹을 자리). */
const InfoCtx = createContext<{ open: boolean; host: HTMLElement | null } | null>(null);
export const useSoftKeyboardInfo = () => useContext(InfoCtx);

/** 키보드와 가려진 입력칸 사이 여백(논리 px). */
const GAP = 20;

export function SoftKeyboardHost({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const [lift, setLift] = useState(0);
  const [kbH, setKbH] = useState(0);
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null);
  // 키보드가 내려가는 동안에도 마지막 자판을 그대로 둔다(닫히는 순간 다른 자판으로 바뀌어 튀지 않게).
  const lastKind = useRef<SoftKeyKind>('code');
  if (target) lastKind.current = target.kind;
  const host = useRef<HTMLDivElement | null>(null);
  const kb = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pressingKey = useRef(false);
  const deferredBlur = useRef<Target | null>(null);
  useEffect(() => {
    let releaseTimer: number | undefined;
    const release = () => {
      if (!pressingKey.current) return;
      window.clearTimeout(releaseTimer);
      // The click follows pointerup. Let it restore focus before acting on a blur.
      releaseTimer = window.setTimeout(() => {
        pressingKey.current = false;
        const blurred = deferredBlur.current;
        deferredBlur.current = null;
        if (blurred && document.activeElement !== blurred.el) {
          setTarget((current) => current === blurred ? null : current);
        }
      }, 0);
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    return () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      window.clearTimeout(releaseTimer);
    };
  }, []);
  // 키보드가 올라온 채 입력칸·키보드 밖을 누르면 입력칸을 놓아 키보드를 내린다. 누른 곳이 pointerdown 기본 동작을 막아
  // (보고서 드래그 등) 브라우저가 스스로 blur하지 않는 경우에도 내려가게 한다. 다른 입력칸을 누르면 그쪽이 포커스를 가져간다.
  useEffect(() => {
    if (!target) return;
    const outside = (e: PointerEvent) => {
      const t = e.target;
      if (!(t instanceof Node) || kb.current?.contains(t) || target.el.contains(t)) return;
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable]')) return;
      // 키보드를 내리지 않는 자리(릴리 LILY 칸·글자 원판 — 펼쳤다 접어도 입력하던 그대로 돌아온다).
      if (t instanceof Element && t.closest('[data-skb-keep]')) return;
      target.el.blur();
    };
    window.addEventListener('pointerdown', outside, true);
    return () => window.removeEventListener('pointerdown', outside, true);
  }, [target]);
  const api = useMemo<HostApi>(() => ({
    show: (t) => setTarget(t),
    // 다른 입력칸으로 옮겨 가면 그쪽 show가 먼저 온다 — 지금 대상일 때만 내린다.
    hide: (t, fromBlur) => {
      if (fromBlur && pressingKey.current && t.el.isConnected) {
        deferredBlur.current = t;
        return;
      }
      setTarget((cur) => cur === t ? null : cur);
    },
  }), []);
  // 키보드 높이(논리 px): 힌트 코드 배지가 키보드 윗변 위에 앉는 데 쓴다(--skb-h).
  useLayoutEffect(() => { if (target && kb.current) setKbH(kb.current.offsetHeight); }, [target, target?.kind]);
  useLayoutEffect(() => {
    if (!target) { setLift(0); return; }
    // 입력칸의 제자리 아래끝(논리 px). 내용이 올라가 있거나 움직이는 중이면 그 순간 이동량을 되돌려 잰다. 잴 수 없으면 null.
    const measure = () => {
      const hostEl = host.current;
      const kbEl = kb.current;
      const contentEl = content.current;
      if (!hostEl || !kbEl || !contentEl || !target.el.isConnected) return null;
      // 화면이 키보드 자리를 스스로 맞추는 경우(data-skb-nolift — 로그인 화면은 승인 코드 칸을 키보드 위 가운데로 옮긴다) 올리지 않는다.
      if (target.el.closest('[data-skb-nolift]')) return 0;
      const r = target.el.getBoundingClientRect();
      if (!r.height) return null; // 아직 그려지지 않은 입력칸
      const h = hostEl.getBoundingClientRect();
      const scale = hostEl.offsetHeight ? h.height / hostEl.offsetHeight : 1;
      const t = getComputedStyle(contentEl).transform;
      const shift = t && t !== 'none' && typeof DOMMatrixReadOnly !== 'undefined' ? new DOMMatrixReadOnly(t).m42 : 0;
      const bottom = (r.bottom - h.top) / (scale || 1) - shift;
      return Math.max(0, Math.ceil(bottom + GAP - (hostEl.offsetHeight - kbEl.offsetHeight)));
    };
    const apply = () => {
      const next = measure();
      if (next !== null) setLift(next);
    };
    apply();
    // 화면이 막 바뀌었거나 연출 중이면 자리가 아직 움직인다 — 다음 프레임과 키보드가 다 올라온 뒤에 다시 잰다.
    const raf = requestAnimationFrame(apply);
    const late = window.setTimeout(apply, 360);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
    };
  }, [target]);
  return (
    <HostCtx.Provider value={api}>
      <InfoCtx.Provider value={{ open: Boolean(target), host: hostEl }}>
      <div className="skb-host" ref={(el) => { host.current = el; if (el !== hostEl) setHostEl(el); }} style={{ '--skb-h': `${kbH}px` } as CSSProperties} data-open={target ? '' : undefined} data-lift={lift || undefined}
        // overflow: clip이 없는 옛 브라우저에서도 호스트가 스스로 스크롤되면(포커스 이동 등) 바로 제자리로 돌린다.
        onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } }}>
        <div className="skb-content" ref={content} style={lift ? { transform: `translateY(${-lift}px)` } : undefined}>{children}</div>
        <SoftKeyboard ref={kb}
          onPressStart={() => { pressingKey.current = true; }}
          onActivate={() => {
            if (pressingKey.current && deferredBlur.current === target) {
              deferredBlur.current = null;
              target?.el.focus({ preventScroll: true });
            }
          }}
          kind={target?.kind ?? lastKind.current} startLang={target?.lang} targetEl={target?.el ?? null} shown={Boolean(target)} onKey={(k) => (target ? target.onKey(k) : false)} />
      </div>
      </InfoCtx.Provider>
    </HostCtx.Provider>
  );
}

/**
 * 입력칸에 화면 키보드를 붙인다. 돌려준 props를 `<input>`에 펼친다(포커스·블러로 키보드를 올리고 내리며, OS 키보드는 inputMode none으로 막는다).
 * 호스트가 없으면 빈 객체 — 입력칸은 지금처럼 동작한다.
 */
export function useSoftKeyboard(ref: RefObject<HTMLElement | null>, kind: SoftKeyKind, onKey: (key: SoftKey) => boolean | void, enabled = true, lang?: 'ko' | 'en') {
  const api = useContext(HostCtx);
  const latest = useRef(onKey);
  latest.current = onKey;
  const target = useRef<Target | null>(null);
  const onFocus = useCallback(() => {
    if (!api || !ref.current) return;
    target.current = { kind, lang, el: ref.current, onKey: (k) => latest.current(k) };
    api.show(target.current);
  }, [api, kind, lang, ref]);
  const onBlur = useCallback(() => {
    if (api && target.current) api.hide(target.current, true);
  }, [api]);
  // 이미 포커스가 있는 입력칸은 다시 눌러도 focus가 새로 오지 않는다(자동 포커스 직후, 키보드만 내려간 경우 등) —
  // 그래서 입력칸을 누르면(클릭·탭) 포커스가 있는 한 키보드를 다시 올린다. 처음 그려질 때 이미 포커스가 있어도 올린다.
  useEffect(() => {
    const el = ref.current;
    if (!api || !enabled || !el) return;
    const reopen = () => window.setTimeout(() => { if (document.activeElement === el) onFocus(); }, 0);
    el.addEventListener('click', reopen);
    if (document.activeElement === el) onFocus();
    return () => el.removeEventListener('click', reopen);
  }, [api, enabled, ref, onFocus]);
  // 입력칸이 포커스를 가진 채 사라지거나(정답 뒤 정적인 칸으로 바뀜 등) 입력을 받지 않게 되면 blur가 오지 않는다 — 그때도 키보드를 내린다.
  useEffect(() => {
    if (enabled) return;
    if (api && target.current) api.hide(target.current);
  }, [api, enabled]);
  useEffect(() => () => {
    if (api && target.current) api.hide(target.current);
  }, [api]);
  if (!api) return {};
  // 입력을 잠깐 받지 않는 동안(오답 흔들림·전송 중 등)에도 inputMode none을 둔다 — 빠지면 그 사이 포커스가 남은 칸에 아이패드가 시스템 키보드를 띄운다.
  if (!enabled) return { inputMode: 'none' as const };
  return { inputMode: 'none' as const, onFocus, onBlur };
}

/**
 * 이 안에서는 화면 키보드를 쓰지 않는다(메인 컴퓨터 — 실물 키보드만, 2026-11-13). 바깥에 호스트가 있어도 입력칸은 OS·실물 키보드로 받고,
 * 암호창은 '입력' 버튼을 다시 보인다.
 */
export function NoSoftKeyboard({ children }: { children: ReactNode }) {
  return <HostCtx.Provider value={null}><InfoCtx.Provider value={null}>{children}</InfoCtx.Provider></HostCtx.Provider>;
}

/** 화면 키보드가 있는 화면인가(있으면 입력칸 옆 '입력' 버튼을 없애고 키보드의 입력 키로 제출한다). */
export const useSoftKeyboardAvailable = () => useContext(HostCtx) !== null;

const CODE_ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const NUM_ROWS = ['123', '456', '789'];
const KO_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const EN_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function SoftKeyboard({ kind, startLang, targetEl, shown, onKey, onPressStart, onActivate, ref }: { kind: SoftKeyKind; startLang?: 'ko' | 'en'; targetEl: HTMLElement | null; shown: boolean; onKey: (key: SoftKey) => boolean | void; onPressStart: () => void; onActivate: () => void; ref: RefObject<HTMLDivElement | null> }) {
  const [lang, setLang] = useState<'ko' | 'en'>('en') // 영어판: 늘 영문 자판(한/영 키 없음);
  const [shift, setShift] = useState(false);
  // 입력칸이 바뀔 때마다 그 칸의 정답 언어로 시작한다(한/영 키로 바꾼 것은 다음 칸에 이어지지 않는다).
  useEffect(() => { if (targetEl) { setLang('en'); setShift(false); } }, [targetEl, startLang]);
  const keep = (e: { preventDefault: () => void }) => e.preventDefault();
  /**
   * 터치(아이패드 Safari 등): 손가락이 닿는 순간 브라우저가 입력칸 포커스를 빼앗는다 — pointerdown·mousedown을 막아도 소용없다.
   * 그래서 키보드 판에 touchstart를 직접(passive: false) 걸어 막는다(포커스가 그대로 남는다). 대신 뒤따르는 click이 오지 않으므로
   * 터치로 누른 키는 pointerup에서 처리하고, 혹시 click이 따라오면(일부 브라우저) 한 번만 처리되게 막는다.
   */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('touchstart', stop, { passive: false });
    return () => el.removeEventListener('touchstart', stop);
  }, [ref]);
  const touchDown = useRef<EventTarget | null>(null);
  const touchFired = useRef(0);
  const press = (k: SoftKey) => {
    if (onKey(k) === false) return; // 받지 않은 키(오답 표시 중 등): 소리 없음
    playSfx(k.type === 'char' ? 'type' : k.type);
    if (k.type === 'char' && shift) setShift(false);
  };
  // k: 보낼 키, 또는 상태만 바꾸는 동작(⇧·한/영).
  const key = (label: ReactNode, k: SoftKey | (() => void), opts: { cls?: string; aria?: string } = {}) => (
    <button key={opts.aria ?? String(label)} type="button" className={`skb-key${opts.cls ? ` ${opts.cls}` : ''}`} aria-label={opts.aria}
      aria-pressed={opts.aria === 'Shift' ? shift : undefined}
      disabled={!shown}
      onPointerDown={(e) => { keep(e); e.currentTarget.dataset.pressed = ''; touchDown.current = e.pointerType === 'mouse' ? null : e.currentTarget; }}
      onPointerLeave={(e) => { delete e.currentTarget.dataset.pressed; }}
      onPointerUp={(e) => {
        // 터치·펜: 누른 그 키 위에서 뗐을 때만 키를 보낸다(click은 터치에서 오지 않는다).
        delete e.currentTarget.dataset.pressed; // 터치에서는 :active가 안 먹으므로 눌림 표시를 직접 건다(data-pressed)
        if (e.pointerType === 'mouse' || touchDown.current !== e.currentTarget) return;
        touchDown.current = null;
        touchFired.current = Date.now();
        onActivate();
        if (typeof k === 'function') { playSfx('type'); k(); }
        else press(k);
      }}
      onPointerCancel={(e) => { delete e.currentTarget.dataset.pressed; touchDown.current = null; }}
      onClick={() => {
        if (Date.now() - touchFired.current < 700) return; // 방금 터치로 처리한 키
        onActivate();
        if (typeof k === 'function') { playSfx('type'); k(); }
        else press(k);
      }}>{label}</button>
  );
  const back = key(
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 7h15a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H12l-9-9z" /><path d="M16 12l8 8M24 12l-8 8" /></svg>,
    { type: 'back' }, { cls: 'skb-key--wide', aria: 'Delete' },
  );
  const enter = key('Enter', { type: 'enter' }, { cls: 'skb-key--wide skb-key--enter', aria: 'Enter' });
  let rows: ReactNode[];
  if (kind === 'numeric') {
    rows = [...NUM_ROWS.map((r) => <div key={r} className="skb-row">{[...r].map((c) => key(c, { type: 'char', ch: c }))}</div>),
      <div key="last" className="skb-row">{back}{key('0', { type: 'char', ch: '0' })}{enter}</div>];
  } else if (kind === 'code') {
    rows = CODE_ROWS.map((r, i) => (
      <div key={r} className="skb-row">
        {[...r].map((c) => key(c, { type: 'char', ch: c }))}
        {i === CODE_ROWS.length - 1 && <>{back}{enter}</>}
      </div>
    ));
  } else {
    const ko = lang === 'ko';
    const src = ko ? KO_ROWS : EN_ROWS;
    // 영어판: 한/영 키는 그리지 않는다(아래 language는 쓰지 않음).
    const language = key(ko ? '한/영 → A' : '한/영 → 가', () => {
      setLang(ko ? 'en' : 'ko');
      setShift(false);
    }, { cls: 'skb-key--lang', aria: '한/영' });
    rows = src.map((r, i) => (
      <div key={r} className="skb-row">
        {i === 2 && ko && key(<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5 5 16h6v10h10V16h6z" /></svg>, () => setShift((v) => !v), { cls: `skb-key--wide skb-key--shift${shift ? ' is-on' : ''}`, aria: 'Shift' })}
        {[...r].map((c) => {
          const ch = ko ? (shift && DUBEOL[c.toUpperCase()]) || DUBEOL[c] : c;
          return key(ch, { type: 'char', ch });
        })}
        {i === 1 && enter}
        {i === 2 && back}
      </div>
    ));
  }
  return (
    // 키 사이·둘레 빈 곳을 눌러도 입력칸 포커스를 빼앗지 않는다(키보드가 내려가지 않게).
    <div ref={ref} className="skb" data-kind={kind} data-lang={kind === 'text' ? lang : undefined} aria-hidden={!shown}
      role="group" aria-label="On-screen keyboard" data-testid="soft-keyboard" onPointerDownCapture={(e) => { if (shown && e.isPrimary && e.button === 0) onPressStart(); }}
      onPointerDown={keep} onMouseDown={keep}>
      {rows}
    </div>
  );
}
