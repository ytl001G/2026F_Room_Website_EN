import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { OrbitLogo } from '../../site/src/components/ui/OrbitLogo';

/**
 * 힌트 글 안의 살아 있는 그림(2026-11-16). 서버 힌트 단계 HTML에 `<div data-hint-widget="이름">`이 있으면 그 자리를 채운다.
 * 원본 렌더러는 화면을 innerHTML로 다시 그리므로, 위젯은 한 번만 만들어 두고(React 루트 하나) 새 자리가 생길 때마다 그 노드를 옮겨 꽂는다 —
 * 다시 그려져도 돌리던 로고가 처음 자세로 돌아가지 않는다. 자리 안의 글(편집기·인쇄용 대체 글)은 지운다.
 *
 * planet-escape(문제 16 힌트 4): 위 「planet」(파랑) · 3D 『행성·탈출』 로고(화살표가 지구를 가리킨다, 끌어서 돌린다) · 아래 「escape」.
 */
const WIDGETS: Record<string, () => ReactElement> = {
  'planet-escape': () => (
    <div className="hw-pe">
      <span className="hw-pe__word hw-pe__word--planet">planet</span>
      {/* 화살 끝의 지구는 행성 중심에서 멀리 나간다 — 정사각형 무대 가운데에 행성 중심을 두고, 어느 쪽으로 돌려도 대부분 무대 안에 들어오게 작게 둔다(style.css). */}
      <div className="hw-pe__stage">
        <OrbitLogo className="hw-pe__logo" globe title="PLANET·ESCAPE logo. The arrow points at the Earth. Drag to rotate it." />
      </div>
      <span className="hw-pe__word">escape</span>
    </div>
  ),
};

const hosts = new Map<string, HTMLElement>();
function hostFor(name: string) {
  let host = hosts.get(name);
  if (!host) {
    host = document.createElement('div');
    host.className = 'hw-host';
    createRoot(host).render(WIDGETS[name]());
    hosts.set(name, host);
  }
  return host;
}

function fill(root: ParentNode) {
  for (const slot of root.querySelectorAll<HTMLElement>('[data-hint-widget]')) {
    const name = slot.dataset.hintWidget ?? '';
    if (!WIDGETS[name]) continue;
    const host = hostFor(name);
    if (host.parentElement === slot) continue;
    slot.replaceChildren(host);
    slot.setAttribute('data-filled', '');
  }
}

export function startHintWidgets() {
  fill(document);
  new MutationObserver(() => fill(document)).observe(document.body, { childList: true, subtree: true });
}
