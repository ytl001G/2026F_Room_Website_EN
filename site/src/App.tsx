import { lazy, Suspense } from 'react';
import { RoomKitProvider } from '@roomkit/helper-react';
import { GAME_MESSAGES, GAME_STATES, GameApp } from './game/GameApp';
import { ROOMS, type Room } from './game/types';
import { urlDebug } from './debug';
import { StageFrame } from './components/ui/StageFrame';

// 쇼케이스(?debug=1)는 기기에서 쓰지 않는다 — 따로 떼어 기기 번들에서 뺀다.
const Showcase = lazy(() => import('./showcase/Showcase').then((m) => ({ default: m.Showcase })));
// 운영자 채팅 창(운영 PC 브라우저, ?op=1)도 기기 번들에서 뺀다.
const OperatorChat = lazy(() => Promise.all([import('./operator/OperatorChat'), import('./operator/operator.css')]).then(([m]) => ({ default: m.OperatorChat })));

/** Device URLs render the game. Standalone showcases require explicit `?debug=1`. */
export function roomFromSearch(search: string): Room | null {
  const r = new URLSearchParams(search).get('room');
  return r && (ROOMS as string[]).includes(r) ? (r as Room) : null;
}

export function App() {
  if (new URLSearchParams(window.location.search).has('op')) return <Suspense fallback={<main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#111', color: '#eee' }}>힌트폰 채팅 불러오는 중…</main>}><OperatorChat /></Suspense>;
  const room = roomFromSearch(window.location.search);
  if (room) {
    return (
      // Helper는 최상단에서 한 번만 초기화한다. 게임 모드는 state로 화면을 그리고 메시지는 연출에만 쓴다.
      // timerPollMs: false — 남은 시간(remainingMs)을 쓰는 화면이 없다. 켜 두면 1초마다 서버에 묻고 GameApp 전체가 다시 그려진다.
      // 모든 방이 자막 자리를 맡는다(renders.subtitle): 메인은 Player 자막 상자 대신 EndingSubtitle이 엔딩 자막을 서서히 띄우고 뺀다.
      // 다른 방은 자막을 그리지 않지만(방 자막은 꺼져 있다 — author.mjs SUBTITLES_ON) 줄 시각을 받아 한 파일로 이은 줄의 연출을 제때 낸다(game/joinedSubtitle.ts, 2026-11-18).
      <RoomKitProvider options={{ lockdown: import.meta.env.PROD, states: GAME_STATES, messages: GAME_MESSAGES, timerPollMs: false, renders: { subtitle: true } }}>
        {/* 모든 방: 뷰포트를 꽉 채우는 화면 틀(해상도 비고정 — 논리 높이 720, 폭은 화면 비율). */}
        {/* 메인 컴퓨터는 실물 키보드만 쓴다 — 화면 키보드 없음. */}
        <StageFrame softKeyboard={room !== 'main'}>
          <GameApp room={room} />
        </StageFrame>
      </RoomKitProvider>
    );
  }
  // 쇼케이스는 URL `?debug=1`로만 연다(서버 디버그 플래그와 무관).
  if (!urlDebug()) return <main className="min-h-screen grid place-items-center bg-neutral-950 text-neutral-200"><p>Waiting for device connection.</p></main>;
  return (
    <RoomKitProvider options={{ lockdown: false }}>
      <Suspense fallback={null}>
        <Showcase />
      </Suspense>
    </RoomKitProvider>
  );
}
