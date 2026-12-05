import { useSyncExternalStore } from 'react';

/**
 * 디버그 모드(테스트 버튼·개발용 토스트·DEBUG 배지). RoomKit 진행에는 영향을 주지 않는다.
 * 켜지는 조건: URL `?debug=1`(개발 빌드만 — 운영 빌드는 쇼케이스만 연다) 또는 서버 플래그(`debug.set` 메시지 → `setServerDebug`). 서버 값은 세션 변수 `vars.debug`라
 * 새로고침하면 `client:sync` 트리거로 다시 받는다(sessionStorage는 쓰지 않는다). `ui.reset`으로는 지워지지 않는다.
 * `window.pe.setDebug(on)`은 이 기기에서만 덮어쓴다(null이면 해제).
 */

/** URL `?debug=1`만 본다. 쇼케이스 진입은 서버 플래그와 무관하게 URL로만 연다. */
export const urlDebug = (search = window.location.search) => new URLSearchParams(search).get('debug') === '1';

let serverFlag = false;
let localOverride: boolean | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** 지금 디버그 모드인가(로컬 덮어쓰기 > URL 또는 서버 플래그). */
export function debugEnabled(): boolean {
  if (localOverride !== null) return localOverride;
  // 운영 빌드에서는 URL로 게임 디버그(정답 버튼)를 켜지 않는다 — 플레이어가 주소창에 붙일 수 있다. 서버 debug.on은 그대로.
  return serverFlag || (!import.meta.env.PROD && typeof window !== 'undefined' && urlDebug());
}

/** 서버 `debug.set {on}` 반영. */
export function setServerDebug(on: boolean) {
  if (serverFlag === on) return;
  serverFlag = on;
  emit();
}

/** 이 기기에서만 켜고 끈다(`window.pe.setDebug`·테스트). null이면 덮어쓰기를 풀고 URL·서버 값을 따른다. */
export function setLocalDebug(on: boolean | null) {
  if (localOverride === on) return;
  localOverride = on;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 디버그 모드 구독(켜고 끌 때 다시 그린다). */
export const useDebug = () => useSyncExternalStore(subscribe, debugEnabled, () => false);
