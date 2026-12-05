import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './App';
import { urlDebug } from './debug';

vi.mock('@roomkit/helper-react', () => ({ RoomKitProvider: ({ children }: { children: ReactNode }) => children,
  useRoomKit: () => ({ outsidePlayer: true, bridge: 'timeout' }) }));
vi.mock('./game/GameApp', () => ({ GAME_STATES: [], GAME_MESSAGES: [], GameApp: ({ room }: { room: string }) => <div data-testid="game-room">{room}</div> }));
afterEach(() => window.history.replaceState(null, '', '/'));

describe('player and diagnostic entry points', () => {
  it('requires explicit debug=1 even for a direct rehearsal or answer-preview link', () => {
    for (const search of ['', '?debug=0', '?debug=true']) {
      window.history.replaceState(null, '', `/${search}#/reading-test`);
      const { unmount } = render(<App />);
      expect(screen.getByText('Waiting for device connection.')).toBeInTheDocument();
      expect(screen.queryByText('전체 자동 테스트')).toBeNull();
      unmount();
    }
    expect(urlDebug('?debug=1')).toBe(true);
  });
  // 쇼케이스는 지연 로드 — 첫 실행에서 모듈 변환에 1초 넘게 걸릴 수 있다.
  it('keeps the dedicated rehearsal available with debug=1', async () => {
    window.history.replaceState(null, '', '/?debug=1#/reading-test');
    render(<App />);
    expect(await screen.findByRole('heading', { name: '6단계 연출 테스트' }, { timeout: 10000 })).toBeInTheDocument();
  });
  it('room URLs always render the real game, regardless of debug or hash', () => {
    for (const search of ['?room=noah', '?room=ophelia&debug=1']) {
      window.history.replaceState(null, '', `/${search}#/reading-test`);
      const { unmount } = render(<App />);
      expect(screen.getByTestId('game-room')).toHaveTextContent(search.includes('noah') ? 'noah' : 'ophelia');
      expect(screen.queryByText('전체 자동 테스트')).toBeNull();
      unmount();
    }
  });
});
