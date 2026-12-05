import { createContext, useContext, type ReactNode } from 'react';
import { parseMarks, RichText } from '../components/ui/RichText';

/**
 * 낭독 문서의 한 줄씩 드러나기(2026-11-16). 서버가 음성 줄마다 read-highlight{paragraph, upto}를 보내면
 * 같은 낭독 묶음(문단 id 머리 c2·em·nh·lr·n2·nm… — 꼬리 번호 순)에서 지금 문단 앞은 다 보이고, 지금 문단은 upto 글이 끝나는 자리까지, 뒤는 숨는다.
 * 숨긴 글은 자리를 지킨 채 보이지 않는다(visibility) — 쪽 나눔·스크롤이 흔들리지 않는다. 낭독이 끝나거나(viz off·강조 해제) ui.reset이면 전부 보인다.
 */
export type VoiceCut = { doc: string; current: string; upto: string };
export const VoiceRevealContext = createContext<VoiceCut | null>(null);
export const VoiceRevealProvider = ({ value, children }: { value: VoiceCut | null; children: ReactNode }) => <VoiceRevealContext.Provider value={value}>{children}</VoiceRevealContext.Provider>;

export const voiceGroup = (id: string) => id.split('-')[0];
/** 묶음 안 순서: 'c2-3' → 3. 숫자가 아닌 꼬리(lr-sign 등)는 맨 뒤. */
const voiceRank = (id: string) => { const n = Number(id.split('-')[1]); return Number.isFinite(n) ? n : Infinity; };

export type VoicePart = { mode: 'full' } | { mode: 'hidden' } | { mode: 'cut'; upto: string };
export function voicePart(cut: VoiceCut | null, id: string): VoicePart {
  if (!cut || voiceGroup(id) !== voiceGroup(cut.current)) return { mode: 'full' };
  if (id === cut.current) return { mode: 'cut', upto: cut.upto };
  return voiceRank(id) > voiceRank(cut.current) ? { mode: 'hidden' } : { mode: 'full' };
}
export const useVoicePart = (id: string) => voicePart(useContext(VoiceRevealContext), id);

/** plain 안에서 upto가 끝나는 자리(공백은 무시하고 맞춘다). 못 찾으면 -1. */
export function cutIndex(plain: string, upto: string): number {
  const keep: number[] = [];
  let packed = '';
  for (let i = 0; i < plain.length; i++) if (!/\s/.test(plain[i])) { keep.push(i); packed += plain[i]; }
  const needle = upto.replace(/\s+/g, '');
  if (!needle) return -1;
  const at = packed.indexOf(needle);
  return at < 0 ? -1 : keep[at + needle.length - 1] + 1;
}

/** 표기(**굵게**·__무지개__)가 든 원문을 보이는 글 기준 cut 자리에서 둘로 나눈다(표기는 양쪽에서 다시 감싼다). */
export function splitMarked(text: string, cut: number): [string, string] {
  let pos = 0;
  let a = '';
  let b = '';
  for (const m of parseMarks(text)) {
    const wrap = (s: string) => (!s ? '' : m.bold ? `**${s}**` : m.rainbow ? `__${s}__` : s);
    const end = pos + m.text.length;
    if (end <= cut) a += wrap(m.text);
    else if (pos >= cut) b += wrap(m.text);
    else { a += wrap(m.text.slice(0, cut - pos)); b += wrap(m.text.slice(cut - pos)); }
    pos = end;
  }
  return [a, b];
}

/** 표기가 든 원문 한 문단을 지금 낭독에 맞춰 [보이는 글, 숨길 글]로. full이면 숨길 글이 ''. hidden이면 null. */
export function revealMarked(text: string, part: VoicePart): [string, string] | null {
  if (part.mode === 'hidden') return null;
  if (part.mode === 'full') return [text, ''];
  const plain = parseMarks(text).map((m) => m.text).join('');
  const cut = cutIndex(plain, part.upto);
  return cut < 0 ? [text, ''] : splitMarked(text, cut);
}

/** RichText를 낭독에 맞춰: 보이는 글 + 숨긴 나머지(.voice-rest). hidden이면 글은 그대로 두고 감싼 문단이 data-voice로 숨긴다. */
export function VoiceText({ text, part, renamed, colorNames }: { text: string; part: VoicePart; renamed?: boolean; colorNames?: boolean }) {
  const [shown, rest] = revealMarked(text, part) ?? [text, ''];
  return (
    <>
      <RichText text={shown} renamed={renamed} colorNames={colorNames} />
      {rest && <span className="voice-rest"><RichText text={rest} renamed={renamed} colorNames={colorNames} /></span>}
    </>
  );
}
export const voiceAttr = (part: VoicePart) => (part.mode === 'hidden' ? 'hidden' : part.mode === 'cut' ? 'reading' : undefined);

/** 조각(runs)으로 된 문단을 낭독에 맞춰 조각마다 [보이는 글, 숨길 글]로. hidden이면 null. */
export function revealRuns<T extends { text: string }>(runs: T[], part: VoicePart): { run: T; shown: string; rest: string }[] | null {
  if (part.mode === 'hidden') return null;
  const cut = part.mode === 'cut' ? cutIndex(runs.map((r) => r.text).join(''), part.upto) : -1;
  let pos = 0;
  return runs.map((run) => {
    const start = pos;
    pos += run.text.length;
    if (cut < 0 || pos <= cut) return { run, shown: run.text, rest: '' };
    if (start >= cut) return { run, shown: '', rest: run.text };
    return { run, shown: run.text.slice(0, cut - start), rest: run.text.slice(cut - start) };
  });
}
