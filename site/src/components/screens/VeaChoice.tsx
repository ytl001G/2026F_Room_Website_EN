import { useEffect, useRef, useState } from 'react';

/** 선택지 종류(서버 state `main.lever.choice`): restart = 9-03 뒤 '그래'·'다시 켜줘', explore = 9-05 뒤 '예'·'아니요', found = 9-09 뒤 '찾았어'·'못 찾겠어 다시 알려줘'. */
export type VeaChoiceKind = 'restart' | 'explore' | 'found';

const OPTIONS: Record<VeaChoiceKind, { id: string; label: string }[]> = {
  restart: [
    { id: 'ok', label: 'Okay' },
    { id: 'again', label: 'Turn it back on' },
  ],
  explore: [
    { id: 'yes', label: 'Yes' },
    { id: 'no', label: 'No' },
  ],
  found: [
    { id: 'found', label: 'Found it' },
    { id: 'findAgain', label: "Can't find it. Tell me again" },
  ],
};

/**
 * 비아 소개 중 메인에 뜨는 선택지. 한 줄에 하나씩 '>…'.
 * 클릭하거나, 화살표(위·아래·좌·우)나 Tab으로 고르고 Enter. 누르면 트리거만 보내고 모두 잠근다 — 서버가 다음으로 넘어가면 state가 걷는다.
 * 종류가 바뀌면(GameApp이 key로 새로 그린다) 고른 줄·잠금이 처음으로 돌아간다.
 */
export function VeaChoice({ kind, onPick }: { kind: VeaChoiceKind; onPick: (id: string) => void }) {
  const options = OPTIONS[kind];
  const [picked, setPicked] = useState(false);
  const [sel, setSel] = useState(0);
  const pickedRef = useRef(false);
  const pick = (id: string) => {
    if (pickedRef.current) return;
    pickedRef.current = true;
    setPicked(true);
    onPick(id);
  };
  const selRef = useRef(sel);
  selRef.current = sel;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pickedRef.current) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation(); // 레버 화면의 화살표 처리(LeverSlider)보다 먼저 받는다
        const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey);
        setSel((s) => (s + (back ? options.length - 1 : 1)) % options.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        pick(options[selRef.current].id);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="mm-vea-choice" data-testid="vea-choice" data-kind={kind} role="group" aria-label="Reply to Vea">
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          className="mm-vea-choice__opt"
          data-testid={`vea-choice-${o.id}`}
          data-selected={sel === i || undefined}
          disabled={picked}
          onMouseEnter={() => setSel(i)}
          onClick={() => pick(o.id)}
        >
          <span aria-hidden="true">&gt;</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}
