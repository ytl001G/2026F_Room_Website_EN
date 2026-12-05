import { createContext, useEffect, useState } from 'react';

/** 노아가 말하는 중(서버 fx ark-noah — 엔딩 레버 앞 노아 줄 구간, 2026-11-16): 에바 설계도의 『탈출』이 내내 「노아의 방주」. */
export const ArkNoahContext = createContext(false);

/** 엔딩부 「탈출」이 가끔 지직이며 비치는 말 — 노아가 레버를 탈출기 대신 우주선 전원에 이어 놓은 복선(2026-11-15). 레버 화면·에바 설계도(엔딩)가 같이 쓴다. */
export const ARK_WORD = "NOAH'S ARK"; // 영문판: 본문 자리도 영문(ESCAPE ↔ NOAH'S ARK)
export const ARK_WORD_EN = "NOAH'S ARK";
/** 지직임 사이 간격(ms, 이 범위에서 무작위) — 대부분은 「탈출」. */
export const ARK_GAP_MS = [4500, 9000] as const; // 2026-11-16: 3~6초 → 4.5~9초(1.5배 덜 자주)
/** 한 번 지직일 때의 깜빡임: [노아의 방주 ms, 탈출 ms, 노아의 방주 ms]. 두 번째 깜빡임은 절반쯤만 한다. 2026-11-16: 두 배로 길게(140·70·220 → 280·140·440), 다시 1.5배(→ 420·210·660). */
export const ARK_FLICKER_MS = [420, 210, 660] as const;

/** 지직임 한 번이 누구의 것인지: 노아(「노아의 방주」, 초록) / 에바(레버 화면에서만 — 「다른 방법은 언제나 있어.」, 파랑). */
export type ArkKind = 'noah' | 'eva';
/** 레버 화면: 노아 지직임이 이만큼 나올 때마다 그다음 한 번은 에바(2026-11-16). */
export const ARK_EVA_EVERY = 3;

/** on 동안 가끔 true가 되어 「탈출」 자리에 「노아의 방주」를 잠깐 비춘다. 한 화면의 여러 자리가 같은 값을 받아 같은 순간에 지직인다. */
export function useArkFlicker(on: boolean, gapMs: readonly [number, number] = ARK_GAP_MS): boolean {
  return useArkFlickerKind(on, gapMs, false) !== null;
}

/** useArkFlicker와 같은 때에 지직이되, eva면 노아 ARK_EVA_EVERY번마다 그다음 한 번은 'eva'. 꺼졌다 켜지면(노아가 말한 뒤 등) 다시 센다. */
export function useArkFlickerKind(on: boolean, gapMs: readonly [number, number] = ARK_GAP_MS, eva = true): ArkKind | null {
  const [ark, setKind] = useState<ArkKind | null>(null);
  const [gapMin, gapMax] = gapMs;
  useEffect(() => {
    if (!on) return;
    const timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    let count = 0;
    let kind: ArkKind = 'noah';
    const setArk = (v: boolean) => setKind(v ? kind : null);
    const cycle = () =>
      later(rand(gapMin, gapMax), () => {
        count += 1;
        kind = eva && count % (ARK_EVA_EVERY + 1) === 0 ? 'eva' : 'noah';
        setArk(true);
        const [first, gap, second] = ARK_FLICKER_MS;
        if (Math.random() < 0.5) {
          later(first, () => { setArk(false); cycle(); });
        } else {
          later(first, () => setArk(false));
          later(first + gap, () => setArk(true));
          later(first + gap + second, () => { setArk(false); cycle(); });
        }
      });
    cycle();
    return () => { timers.forEach((t) => window.clearTimeout(t)); setKind(null); };
  }, [on, gapMin, gapMax, eva]);
  return ark;
}

/**
 * 「탈출」 ↔ 초록 「노아의 방주」 자리(CSS minimal.css .lever-ark). 두 글을 다 두고 글자 크기 0↔1em로 바꿔 보인다(줄 폭이 따라 바뀌는 것도 버벅임).
 * noah: 내내 「노아의 방주」. flash: 잠깐(useArkFlicker) — 짧게 흔들리며 「노아의 방주」. 읽기는 부모의 aria-label(원래 문장)로.
 */
export function ArkWord({ noah = false, flash, testId, en = false }: { noah?: boolean; flash: boolean; testId?: string; /** 영문 자리: ESCAPE ↔ NOAH'S ARK(레버 화면 PLANET · ESCAPE LEVER, 2026-11-16). */ en?: boolean }) {
  return (
    <span className="lever-ark" data-noah={noah || undefined} data-flash={(!noah && flash) || undefined} data-testid={testId} aria-hidden="true">
      <span className="lever-ark__escape">ESCAPE</span>
      <span className="lever-ark__ark">{en ? ARK_WORD_EN : ARK_WORD}</span>
    </span>
  );
}
