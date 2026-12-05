import { useEffect, useState } from 'react';
import plays from './voicePreview.json';

/**
 * 쇼케이스 음성 미리보기: 음성 문서를 열면 게임처럼 녹음을 차례로 틀고 낭독 중인 문단을 강조한다.
 * 게임에서는 서버가 하는 일(트리거 → Player 대사 재생 + read-highlight)을 흉내만 낸다 — 서버에는 아무것도 보내지 않는다.
 * 줄 표는 서버 정의에서 뽑는다: `node tools/roomkit/author.mjs --voice-preview > site/src/showcase/voicePreview.json`
 * 녹음 파일은 개발 서버의 `/__media/`(vite.config.ts — 저장소의 media/ 폴더)에서 읽는다. 배포 빌드에서는 소리 없이 강조만 움직이지 않는다.
 */
interface VoiceLine { files: string[]; ms: number; para: string | null }
const PLAYS = plays as unknown as Record<string, { lines: VoiceLine[] }>;

export function hasVoicePreview(trigger: string | undefined) {
  return Boolean(trigger && PLAYS[trigger]);
}

/** trigger(문서의 playTrigger)가 있고 active이면 처음부터 재생한다. 끄거나(active false) 화면을 떠나면 멈춘다. */
export function useVoicePreview(trigger: string | undefined, active: boolean) {
  const [state, setState] = useState<{ playing: boolean; highlightId: string | null }>({ playing: false, highlightId: null });
  useEffect(() => {
    const play = trigger ? PLAYS[trigger] : undefined;
    if (!active || !play) return;
    let stopped = false;
    let audio: HTMLAudioElement | null = null;
    let timer = 0;
    const wait = (ms: number) => new Promise<void>((done) => { timer = window.setTimeout(done, ms); });
    const playFile = (path: string) => new Promise<void>((done) => {
      audio = new Audio(`/__media/${path}`);
      audio.onended = () => done();
      audio.onerror = () => done();
      try { audio.play()?.catch(() => done()); } catch { done(); } // jsdom(테스트)에는 재생이 없다
    });
    (async () => {
      setState({ playing: true, highlightId: play.lines[0]?.para ?? null });
      for (const line of play.lines) {
        if (stopped) return;
        setState({ playing: true, highlightId: line.para });
        if (line.files.length) for (const f of line.files) { if (!stopped) await playFile(f); }
        else await wait(line.ms);
      }
      if (!stopped) setState({ playing: false, highlightId: null });
    })();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      if (audio) { (audio as HTMLAudioElement).pause(); }
      setState({ playing: false, highlightId: null });
    };
  }, [trigger, active]);
  return state;
}
