/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { mediaPreview } from './scripts/media-preview.mjs';
import { hintLab } from './scripts/hint-lab.mjs';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwindcss(), mediaPreview(), hintLab()],
  // 테스트(vitest, mode 'test')에서만 사이트 밖의 서버 정의(tools/roomkit/author.mjs)를 `?raw`로 읽어 계약을 대조한다(content.test.ts).
  server: { host: '0.0.0.0', ...(mode === 'test' ? { fs: { allow: ['.', '../tools/roomkit'] } } : {}) },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
}));
