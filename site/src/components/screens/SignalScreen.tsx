import { useEffect, useState, type ReactNode } from 'react';
import { HeartbeatPulse } from '../fx/HeartbeatPulse';
import { FX_MS } from '../fx/timing';
import { Waveform } from '../fx/Waveform';

/** 에바가 『행성』 프로젝트에 남겨 둔 메모(lines.md 18-04…18-07·18-09·18-10, 파란 글씨). */
export const PLANET_MEMO = [
  '[Hello. Whoever\'s reading this is probably me.]',
  "[I haven't told anyone yet that Project PLANET exists or how it works.]",
  '[If this is running, it means the escape failed.]',
  '[I made one more just in case. Not ESCAPE, but Project PLANET.]',
  '[I came up with a way to get everyone rescued, instead of just me getting out alone.]',
  "[I'm going to send a distress signal to the whole Earth.]",
];
/** 송출 화면에서 반복되는 로그(lines.md 18-36…18-39). */
export const SIGNAL_LOG = ['Broadcasting open distress signal.', 'Sending coordinates.', 'Sending vital signs.', 'This is Alpha. This is Alpha…'];

type Phase = 'intro' | 'memo' | 'transmit';
/** 서버가 구동하는 단계(fx signal-step): 'intro' · 'transmit' · 숫자 = 메모 줄 번호(0부터). */
export type SignalStep = 'intro' | 'transmit' | number;

/**
 * 행성 엔딩(§4.6, main.signal): 『행성』 프로젝트 실행 문구 → 에바의 메모가 파란 글씨로 한 줄씩 → "공개 구조 신호 송출 중" 화면.
 * 송출 화면은 로그(공개 구조 신호 송출 중 / 좌표 전송 중 / 생체 반응 전송 중 / 여기는 알파…)가 한 번만 차례로 올라가고 심장 파형이 흐른다.
 * 대사가 끝난 뒤에도 파형은 계속 흐른다. `burst`(fx signal-burst)면 파형과 신호가 한 번 강하게 증폭된다.
 * `step`이 있으면 서버가 단계를 정한다(대사와 글이 맞도록 — 타이머는 멈춘다). 없으면(새로고침·건너뛰기) 각 단계 길이
 * FX_MS.signalIntro·signalMemoLine의 타이머로 스스로 진행한다. `startPhase`로 타이머 모드의 처음 단계를 건너뛸 수 있다.
 */
export function SignalScreen({ burst = false, startPhase = 'intro', step, children }: { burst?: boolean; startPhase?: Phase; step?: SignalStep; children?: ReactNode }) {
  const [timerPhase, setPhase] = useState<Phase>(startPhase);
  const [timerMemo, setMemo] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const controlled = step !== undefined;
  const phase: Phase = controlled ? (typeof step === 'number' ? 'memo' : step) : timerPhase;
  const memo = typeof step === 'number' ? Math.min(Math.max(step, 0), PLANET_MEMO.length - 1) : timerMemo;
  useEffect(() => {
    if (controlled) return;
    if (phase === 'intro') {
      const t = window.setTimeout(() => setPhase('memo'), FX_MS.signalIntro);
      return () => window.clearTimeout(t);
    }
    if (phase === 'memo') {
      const t = window.setTimeout(() => (memo + 1 < PLANET_MEMO.length ? setMemo(memo + 1) : setPhase('transmit')), FX_MS.signalMemoLine);
      return () => window.clearTimeout(t);
    }
  }, [controlled, phase, memo]);
  useEffect(() => {
    if (phase !== 'transmit') return;
    // 로그는 한 번만 올라간다(네 줄이 차례로 쌓이고 멈춘다) — 끝없이 반복하지 않는다.
    let i = 0;
    const t = window.setInterval(() => {
      if (i >= SIGNAL_LOG.length) {
        window.clearInterval(t);
        return;
      }
      const line = SIGNAL_LOG[i];
      i++;
      setLog((l) => [...l, line]);
    }, FX_MS.signalLogLine);
    return () => window.clearInterval(t);
  }, [phase]);

  return (
    <section className="fx-signal" data-screen="signal" data-phase={phase} data-burst={burst || undefined}>
      {phase === 'intro' && <p className="fx-signal__intro">Running Project PLANET.</p>}
      {phase === 'memo' && (
        <div className="fx-signal__memo" data-testid="signal-memo">
          {PLANET_MEMO.slice(0, memo + 1).map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}
      {phase === 'transmit' && (
        <div className="fx-signal__tx">
          <div className="fx-signal__head">
            <span className="fx-signal__dot" aria-hidden="true" />
            {SIGNAL_LOG[0]}
          </div>
          <div className="fx-signal__ecg">
            <Waveform kind="ecg" amplitude={burst ? 1 : 0.85} label="Vital signs heartbeat waveform" />
          </div>
          <div className="fx-signal__log" data-testid="signal-log">
            {log.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <HeartbeatPulse color="rgba(66, 158, 255, 0.18)" />
        </div>
      )}
      {children}
    </section>
  );
}
