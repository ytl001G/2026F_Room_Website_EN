import { useEffect, useRef, useState } from 'react';

/** Player가 넘겨주는 자막 자리(renders.subtitle) 한 줄. */
export interface SubtitleLine {
  html: string;
  css: string;
  params: Record<string, unknown>;
  lineIndex: number;
  lineCount: number;
}

/** 한 파일로 이은 줄 묶음에서 끊고 들어오는 줄(서버 대사 params.joins[앞 줄 인덱스]). ms = 앞 줄이 시작된 뒤 이 줄이 들어오는 시각. */
export interface SubtitleJoin {
  ms: number;
  line: number;
  html: string;
  /** 그 경계에서 이 방에 낼 화면 연출(서버 cue에서 옮겨 온 fx 메시지 값 — name·params). */
  fx: { name: string; params?: Record<string, unknown> }[];
}

export const joinsOf = (sub: SubtitleLine | null | undefined): SubtitleJoin[] => {
  const js = (sub?.params?.joins as Record<string, unknown> | undefined)?.[String(sub?.lineIndex)];
  if (!Array.isArray(js)) return [];
  return js.filter((j): j is SubtitleJoin => typeof j?.ms === 'number' && j.ms >= 0 && Number.isInteger(j.line) && typeof j.html === 'string');
};

/**
 * 끊고 들어오는 대사(2026-11-18): Player는 줄 파일을 바꿀 때마다 0.4~0.5초 쉬어서, 서로 말을 끊는 줄들은 한 파일에 이어 담았다(서버 tools/roomkit/dialogue-joins.json).
 * 그 줄이 재생되는 동안 params.joins의 ms마다 뒤 줄의 자막(html·lineIndex)으로 바꿔 돌려주고, 그 경계의 fx를 onFx로 낸다.
 * 뒤 줄은 음원 없는 1ms 줄이라 Player가 곧 그 줄을 보내 오는데, 그때는 이미 같은 줄이라 화면이 다시 바뀌지 않는다.
 */
export function useJoinedSubtitle(sub: SubtitleLine | null | undefined, onFx: (fx: SubtitleJoin['fx'][number]) => void): SubtitleLine | null {
  const [part, setPart] = useState(0);
  const onFxRef = useRef(onFx);
  onFxRef.current = onFx;
  const joins = joinsOf(sub);
  const key = sub ? `${sub.lineIndex}|${sub.html}` : '';
  useEffect(() => {
    setPart(0);
    if (!joins.length) return;
    const ts = joins.map((j, k) => window.setTimeout(() => {
      setPart(k + 1);
      j.fx?.forEach((f) => onFxRef.current(f));
    }, j.ms));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!sub) return null;
  const j = part > 0 ? joins[part - 1] : undefined;
  return j ? { ...sub, html: j.html, lineIndex: j.line } : sub;
}
