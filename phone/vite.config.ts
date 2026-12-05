import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { upstreamHintphone } from './build/upstream-hintphone.mjs';

export default defineConfig({
  base: './',
  plugins: [upstreamHintphone(), react()],
  // 글꼴은 사이트 서브셋(site/src/assets/fonts), 힌트 단계 그림은 tools/roomkit/hint-images를 그대로 쓴다 — dev 서버가 그 폴더만 더 읽게 연다.
  server: { host: '0.0.0.0', port: 5174, fs: { allow: ['.', '../site/src/assets/fonts', '../site/src/components/ui', '../tools/roomkit/hint-images'] } },
  // 힌트 4(문제 16)의 3D 로고는 사이트 컴포넌트(site/src/components/ui/OrbitLogo)를 그대로 쓴다 — React는 힌트폰 것 하나만.
  resolve: { dedupe: ['react', 'react-dom'] },
});
