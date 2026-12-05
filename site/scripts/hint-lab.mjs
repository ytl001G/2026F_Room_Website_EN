import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 개발 서버 전용 Vite 플러그인: 쇼케이스 「힌트 자리」(src/showcase/HintLabPage.tsx)에서 끌어 옮긴 배지 자리를
 * 저장소의 tools/hint-lab/positions.json에 읽고 쓴다. 배포 빌드(apply: 'serve')에는 들어가지 않는다.
 * 저장한 값은 자리 이동량(dx·dy, 화면 px)과 너비뿐이다 — 실제 CSS(design/hint-code.css 등)에는 사람이(또는 Claude가) 옮겨 적는다.
 */
export function hintLab() {
  const file = fileURLToPath(new URL('../../tools/hint-lab/positions.json', import.meta.url));
  return {
    name: 'hint-lab',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__hint-lab', (req, res) => {
        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.end(existsSync(file) ? readFileSync(file, 'utf8') : '{}');
          return;
        }
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        let body = '';
        req.on('data', (c) => { body += c; if (body.length > 1_000_000) req.destroy(); });
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
            res.setHeader('Content-Type', 'application/json');
            res.end('{"ok":true}');
          } catch {
            res.statusCode = 400;
            res.end('{"ok":false}');
          }
        });
      });
    },
  };
}
