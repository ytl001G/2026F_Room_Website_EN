import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';
import { installKeySounds } from './components/ui/sfx';

const root = document.getElementById('root');
if (!root) throw new Error('root element를 찾을 수 없습니다.');
// 실물 키보드 키 소리(화면 키보드가 없는 입력칸 — 메인 컴퓨터). 운영자 채팅 창(?op)은 아무 소리도 내지 않는다.
if (!new URLSearchParams(location.search).has('op')) installKeySounds();
// 태블릿(iPad·Galaxy Tab)에서 두 손가락 확대·두 번 탭 확대를 막는다(2026-11-14). iOS WebKit은 viewport의 user-scalable=no를 무시하므로 제스처 이벤트도 막는다.
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
createRoot(root).render(<App />);
