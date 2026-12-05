import { useEffect, useState } from 'react';
import type { Lock } from '../../game/content';
import { FX_MS } from '../fx/timing';
import { ProgressBar, Waveform } from '../fx/Waveform';
import { MinimalDialog } from './MinimalDialog';
import { PERSON_COLOR } from '../../game/types';
import { PasswordForm, type PasswordResult } from './PasswordDialog';

export type TransmitStep = 'code' | 'ready' | 'running' | 'done';
export type BrainwavePhase = 'start' | 'flatline' | 'end' | null;

export interface TransmitScreenProps {
  step: TransmitStep;
  brainwave?: BrainwavePhase;
  /** 코드 단계의 잠금(머리띠 장치 코드, 시스템 테마). */
  lock?: Lock;
  onCode?: (result: PasswordResult) => void;
  onClose?: () => void;
  /** 디버그 모드: 코드 단계에 **정답 처리** 버튼. */
  debug?: boolean;
  /** 코드 정답 뒤 잠금 해제 연출 길이(PasswordForm `successMs`). 0이면 바로 `onCode`. */
  successMs?: number;
}

export const TRANSMIT_PROMPT = 'To proceed with recovery, enter the code on the back of the device.';
export const TRANSMIT_CONNECTED = 'Device connection confirmed.';
export const TRANSMIT_WEAR = 'Please put on the headband.';
/** 전송 중 화면에도 회색으로 뜨는 시스템 문구(서버 음성과 같은 줄). */
export const TRANSMIT_SYS = ['Starting brainwave transfer.', '2 halted neural structures found.', 'Attempting reactivation.'];
export const TRANSMIT_DONE_SYS = 'Transfer complete.';

/**
 * 에바 — 뇌파 전송 화면(§5.4, 문제 13, 시스템 회색). ‘뇌파 장치’ 파일(BrainDeviceFile) 위에 겹친다.
 * code: "복구 절차를 진행하려면 기기 뒤의 코드를 입력하십시오." + 회색 코드 입력칸 → `onCode('correct')` → `eva:device-ok`(오답은 `onCode('wrong')`).
 * ready: "장치 연결을 확인했습니다." → (비아 대사 뒤) "머리띠를 착용해 주십시오." → 서버가 fx brainwave start를 보내면 running(버튼 없음).
 * running: 뇌파 파형이 요동치며 진행 막대가 차오른다(start) → 파형이 갑자기 일직선이 되며 멈춘다(flatline, awaited) → end → done.
 *          연출 중에는 다른 화면을 조작할 수 없다(닫기 숨김 + 화면 잠금).
 * done: 일직선 파형 아래에 "전송이 완료되었습니다."를 가운데에 한 줄로, 닫기는 X만(대사가 끝날 때까지 — 대사 중에는 서버 ui.lock으로 닫기가 숨는다).
 */
export function TransmitScreen({ step, brainwave = null, lock, onCode, onClose, debug = false, successMs }: TransmitScreenProps) {
  const running = step === 'running';
  const flat = running && brainwave === 'flatline';
  // 진행 막대와 진폭: start부터 차오르고, flatline에서 멈춘 자리에 머문다.
  const [progress, setProgress] = useState(0);
  const [sysCount, setSysCount] = useState(0);
  const [wear, setWear] = useState(false);
  useEffect(() => {
    if (step !== 'ready') return;
    setWear(false);
    const t = window.setTimeout(() => setWear(true), FX_MS.wearPrompt);
    return () => window.clearTimeout(t);
  }, [step]);
  useEffect(() => {
    if (!running || flat) return;
    const t = window.setInterval(() => setProgress((p) => Math.min(0.92, p + 0.012)), 120);
    return () => window.clearInterval(t);
  }, [running, flat]);
  useEffect(() => {
    if (!running) return;
    setSysCount(1);
    const t = window.setInterval(() => setSysCount((n) => Math.min(TRANSMIT_SYS.length, n + 1)), FX_MS.transmitLine);
    return () => window.clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (step === 'done') setProgress(1);
  }, [step]);

  return (
    <>
      {running && <div className="fx-transmit__lock" data-testid="transmit-lock" aria-hidden="true" />}
      {/* BELL 배지는 창 밖, 화면 우하단(에바 파랑 — 2026-11-15). */}
      <MinimalDialog title="Brainwave Device" kind="transmit" hintOutside hintTint={PERSON_COLOR.eva} variant={step === 'code' ? 'code' : undefined} closeIcon onClose={running ? undefined : onClose}>
        <div className="fx-transmit" data-testid="transmit" data-step={step} data-brainwave={brainwave ?? ''}>
          {step === 'code' && lock && (
            <>
              <p className="mn-text fx-transmit__prompt" data-testid="transmit-prompt">
                {TRANSMIT_PROMPT}
              </p>
              <PasswordForm theme="system" layout={lock.layout ?? 'text'} prompt={undefined} answer={lock.answer} onResult={onCode} debug={debug} successMs={successMs} />
            </>
          )}
          {step === 'ready' && (
            <div data-testid="transmit-status" className="fx-transmit__sys" style={{ minHeight: 0 }}>
              <p className="mn-text">{TRANSMIT_CONNECTED}</p>
              {wear && <p className="mn-text">{TRANSMIT_WEAR}</p>}
            </div>
          )}
          {(running || step === 'done') && (
            <>
              <div className="fx-transmit__wave" data-flat={flat || undefined}>
                <Waveform kind="brain" flat={flat || step === 'done'} amplitude={0.25 + progress * 0.75} label="Brainwave waveform" />
              </div>
              {running && <ProgressBar value={progress} label="Transfer progress" />}
            </>
          )}
          {running && (
            <div className="fx-transmit__sys" data-testid="transmit-sys">
              {TRANSMIT_SYS.slice(0, sysCount).map((l) => (
                <div key={l}>{l}</div>
              ))}
            </div>
          )}
          {step === 'done' && (
            <p className="fx-transmit__done" data-testid="transmit-done">
              {TRANSMIT_DONE_SYS}
            </p>
          )}
        </div>
      </MinimalDialog>
    </>
  );
}
