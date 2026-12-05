/**
 * 인물 이름 치환(component-spec §2.6). 릴리의 고백 뒤(fx rename-applied) 모든 기록 속 인물 이름이 '에바'로 바뀐다.
 * 바뀐 글자는 원래 인물의 상징색을 그대로 유지한다. 원래 '에바'였던 글자는 그대로 둔다.
 */
import type { Person } from './types';

/** 찾을 이름(긴 것부터). '펠'은 오펠리아의 애칭 — '에바 펠로노르'의 '펠로노르'는 제외한다. */
const NAME_RE = /(알렉산더|알렉스|오펠리아|노아|릴리|ALEX|OPHELIA|NOAH|LILY|\bAlexander\b|\bAlex\b|\bOphelia\b|\bNoah\b|\bLily\b|펠(?!로노르))/g;

const PERSON_OF: Record<string, Person> = {
  알렉산더: 'alex',
  알렉스: 'alex',
  ALEX: 'alex',
  Alexander: 'alex',
  Alex: 'alex',
  오펠리아: 'ophelia',
  OPHELIA: 'ophelia',
  Ophelia: 'ophelia',
  펠: 'ophelia',
  노아: 'noah',
  NOAH: 'noah',
  Noah: 'noah',
  릴리: 'lily',
  LILY: 'lily',
  Lily: 'lily',
};

export interface TextSegment {
  text: string;
  /** 인물 이름 조각이면 그 인물. */
  person?: Person;
  /** 이름 조각의 순번(문서 안에서 0부터) — 몽타주가 하나씩 바꿀 때 쓴다. */
  nameIndex?: number;
}

/** 본문을 이름 조각과 나머지로 나눈다. `startIndex`부터 이름 순번을 매긴다. */
export function splitNames(text: string, startIndex = 0): TextSegment[] {
  const out: TextSegment[] = [];
  let last = 0;
  let idx = startIndex;
  for (const m of text.matchAll(NAME_RE)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ text: m[0], person: PERSON_OF[m[0]], nameIndex: idx++ });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** 이름 조각 수. */
export const countNames = (text: string) => [...text.matchAll(NAME_RE)].length;

/** 치환 결과 글자: 한글 이름은 '에바', 영문 대문자 이름은 'EVA', 영문 이름(Alex…)은 'Eva'. */
export const renamedTo = (name: string) => (/^[A-Z]+$/.test(name) ? 'EVA' : /^[A-Za-z]+$/.test(name) ? 'Eva' : '에바');

/** enabled면 모든 인물 이름을 '에바'로 바꾼 조각들(색은 person으로 유지). */
export function renameText(text: string, enabled: boolean): TextSegment[] {
  const segs = splitNames(text);
  return enabled ? segs.map((s) => (s.person ? { ...s, text: renamedTo(s.text) } : s)) : segs;
}
