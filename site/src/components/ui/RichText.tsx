import { useEffect, useState, type ReactNode } from 'react';
import { renamedTo, splitNames } from '../../game/rename';
import { PERSON_COLOR } from '../../game/types';

export type NameState = 'original' | 'glitching' | 'renamed';

const GLITCH_CHARS = '▓▒░█#@%&*/\\<>?';

/** 이름 한 조각. glitching이면 글자 단위로 지직거리다가 renamed가 되면 '에바'(인물색 유지). */
function NameSpan({ name, person, state, colored }: { name: string; person: keyof typeof PERSON_COLOR; state: NameState; colored: boolean }) {
  const [noise, setNoise] = useState(name);
  useEffect(() => {
    if (state !== 'glitching') return;
    const target = renamedTo(name);
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      // 앞 글자부터 하나씩 목표 글자로 굳어 가며 나머지는 무작위 기호.
      const len = Math.max(name.length, target.length);
      const settled = Math.floor(n / 3);
      let s = '';
      for (let i = 0; i < len; i++) s += i < settled ? (target[i] ?? '') : GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
      setNoise(s);
    }, 70);
    return () => window.clearInterval(t);
  }, [state, name]);
  const text = state === 'renamed' ? renamedTo(name) : state === 'glitching' ? noise : name;
  const color = colored || state !== 'original' ? PERSON_COLOR[person] : undefined;
  return (
    <span className={`fx-name name name-${person}`} data-person={person} data-name-state={state} data-glitching={state === 'glitching' || undefined} style={color ? { color } : undefined}>
      {text}
    </span>
  );
}

interface Mark {
  text: string;
  bold?: boolean;
  rainbow?: boolean;
}

/** `**굵게**`, `__다섯 색 밑줄__` 표기를 조각으로 나눈다. */
export function parseMarks(text: string): Mark[] {
  const out: Mark[] = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    if (m[1] !== undefined) out.push({ text: m[1], bold: true });
    else out.push({ text: m[2], rainbow: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** 이 글에 이름 조각이 몇 개 있는가(표기 제외). */
export const namesIn = (text: string) => parseMarks(text).reduce((n, m) => n + splitNames(m.text).filter((s) => s.person).length, 0);

export interface RichTextProps {
  text: string;
  /** 이름 치환 적용(모든 이름 → '에바', 색 유지). */
  renamed?: boolean;
  /** 이름을 늘 인물색으로(마지막 기록). */
  colorNames?: boolean;
  /** 이름 조각 순번의 시작값(여러 문단에 걸쳐 순번을 이어 가려면). */
  nameOffset?: number;
  /** 순번별 상태(몽타주 연출). 주면 renamed보다 우선한다. */
  nameState?: (index: number) => NameState;
}

/** 본문 한 줄: 굵게·다섯 색 밑줄 표기와 인물 이름(색·치환)을 그린다. */
export function RichText({ text, renamed = false, colorNames = false, nameOffset = 0, nameState }: RichTextProps) {
  let idx = nameOffset;
  const nodes: ReactNode[] = [];
  parseMarks(text).forEach((m, mi) => {
    const parts = splitNames(m.text, idx).map((s, si) => {
      if (!s.person) return <span key={si}>{s.text}</span>;
      idx++;
      const state: NameState = nameState ? nameState(s.nameIndex!) : renamed ? 'renamed' : 'original';
      return <NameSpan key={si} name={s.text} person={s.person} state={state} colored={colorNames} />;
    });
    nodes.push(
      m.bold ? (
        <strong key={mi}>{parts}</strong>
      ) : m.rainbow ? (
        <span key={mi} className="fx-rainbow" data-testid="rainbow-underline">
          {parts}
        </span>
      ) : (
        <span key={mi}>{parts}</span>
      ),
    );
  });
  return <>{nodes}</>;
}
