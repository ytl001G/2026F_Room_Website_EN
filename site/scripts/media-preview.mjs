import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 개발 서버 전용 Vite 플러그인: 쇼케이스 음성 미리보기(src/showcase/useVoicePreview.ts)가 저장소의 media/ 녹음을 `/__media/…`로 읽는다.
 * 배포 빌드(apply: 'serve')에는 들어가지 않는다. mp3·wav만, media/ 밖은 내주지 않는다.
 */
export function mediaPreview() {
  const root = fileURLToPath(new URL('../../media', import.meta.url));
  const types = { mp3: 'audio/mpeg', wav: 'audio/wav' };
  return {
    name: 'media-preview',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__media/', (req, res, next) => {
        const file = resolve(root, decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\/+/, ''));
        const type = types[file.split('.').pop() ?? ''];
        if (!file.startsWith(root + sep) || !type || !existsSync(file)) return next();
        res.setHeader('Content-Type', type);
        res.setHeader('Content-Length', statSync(file).size);
        createReadStream(file).pipe(res);
      });
    },
  };
}
