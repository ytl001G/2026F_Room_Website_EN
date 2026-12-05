import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { LAST_RECORD_TEXT, MONTAGE_CARDS } from '../../game/docText';
import { namesIn, RichText, type NameState } from '../ui/RichText';
import { FX_MS } from './timing';

/** 문단마다 이름 순번 시작값. */
function offsets(lines: string[]) {
  const out: number[] = [];
  let n = 0;
  for (const l of lines) {
    out.push(n);
    n += namesIn(l);
  }
  return { out, total: n };
}

/**
 * 이름을 하나씩 바꾸는 시계: k번째 이름은 k*stepMs에 지직거리기 시작해 glitchMs 뒤 '에바'가 된다.
 * 모두 바뀌고 holdMs가 지나면 onDone.
 */
function useRenameClock(total: number, stepMs: number, glitchMs: number, holdMs: number, onDone?: () => void, delayMs = FX_MS.renameDelay) {
  const [t, setT] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const end = delayMs + Math.max(0, total - 1) * stepMs + glitchMs + holdMs;
  useEffect(() => {
    const start = Date.now();
    const tick = window.setInterval(() => setT(Date.now() - start), 50);
    const fin = window.setTimeout(() => doneRef.current?.(), end);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(fin);
    };
  }, [end]);
  // 처음 delayMs 동안은 원래 이름 그대로 가만히 둔다.
  const at = t - delayMs;
  const state = (k: number): NameState => (at >= k * stepMs + glitchMs ? 'renamed' : at >= k * stepMs ? 'glitching' : 'original');
  return state;
}

/** fx rename-last-record: '마지막 기록'이 전체 화면으로 다시 뜨고, 인물 이름이 1초 남짓 안에 잇달아 글자 단위로 지직거리며 '에바'로 바뀐다(글자색 유지). */
function LastRecordRename({ spanMs, onDone }: { spanMs: number; onDone?: () => void }) {
  const lines = LAST_RECORD_TEXT.paragraphs;
  const { out, total } = useMemo(() => offsets(lines.map((p) => p.text)), [lines]);
  const state = useRenameClock(total, total > 1 ? spanMs / (total - 1) : 0, FX_MS.renameGlitch, FX_MS.renameHold, onDone);
  // 릴리의 컴퓨터 '마지막 기록' 창(DocumentDialog paper — wide·ui, 릴리 보라)과 같은 모양으로 그린다. 플레이어가 읽은 그 창의 글이 그대로 바뀌는 것처럼 보이게(2026-11-13).
  // 서명(lr-sign)도 창과 같이 왼쪽 정렬·에바색(.paper [data-paragraph='lr-sign']).
  return (
    <div className="paper rt-scope fx-montage__paper" data-size="wide" data-face="ui" role="document" aria-label="Last record" style={{ '--rt-tint': 'var(--c-lily)' } as CSSProperties}>
      <div className="paper__body">
        <div className="fx-rich">
          {lines.map((p, i) => (
            <div key={p.id}>
              <p className="mn-text fx-doc-p" data-paragraph={p.id}>
                <RichText text={p.text} colorNames nameOffset={out[i]} nameState={state} />
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** fx rename-all-records: 오래된 기억·보고서·노아의 기록·에바의 메모 발췌가 차례로 스쳐 가며 이름이 모두 '에바'로 바뀐다. */
function AllRecordsRename({ cardMs, onDone }: { cardMs: number; onDone?: () => void }) {
  const [card, setCard] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const c = MONTAGE_CARDS[card];
  // 마지막 장(slow)은 이름 수만큼 늘어난다: 이름마다 montageSlowName + 머무는 시간.
  const ms = c.slow ? FX_MS.renameDelay + [c.title, ...c.lines].reduce((n, l) => n + namesIn(l), 0) * FX_MS.montageSlowName + FX_MS.montageSlowHold : cardMs;
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (card + 1 < MONTAGE_CARDS.length) setCard(card + 1);
      else doneRef.current?.();
    }, ms);
    return () => window.clearTimeout(t);
  }, [card, ms]);
  return <MontageCard key={card} title={c.title} tint={c.tint} color={c.color} lines={c.lines} cardMs={cardMs} slow={c.slow} />;
}

/** 성(姓): 이름이 '에바'로 바뀔 때 함께 지워진다('오펠리아 그린, 에바 펠로노르' → '에바, 에바'). */
// 영문판: 성은 이름(Ophelia·Eva) 바로 뒤의 대문자로 시작하는 낱말 — 철자를 고정하지 않는다.
const SURNAME = ' 그린| 펠로노르|(?<=Ophelia|Eva) [A-Z][a-z]+';
const LINE_RE = new RegExp(`(에바|\\bEva\\b|${SURNAME})`);
const LINE_ME_RE = new RegExp(`(에바|\\bEva\\b|${SURNAME}|나도\\.|\\bme\\.)`);

function SurnameSpan({ text, state }: { text: string; state: NameState }) {
  const [noise, setNoise] = useState(text);
  useEffect(() => {
    if (state !== 'glitching') return;
    const t = window.setInterval(() => setNoise(' ' + [...text.trim()].map(() => '▓▒░#%*'[Math.floor(Math.random() * 6)]).join('')), 70);
    return () => window.clearInterval(t);
  }, [state, text]);
  if (state === 'renamed') return null;
  return <span data-surname={text.trim()}>{state === 'glitching' ? noise : text}</span>;
}

/**
 * 한 줄. 이름 치환 대상이 아닌 '에바'(본인 이름)는 카드 색과 상관없이 에바색(파랑)으로 칠하고,
 * 성(그린·펠로노르)은 바로 앞 이름(앞에 없으면 줄의 첫 이름)과 함께 지직거리다 지워진다.
 */
function MontageLine({ text, offset, state, colorNames = false }: { text: string; offset: number; state: (k: number) => NameState; colorNames?: boolean }) {
  // 마지막 장의 '…그리고 나도.': 이름들이 모두 바뀐 다음 차례에 '나'가 잠시 빛난다(이름처럼 바뀌지는 않는다).
  const parts = text.split(colorNames ? LINE_ME_RE : LINE_RE);
  let o = offset;
  return (
    <>
      {parts.map((part, i) => {
        if (part === '에바' || part === 'Eva') return <span key={i} style={{ color: 'var(--c-eva)' }}>{part}</span>;
        if (part === '나도.' || part === 'me.') return <span key={i}><span className="fx-me" data-glow={state(o) !== 'original' || undefined}>{part === 'me.' ? 'me' : '나'}</span>{part === 'me.' ? '.' : '도.'}</span>;
        if (i % 2 === 1 && part.startsWith(' ')) return <SurnameSpan key={i} text={part} state={state(Math.max(offset, o - 1))} />;
        const at = o;
        o += namesIn(part);
        return <RichText key={i} text={part} nameOffset={at} nameState={state} colorNames={colorNames} />;
      })}
    </>
  );
}

function MontageCard({ title, tint, color, lines, cardMs, slow }: { title: string; tint: string; color?: string; lines: string[]; cardMs: number; slow?: boolean }) {
  // 제목의 이름('노아의 기록')도 같은 순번에 넣어 본문과 함께 바꾼다 — out[0]이 제목.
  const { out, total } = useMemo(() => offsets([title, ...lines]), [title, lines]);
  // 보통 장은 이름을 거의 한꺼번에(0.2초 안에 잇달아) 바꾼다. 마지막 장(slow)은 하나씩, 이름마다 montageSlowName 동안 지직거리다 바뀐다.
  const glitch = slow ? FX_MS.montageSlowName : Math.min(FX_MS.renameGlitch, cardMs * 0.3);
  const step = slow ? FX_MS.montageSlowName : total > 1 ? Math.min(60, 200 / (total - 1)) : 0;
  const state = useRenameClock(total, step, glitch, cardMs, undefined);
  return (
    <div className="fx-montage__sheet fx-montage__card" data-testid="montage-card" style={{ color, '--rt-tint': tint } as CSSProperties}>
      <h2 className="fx-montage__title" style={{ color: 'var(--rt-on)' }}>
        <MontageLine text={title} offset={out[0]} state={state} colorNames={slow} />
      </h2>
      {lines.map((l, i) => (
        <p key={i} style={{ margin: '0 0 6px' }}>
          <MontageLine text={l} offset={out[i + 1]} state={state} colorNames={slow} />
        </p>
      ))}
    </div>
  );
}

/**
 * 이름 치환 몽타주(component-spec §7.6). 서버가 기다리는 연출 두 개를 기기와 상관없이 전체 화면으로 그린다(서버가 보내는 기기가 메인이든 릴리 패드든).
 * phase last-record → 마지막 기록의 이름을 하나씩, phase all-records → 다른 기록 발췌 몽타주. 끝나면 `onDone`(ack).
 * 문서 하나가 바뀌는 시간은 FX_MS.renameSpan·renameGlitch·renameHold·montageCard로 조정한다.
 */
export function RenameMontage({ phase, onDone, spanMs = FX_MS.renameSpan, cardMs = FX_MS.montageCard }: { phase: 'last-record' | 'all-records'; onDone?: () => void; spanMs?: number; cardMs?: number }) {
  return (
    // 바탕은 차분한 어둠 + 느리게 흐르는 잔 노이즈·주사선(fx.css .fx-montage). 깜박이는 글리치는 이름 글자에만 쓴다.
    <div className="fx-montage" data-testid="rename-montage" data-phase={phase}>
      {phase === 'last-record' ? <LastRecordRename spanMs={spanMs} onDone={onDone} /> : <AllRecordsRename cardMs={cardMs} onDone={onDone} />}
    </div>
  );
}
