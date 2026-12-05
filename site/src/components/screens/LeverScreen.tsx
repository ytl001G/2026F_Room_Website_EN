import { type ReactNode } from 'react';
import { ARK_FLICKER_MS, ARK_GAP_MS, ArkWord, useArkFlickerKind } from '../ui/ArkWord';
import { HeartbeatPulse } from '../fx/HeartbeatPulse';
import { GlitchLoop, GlitchOverlay } from '../fx/Glitch';
import { PERSON_COLOR } from '../../game/types';
import { LeverSlider } from '../ui/LeverSlider';
import { HintCodeSlot } from '../ui/HintCode';

export interface LeverScreenProps {
  armed: boolean;
  /** transition: 전환부 "탈출 준비 완료" / disabled: 비아가 꺼 버린 뒤 / final: LOVE 이후 최종 선택 대기 */
  stage: 'transition' | 'disabled' | 'final' | string;
  /** 레버가 거치대에 꽂혀 있는지(서버 state `main.lever.attached` — 실물 레버의 `lever:attached|detached`가 바꾼다). false면 연결 안내. */
  attached?: boolean;
  /** 레버 위치 표시(서버 state `main.lever.pos` — 실물 레버의 `lever:down|up|mid`가 바꾼다). */
  position?: 'up' | 'mid' | 'down';
  /**
   * 디버그 모드에서만 넘긴다: 실물 레버 대신 쓰는 버튼(연결·연결 해제·아래로·위로·중립). 버튼은 트리거만 보내고 연결·위치 표시는 서버 state가 바꾼다.
   * 없으면(플레이 화면) 버튼이 없다.
   */
  debug?: { onDown?: () => void; onUp?: () => void; onAttach?: () => void; onDetach?: () => void; onMid?: () => void };
  /** 레버 대기 6단계 이후: 심장 소리 박자로 화면이 희미하게 뛴다(클라이언트 타이머). */
  heartbeat?: boolean;
  /** 레버 수동활성 ON(운영자 `lever.buttons.on` — 실물 레버 고장 대비)일 때만 넘긴다: 화면 오른쪽에 끌어 움직이는 레버(LeverSlider)가 생기고, 놓은 자리로 lever:up|mid|down 트리거만 보낸다. */
  onMove?: (to: 'up' | 'down' | 'mid') => void;
  /** 엔딩 레버(final)에서 노아가 말하는 동안(환청 glitch who 'noah'): 제목의 「탈출」이 내내 「노아의 방주」로 머문다. */
  noahSpeaking?: boolean;
  /** 엔딩 레버(final)에서 다시 시도 뒤 레버를 내렸을 때(서버 fx lever-block, 2026-11-16): 에바 차례(「『행성』 레버」·「다른 방법은 언제나 있어.」)로 머물고 화면이 파랗게 계속 지직인다. */
  evaHold?: boolean;
  /** 레버 대기 단계 연출 중(서버 fx lever-cue, 2026-11-16): 「노아의 방주」·『행성』 지직임이 쉰다. 노아가 말하는 동안 머무는 「노아의 방주」는 그대로. */
  quiet?: boolean;
  /** 탈출 엔딩(레버를 내림, 서버 fx lever-escape, 2026-11-16): start — 에바 차례(『행성』 레버) 없이 노아 지직임만, ark — 「노아의 방주」·ESCAPE_ARK_TEXT로 고정. */
  escape?: 'start' | 'ark';
  children?: ReactNode;
}

const TEXT: Record<string, string> = {
  transition: 'ESCAPE ready — please pull the PLANET·ESCAPE lever down.',
  disabled: 'The PLANET·ESCAPE lever has been deactivated.',
  final: 'ESCAPE ready — please pull the PLANET·ESCAPE lever down.', // 엔딩(LOVE 뒤): 같은 안내를 흰색으로. 지직일 때만 NOAH_TEXT(2026-11-16)
};

const POSITION_LABEL = { up: 'up', mid: 'neutral', down: 'down' } as const;
/** 좌상단 연결 표시의 짧은 글(2026-11-15 — 레버는 늘 꽂혀 있어 긴 안내 문장은 뺐다). */
export const LEVER_ATTACHED_TEXT = 'Connected';
export const LEVER_DETACHED_TEXT = 'Disconnected';

export { ARK_WORD, ARK_GAP_MS } from '../ui/ArkWord';

const TITLE = 'PLANET·ESCAPE Lever';
/** 엔딩부 안내가 지직일 때(「노아의 방주」가 비칠 때·노아가 말하는 동안) 대신 뜨는 노아의 말투 — 초록(2026-11-16). */
export const NOAH_TEXT = "NOAH'S ARK ready — pull the lever. Now.";
/** 노아 지직임 세 번마다 그다음 한 번은 에바(2026-11-16): 파랑, 제목은 『행성』 레버만, 안내는 이 말. */
export const EVA_TEXT = "There's always another way.";
const EVA_TITLE = 'PLANET Lever';
/** 탈출 엔딩에서 「…『노아의 방주』로 전환합니다.」(17-07) 뒤 고정되는 안내 — 초록(2026-11-16). */
export const ESCAPE_ARK_TEXT = "Running Project NOAH'S ARK.";

/** 문장 속 「탈출」을 모두 ArkWord로 바꾼다(엔딩부만). 읽기는 부모의 aria-label(원래 문장). testId는 첫 자리에만. */
function withArk(text: string, glitch: boolean, noah: boolean, flash: boolean, testId: string): ReactNode {
  if (!glitch) return text;
  return text.split('ESCAPE').flatMap((part, i) => (i === 0 ? [part] : [
    <ArkWord key={i} noah={noah} flash={flash} testId={i === 1 ? testId : undefined} />,
    part,
  ]));
}

/**
 * 레버 안내(§4.5). 가운데 크게: 제목 · 상태 문구(+ 수동활성이면 오른쪽에 끌어 움직이는 레버). 좌상단에 작은 연결 표시(초록 점 연결됨 / 빨강 점 연결 끊김). 위치 표시는 그리지 않는다. 실물 레버가 `lever:down|up|mid|attached|detached`를 보낸다.
 * 레버 위치 표시(`position`), `heartbeat`면 심장박동 펄스. fx freeze·orange-v·memo-flash·lever-ring·shutdown은 GameApp의 연출 레이어가 위에 겹친다.
 */
export function LeverScreen({ armed, stage, attached = true, position = 'mid', heartbeat = false, debug, onMove, noahSpeaking = false, evaHold = false, quiet = false, escape, children }: LeverScreenProps) {
  const glitch = stage === 'final'; // 엔딩부(LOVE 이후 최종 선택 대기)에서만 「탈출」 자리가 「노아의 방주」로 바뀐다
  const hold = glitch && evaHold; // 다시 시도 뒤 내림: 에바 차례로 머문다(노아 환청이 겹쳐도 에바가 앞선다)
  const ark = glitch && escape === 'ark' && !hold; // 탈출 엔딩 17-07 뒤: 「노아의 방주」로 고정
  const noah = glitch && (noahSpeaking || ark) && !hold; // 노아가 말하는 동안은 내내 「노아의 방주」
  const kind = useArkFlickerKind(glitch && !noahSpeaking && !hold && !quiet && !ark, ARK_GAP_MS, !escape); // 그 밖에는 가끔 잠깐 지직 — 노아 세 번마다 한 번은 에바(탈출 엔딩 중에는 에바 없음)
  const flash = kind === 'noah';
  const eva = hold || kind === 'eva';
  return (
    <section className="mn-screen mm-lever" data-screen="lever" data-armed={armed} data-stage={stage} data-attached={attached}>
      {heartbeat && <HeartbeatPulse />}
      {/* 「노아의 방주」가 비치는 동안 화면도 노아 초록으로 지직인다(2026-11-16 — 환청 지직거림과 같은 GlitchOverlay, 노아 색). 깜빡일 때마다 새로 찢긴다. */}
      {flash && <div className="fx-layer" data-testid="lever-ark-glitch"><GlitchOverlay color={PERSON_COLOR.noah} durationMs={ARK_FLICKER_MS[2]} /></div>}
      {/* 에바 차례: 같은 지직거림을 에바 파랑으로. */}
      {kind === 'eva' && <div className="fx-layer" data-testid="lever-eva-glitch"><GlitchOverlay color={PERSON_COLOR.eva} durationMs={ARK_FLICKER_MS[2]} /></div>}
      {/* 다시 시도 뒤 내림: 파란 지직거림이 풀릴 때까지 계속(환청 지직거림과 같은 GlitchLoop). */}
      {hold && <div className="fx-layer" data-testid="lever-eva-hold"><GlitchLoop color={PERSON_COLOR.eva} /></div>}
      {/* 가운데: 제목 · 안내 · 연결 상태(+ 수동활성이면 올리기·내리기). 레버 그림은 두지 않는다. */}
      <div className="mm-lever__panel">
        {/* 영문 줄의 ESCAPE도 한글 「탈출」과 같은 순간에 초록 NOAH'S ARK로(2026-11-16). */}
        <p className="mm-lever__eyebrow" aria-label="PLANET · ESCAPE LEVER">{eva ? <><span className="mm-lever__eva">PLANET</span> LEVER</> : glitch ? <>PLANET · <ArkWord en noah={noah} flash={flash} testId="lever-ark-en" /> LEVER</> : 'PLANET · ESCAPE LEVER'}</p>
        {/* 2026-11-15: 「최종 제어 레버」 → 「『행성·탈출』 레버」(화면 글자만 — 음성 대사는 lines.md 그대로) */}
        <h1 className="mm-lever__title" aria-label={TITLE} data-eva={eva || undefined}>{eva ? <span className="mm-lever__eva" aria-hidden="true">{EVA_TITLE}</span> : withArk(TITLE, glitch, noah, flash, 'lever-ark')}</h1>
        {/* 엔딩부 안내는 흰색. 「노아의 방주」가 비치는 동안만 줄 전체가 노아의 말투(초록, 흔들림)로 바뀐다 — 읽기 이름은 원래 안내 그대로. */}
        <p className="mm-lever__state" aria-label={ark ? ESCAPE_ARK_TEXT : TEXT[stage] ?? ''} data-noah={(glitch && (noah || flash)) || undefined} data-flash={(glitch && !noah && flash) || undefined} data-eva={eva || undefined} data-testid="lever-state">
          {eva ? <span className="mm-lever__eva" aria-hidden="true">{EVA_TEXT}</span> : ark ? <span className="mm-lever__noah" aria-hidden="true">{ESCAPE_ARK_TEXT}</span> : glitch && (noah || flash) ? <span className="mm-lever__noah" aria-hidden="true">{NOAH_TEXT}</span> : TEXT[stage] ?? ''}
        </p>
        {/* 위치 표시는 화면에 그리지 않는다(2026-11-14) — 상태만 남겨 둔다(테스트·디버그용). */}
        <span hidden data-testid="lever-position" data-position={position} aria-label={`Lever position: ${POSITION_LABEL[position]}`} />
      </div>
      {/* 좌상단 작은 연결 표시: 점(초록·빨강) + 짧은 글. */}
      <p className="mm-lever__conn" data-testid="lever-link" data-on={attached} role="status" aria-live="polite">
        <span className="mm-lever__dot" aria-hidden="true" />
        {attached ? LEVER_ATTACHED_TEXT : LEVER_DETACHED_TEXT}
      </p>
      {onMove && !debug && (
        // 오른쪽: 끌어 움직이는 화면 레버(수동활성).
        <div className="mm-lever__manual" aria-label="Manual lever control">
          <LeverSlider position={position} onMove={onMove} />
          <p className="mm-lever__hint">Drag the handle to move it.</p>
        </div>
      )}
      {debug && (
        <div className="mn-debug" aria-label="레버 테스트 버튼">
          <button type="button" className="mn-btn" onClick={() => debug.onAttach?.()}>
            레버 연결
          </button>
          <button type="button" className="mn-btn" onClick={() => debug.onDetach?.()}>
            레버 연결 해제
          </button>
          <button type="button" className="mn-btn" disabled={!armed} onClick={() => debug.onDown?.()}>
            레버 아래로
          </button>
          <button type="button" className="mn-btn" disabled={!armed} onClick={() => debug.onUp?.()}>
            레버 위로
          </button>
          <button type="button" className="mn-btn" disabled={!armed} onClick={() => debug.onMid?.()}>
            레버 중립
          </button>
        </div>
      )}
      {stage === 'final' && <HintCodeSlot name="lever" />}
      {children}
    </section>
  );
}
