import { useState } from 'react';
import { GROUPS, SCREENS } from './registry';
import { ScaledFrame } from './ScaledFrame';
import { Placeholder } from './Placeholder';
import { HintCodeProvider } from '../components/ui/HintCode';
import { VoiceRevealProvider, type VoiceCut } from '../game/voiceReveal';
import { HINT_CODE_PREVIEW } from './hintCodePreview';

export const voicePreview = (): VoiceCut | null => {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const current = q.get('vcp');
  const upto = q.get('vcu');
  return current && upto ? { doc: 'preview', current, upto } : null;
};

/** 화면 비율 미리보기: 높이 720 고정, 폭 = 720 × 비율(StageFrame 범위 960~1560). URL `?ratio=4:3` 등으로 기억한다. */
const RATIOS = [['4:3', 960], ['3:2', 1080], ['16:10', 1152], ['16:9', 1280], ['2:1', 1440], ['19.5:9', 1560]] as const;
const readRatio = () => {
  const r = new URLSearchParams(window.location.search).get('ratio');
  return RATIOS.find(([k]) => k === r)?.[0] ?? '16:9';
};

export function ScreensPage({ screenId, onChange }: { screenId: string; onChange: (id: string) => void }) {
  const [ratio, setRatio] = useState<string>(readRatio);
  const stageW = RATIOS.find(([k]) => k === ratio)?.[1] ?? 1280;
  const pickRatio = (r: string) => {
    setRatio(r);
    const url = new URL(window.location.href);
    if (r === '16:9') url.searchParams.delete('ratio'); else url.searchParams.set('ratio', r);
    window.history.replaceState(null, '', url);
  };
  const entry = SCREENS.find((s) => s.id === screenId) ?? SCREENS[0];
  const Demo = entry.demo;
  // 화면 선택 상자와 같은 순서(묶음 순)로 앞뒤 화면을 오간다. 끝에서는 반대쪽 끝으로 돈다.
  const ordered = GROUPS.flatMap((g) => SCREENS.filter((s) => s.group === g));
  const at = Math.max(0, ordered.findIndex((s) => s.id === entry.id));
  const go = (step: number) => onChange(ordered[(at + step + ordered.length) % ordered.length].id);
  const prev = ordered[(at - 1 + ordered.length) % ordered.length];
  const next = ordered[(at + 1) % ordered.length];
  const navBtn = 'flex min-w-0 max-w-[40%] items-center gap-2 rounded border border-neutral-300 bg-white px-3 py-2 text-sm hover:bg-neutral-100';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="screen-select" className="text-sm font-medium">
          화면
        </label>
        <select
          id="screen-select"
          className="rounded border border-neutral-300 bg-white px-2 py-1 text-sm"
          value={entry.id}
          onChange={(e) => onChange(e.target.value)}
        >
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {SCREENS.filter((s) => s.group === g).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                  {s.demo ? '' : ' (미구현)'}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {entry.frame === 'landscape' && (
          <label className="flex items-center gap-1 text-sm">
            비율
            <select aria-label="화면 비율" className="rounded border border-neutral-300 bg-white px-2 py-1 text-sm" value={ratio} onChange={(e) => pickRatio(e.target.value)}>
              {RATIOS.map(([k, w]) => <option key={k} value={k}>{k} ({w}×720)</option>)}
            </select>
          </label>
        )}
        <span className="text-xs text-neutral-500">
          {entry.frame === 'portrait' ? '세로 390×844' : `가로 ${stageW}×720`} · 구현 {SCREENS.filter((s) => s.demo).length}/
          {SCREENS.length}
        </span>
        {entry.id === 'main-standby' && (
          <a className="ml-auto text-sm font-medium underline underline-offset-4" href="#/boot-sounds">
            부팅 효과음 비교
          </a>
        )}
        {entry.id === 't-login-lily' && (
          <a className="ml-auto text-sm font-medium underline underline-offset-4" href="#/login-comparison">
            디자인 비교
          </a>
        )}
      </div>
      <ScaledFrame key={`${entry.id}-${stageW}`} frame={entry.frame} width={stageW}>
        <HintCodeProvider value={HINT_CODE_PREVIEW[entry.id] ?? null}>
          {/* 낭독 한 줄씩 미리보기: 주소 끝 &vcp=<문단 id>&vcu=<읽은 줄 글>이면 그 자리까지만 보인다(game/voiceReveal). */}
          <VoiceRevealProvider value={voicePreview()}>{Demo ? <Demo /> : <Placeholder title={entry.title} frame={entry.frame} />}</VoiceRevealProvider>
        </HintCodeProvider>
      </ScaledFrame>
      <nav className="flex items-center justify-between gap-3" aria-label="화면 넘기기">
        <button type="button" className={navBtn} onClick={() => go(-1)} aria-label={`이전 화면: ${prev.title}`}>
          <span aria-hidden="true">◀</span>
          <span className="truncate text-neutral-600">{prev.title}</span>
        </button>
        <span className="shrink-0 text-xs text-neutral-500">
          {at + 1} / {ordered.length}
        </span>
        <button type="button" className={navBtn} onClick={() => go(1)} aria-label={`다음 화면: ${next.title}`}>
          <span className="truncate text-neutral-600">{next.title}</span>
          <span aria-hidden="true">▶</span>
        </button>
      </nav>
    </div>
  );
}
