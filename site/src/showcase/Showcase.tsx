import { useRoomKit } from '@roomkit/helper-react';
import { ScreensPage } from './ScreensPage';
import { DialogsPage } from './DialogsPage';
import { ComponentsPage } from './ComponentsPage';
import { useHashRoute } from './router';
import { SCREENS } from './registry';
import { ReadingTestPage } from './ReadingTestPage';
import { BootSoundsPage } from './BootSoundsPage';
import { LoginComparisonPage } from './LoginComparisonPage';
import { HintLabPage } from './HintLabPage';

export function Showcase() {
  const [route, navigate] = useHashRoute();
  const screenId = route.page === 'screens' && route.screen ? route.screen : SCREENS[0].id;
  if (route.page === 'reading-test') return <ReadingTestPage />;
  if (route.page === 'boot-sounds') return <BootSoundsPage />;
  if (route.page === 'login-comparison') return <LoginComparisonPage />;
  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-900">
      <header className="flex items-center gap-4 border-b border-neutral-200 bg-white px-4 py-2">
        <span className="text-sm font-bold">행성·탈출 UI 쇼케이스</span>
        <nav className="flex gap-1 text-sm">
          <NavButton active={false} onClick={() => navigate({ page: 'reading-test' })}>연출 테스트</NavButton>
          <NavButton active={route.page === 'screens'} onClick={() => navigate({ page: 'screens', screen: screenId })}>
            화면
          </NavButton>
          <NavButton active={route.page === 'dialogs'} onClick={() => navigate({ page: 'dialogs', open: null })}>
            다이얼로그
          </NavButton>
          <NavButton active={route.page === 'components'} onClick={() => navigate({ page: 'components' })}>
            컴포넌트
          </NavButton>
          <NavButton active={route.page === 'hint-lab'} onClick={() => navigate({ page: 'hint-lab' })}>
            힌트 자리
          </NavButton>
        </nav>
        <span className="text-xs text-neutral-400">게임 화면: <code>?room=main</code> 등</span>
        <BridgeStatus />
        <button type="button" className="ml-auto rounded border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-100" onClick={() => window.location.reload()}>
          새로고침
        </button>
      </header>
      <main className="mx-auto max-w-[1320px] p-4">
        {route.page === 'dialogs' ? (
          <DialogsPage openId={route.open} onOpen={(id) => navigate({ page: 'dialogs', open: id })} />
        ) : route.page === 'components' ? (
          <ComponentsPage />
        ) : route.page === 'hint-lab' ? (
          <HintLabPage />
        ) : (
          <ScreensPage screenId={screenId} onChange={(id) => navigate({ page: 'screens', screen: id })} />
        )}
      </main>
    </div>
  );
}

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`rounded px-3 py-1 ${active ? 'bg-neutral-900 text-white' : 'hover:bg-neutral-100'}`}
    >
      {children}
    </button>
  );
}

function BridgeStatus() {
  const rk = useRoomKit();
  return (
    <span className="ml-auto text-xs text-neutral-500" data-testid="bridge-status">
      RoomKit: {rk.outsidePlayer ? 'Player 밖' : rk.bridge}
      {rk.bridge === 'connected' && ` · ${rk.sessionMode}`}
    </span>
  );
}
