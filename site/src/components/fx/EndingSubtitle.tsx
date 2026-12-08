import { useEffect, useState } from 'react';

/** 한 줄을 두 번에 나눠 띄우는 지점(대사 params.splits[줄 인덱스]): at = 글자 위치(자막 글 기준), ms = 줄이 시작된 뒤 뒷부분으로 넘어가는 시각. tools/subtitle-lab에서 정한다. */
export interface SubtitleSplit {
  at: number;
  ms: number;
}

/** `<span …>글</span>`의 글을 at에서 둘로 나눈다(같은 span — 색·이름 그대로). 안에 다른 태그가 있으면 나누지 않는다. */
export function splitLine(html: string, at: number): [string, string] | null {
  const m = /^(<span[^>]*>)([^<]*)(<\/span>)$/.exec(html);
  if (!m || at <= 0 || at >= m[2].length) return null;
  return [m[1] + m[2].slice(0, at).trimEnd() + m[3], m[1] + m[2].slice(at).trimStart() + m[3]];
}

const splitOf = (params: Record<string, unknown> | undefined, lineIndex: number | undefined): SubtitleSplit | null => {
  const s = (params?.splits as Record<string, unknown> | undefined)?.[String(lineIndex)] as Partial<SubtitleSplit> | undefined;
  return s && Number.isInteger(s.at) && typeof s.ms === 'number' && s.ms >= 0 ? { at: s.at!, ms: s.ms } : null;
};

/**
 * 엔딩 자막(메인): 서버가 고백~엔딩 대사 줄에 붙인 `sp-end` 줄만 "이름: 대사"로 보인다(색·이름 규칙은 Player 자막 CSS = `css`).
 * Player 자막 상자는 줄이 끝나는 즉시 글을 지워 서서히 사라지게 할 수 없다 — 메인이 자막 자리를 맡아(renders.subtitle) 직접 그린다.
 * 줄이 끝나면(null·쉼 줄) 마지막 글을 남긴 채 서서히 흐려지고, 다음 줄이 오면 서서히 나타난다.
 * 두 줄로 넘어가는 긴 줄은 대사 params.splits대로 앞부분 → (ms 뒤) 뒷부분으로 나눠 띄운다.
 */
export function EndingSubtitle({ html, css, params, lineIndex }: { html: string | null; css: string; params?: Record<string, unknown>; lineIndex?: number }) {
  // 영어판: 음성은 한국어라 모든 대사 줄에 자막을 띄운다(화면에 글로 뜨는 에바의 메모 sp-memo·쉼 줄 sp-empty는 빼고).
  const live = html && /\bsp\b/.test(html) && !/\bsp-(memo|empty)\b/.test(html) ? html : null;
  const split = live ? splitOf(params, lineIndex) : null;
  const parts = live && split ? splitLine(live, split.at) : null;
  const [part, setPart] = useState(0);
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => {
    setPart(0);
    if (!parts || !split) return;
    const t = window.setTimeout(() => setPart(1), split.ms);
    return () => window.clearTimeout(t);
  }, [live, lineIndex, split?.at, split?.ms]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = live ? (parts ? parts[part] : live) : null;
  useEffect(() => {
    if (current) setLast(current);
  }, [current]);
  const text = current ?? last;
  if (!text) return null;
  return (
    <div className="end-sub" data-testid="ending-subtitle" data-visible={current ? true : undefined} role="status" aria-live="polite">
      {css && <style>{css}</style>}
      {/* 줄(또는 나눈 부분)이 바뀔 때마다 새로 붙여 글이 서서히 떠오르게 한다(사라질 때는 같은 글이라 그대로 흐려진다). */}
      <p key={text} className="end-sub__line" dangerouslySetInnerHTML={{ __html: text }} />
    </div>
  );
}
