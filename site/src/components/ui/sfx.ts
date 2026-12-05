/**
 * 화면 조작 효과음(2026-11-11): 옛 EscapeRoom(pygame) 게임의 효과음을 그대로 쓴다 — 기기에서 바로 나야 하므로(서버 왕복 없이) 사이트에 번들한다.
 * - type: 글자 키(옛 keyboard1~3 중 무작위) · back: 지우기(backspace) · enter: 입력 키 — 소리 없음(2026-11-12, 오답음과 겹쳐서 뺐다)
 * - click: 바탕화면 파일 열기(buttonpress, 옛 게임처럼 작게) · page: 문서 장 넘기기(pageflip1·2 중 무작위)
 * - boot: 프롤로그에서 메인 컴퓨터를 처음 켤 때 재생한다.
 * - wrong: 암호 오답(media/sfx/wrong.mp3와 같은 파일 — ObsydianX Error Tones, CC0). 서버를 거치면 늦어서 기기가 바로 낸다(2026-11-12).
 * 그 밖의 진행 소리(잠금 해제음·경보·미등록 이름 에러음 등)는 서버 sfx 애셋이 낸다(author.mjs).
 * 2026-11-14: 소리는 힌트폰을 빼고 모두 메인 컴퓨터에서 난다 — 메인이 아닌 방은 setSfxRemote로 서버에 보내고(`ui:sfx-<이름>`), 메인만 여기서 바로 낸다.
 */
import keyboard1 from '../../assets/sfx/keyboard1.mp3';
import keyboard2 from '../../assets/sfx/keyboard2.mp3';
import keyboard3 from '../../assets/sfx/keyboard3.mp3';
import backspace from '../../assets/sfx/backspace.mp3';
import buttonpress from '../../assets/sfx/buttonpress.mp3';
import pageflip1 from '../../assets/sfx/pageflip1.mp3';
import pageflip2 from '../../assets/sfx/pageflip2.mp3';
import wrong from '../../assets/sfx/wrong.mp3';
import mainBoot from '../../assets/sfx/main-boot.mp3';
import chain from '../../assets/sfx/chain.mp3';
import shutdown from '../../assets/sfx/shutdown.mp3';

export type SfxKind = 'type' | 'back' | 'enter' | 'click' | 'page' | 'wrong' | 'boot' | 'chain' | 'shutdown';
/** [이름, 파일]. 이름은 서버 효과음 `sfx.ui.<이름>`(media/sfx/ui/<이름>.mp3, 아래 VOLUME을 구워 넣은 파일)과 같다 — 오답만 서버 `sfx.wrong`. */
const FILES: Record<SfxKind, [string, string][]> = {
  type: [['keyboard1', keyboard1], ['keyboard2', keyboard2], ['keyboard3', keyboard3]],
  back: [['backspace', backspace]],
  enter: [], // 입력 키는 소리를 내지 않는다(오답이면 오답음만)
  click: [['buttonpress', buttonpress]],
  page: [['pageflip1', pageflip1], ['pageflip2', pageflip2]],
  wrong: [['wrong', wrong]],
  boot: [['main-boot', mainBoot]], // 메인에서만 난다
  shutdown: [['shutdown', shutdown]], // 탈출 엔딩 전원 차단(fx shutdown, 메인) — 톱니바퀴 소리(2026-11-16, 신호음 원본 2~9.8초, 끝 1.5초 페이드아웃)
  chain: [['chain', chain]], // 사슬이 흔들릴 때(노아의 초록 사슬 전부, 2026-11-14) — 약 1초, 연속으로 흔들리면 겹쳐 난다
};
const VOLUME: Record<SfxKind, number> = { type: 0.6, back: 0.6, enter: 0.6, click: 0.2, page: 0.6, wrong: 0.8, boot: 0.6, chain: 0.7, shutdown: 0.8 };

// jsdom(테스트)에는 오디오 재생이 없다 — 조용히 건너뛴다.
const canPlay = typeof window !== 'undefined' && typeof Audio !== 'undefined' && !/jsdom/i.test(navigator.userAgent);

/**
 * 실물 키보드 키 소리(메인 컴퓨터 — 화면 키보드 없음, 2026-11-13). 화면 키보드가 붙지 않은 입력칸(inputmode≠none)에 칠 때
 * 화면 키보드와 같은 소리를 낸다. 화면 키보드가 붙은 칸은 그 키보드가 소리를 낸다. 앱 시작 때 한 번 건다(게임·쇼케이스 모두). 해제 함수를 돌려준다.
 */
export function installKeySounds(): () => void {
  const onKey = (e: KeyboardEvent) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) || t.disabled || t.readOnly) return;
    if (t.inputMode === 'none' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') playSfx('enter');
    else if (e.key === 'Backspace' || e.key === 'Delete') playSfx('back');
    else if (e.key.length === 1 || e.key === 'Process') playSfx('type'); // Process: 한글 입력기 조합 중의 키
  };
  window.addEventListener('keydown', onKey, true);
  return () => window.removeEventListener('keydown', onKey, true);
}

let remote: ((name: string) => void) | null = null;
/** 메인이 아닌 방: 효과음을 이 기기에서 내지 않고 이름만 넘긴다(GameApp이 서버 트리거로 보낸다). null이면 다시 기기에서 낸다. */
export function setSfxRemote(send: ((name: string) => void) | null) {
  remote = send;
}

/** 효과음 하나를 낸다(겹쳐 눌러도 각각 난다). 재생이 막혀도(자동 재생 정책 등) 조용히 넘어간다. */
export function playSfx(kind: SfxKind) {
  const list = FILES[kind];
  if (!list.length) return;
  const [name, file] = list[Math.floor(Math.random() * list.length)];
  if (remote) return remote(name);
  if (!canPlay) return;
  const audio = new Audio(file);
  audio.volume = VOLUME[kind];
  audio.play().catch(() => {});
}
