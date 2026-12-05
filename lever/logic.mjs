// 레버 상태 기계. 시리얼·소켓을 모른다 — 입력(꽂힘·뽑힘·위치)을 받아 보낼 트리거 이름을 emit으로 돌려준다.
// "지금 레버 차례인가"는 여기서 보지 않는다. 본 것을 그대로 보고하고, 서버 이벤트의 guard가 거른다.

// switch.py가 찍는 줄. D32 = 아래쪽 스위치, D33 = 위쪽 스위치(ON = 눌림).
const LINE = /D32=(ON|OFF)\s+D33=(ON|OFF)/;

/** 시리얼 한 줄 → 'down' | 'up' | 'mid'. 줄이 깨졌거나 둘 다 ON(있을 수 없는 조합)이면 null. */
export function parseLine(line) {
  const m = LINE.exec(line);
  if (!m) return null;
  const down = m[1] === 'ON';
  const up = m[2] === 'ON';
  if (down && up) return null;
  return down ? 'down' : up ? 'up' : 'mid';
}

export const TRIGGER = { attached: 'lever:attached', detached: 'lever:detached', down: 'lever:down', up: 'lever:up', mid: 'lever:mid' };

/**
 * @param {{ emit: (trigger: string) => void, debounceMs?: number, baselineMs?: number }} options
 * - debounceMs: 새 위치가 이만큼 유지돼야 확정한다(접점 떨림).
 * - baselineMs: 꽂힌 뒤 이 시간 안에 온 첫 보고는 기준 위치로만 삼는다(당긴 채 꽂아도 당김으로 보지 않는다).
 */
export function createLever({ emit, debounceMs = 40, baselineMs = 3000 }) {
  let attached = false;
  let pos = 'mid';
  let pending = null; // { pos, timer }
  let baselineUntil = 0;

  const cancel = () => {
    if (pending) clearTimeout(pending.timer);
    pending = null;
  };
  // 위치가 바뀌는 에지에서만 한 번 보낸다(당기고 있어도 반복하지 않는다).
  const commit = (next) => {
    cancel();
    baselineUntil = 0;
    if (next === pos) return;
    pos = next;
    emit(TRIGGER[pos]);
  };

  return {
    get state() {
      return { attached, pos };
    },
    /** 거치대에 꽂힘. baseline이면 곧 올 첫 위치 보고를 기준선으로 삼는다. */
    attach({ baseline = false } = {}) {
      cancel();
      baselineUntil = baseline ? Date.now() + baselineMs : 0;
      if (attached) return;
      attached = true;
      emit(TRIGGER.attached);
    },
    /** 거치대에서 빠짐. 위치는 조용히 중립으로 돌린다(서버도 분리 때 중립으로 적는다). */
    detach() {
      cancel();
      baselineUntil = 0;
      pos = 'mid';
      if (!attached) return;
      attached = false;
      emit(TRIGGER.detached);
    },
    /** 스위치가 본 위치(떨릴 수 있다) — 디바운스 뒤 확정한다. */
    report(next) {
      if (baselineUntil) {
        const baseline = Date.now() <= baselineUntil;
        baselineUntil = 0;
        if (baseline) {
          cancel();
          pos = next;
          return;
        }
      }
      if (next === pos) return cancel();
      if (pending?.pos === next) return;
      cancel();
      pending = { pos: next, timer: setTimeout(() => commit(next), debounceMs) };
    },
    /** 수동 입력 — 바로 확정한다. */
    set(next) {
      commit(next);
    },
  };
}
