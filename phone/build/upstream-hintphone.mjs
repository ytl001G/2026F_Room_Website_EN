import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const sourcePath = fileURLToPath(
  new URL('../../힌트폰/힌트폰_논리도.html', import.meta.url),
);
export const moduleId = 'virtual:upstream-hintphone';
const resolvedId = '\0' + moduleId;
const adapterPath = fileURLToPath(
  new URL('./player-adapter.js', import.meta.url),
);

/** Extract the already-built upstream document without regenerating or rewriting it. */
export function readOriginalDocument(path = sourcePath) {
  const html = readFileSync(path, 'utf8');
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1];
  if (head === undefined || body === undefined)
    throw new Error('원본 힌트폰 HTML의 head/body를 찾을 수 없습니다.');
  const scripts = [];
  const bodyHtml = body.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (_, attributes, source) => {
      if (/\bsrc\s*=/.test(attributes))
        throw new Error(
          '외부 스크립트가 추가되었습니다. 이식 경로를 검토해 주세요.',
        );
      scripts.push(source);
      return '';
    },
  );
  if (scripts.length !== 2)
    throw new Error(
      `원본 스크립트 수가 변경되었습니다: ${scripts.length}. 이식 검증을 다시 실행해 주세요.`,
    );
  const title =
    head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '힌트폰 논리도';
  const headHtml = head
    .replace(/<meta\b[^>]*>/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/gi, '');
  return { title, headHtml, bodyHtml, scripts };
}

/** Compile original scripts as ordinary JS modules, without eval or an iframe. */
export function playerScript(source) {
  let script = source.replace(/\r\n/g, '\n');
  const replace = (before, after) => {
    if (script.split(before).length !== 2)
      throw new Error(
        '원본 연동 지점이 변경되었습니다: ' + before.slice(0, 60),
      );
    script = script.replace(before, () => after);
  };
  const countdown = script.match(
    /^setInterval\(\(\) => \{ if \(!PAUSED && S\.run[^\n]+/m,
  )?.[0];
  if (!countdown) throw new Error('원본 시제품 타이머를 찾을 수 없습니다.');
  replace(countdown, '// Player owns the countdown.');
  replace('const fmt = () =>', 'let fmt = () =>');
  replace(
    "addEventListener('resize', fit); fit();",
    "addEventListener('resize', () => fit()); fit();",
  );
  replace(
    "if (S.patPath.join() === D.pattern.join()) { S.view = 'card135'; render(); }\n    else { S.patBad = true; redraw(); later(() => { S.patBad = false; S.patPath = []; render(); }, 900); }",
    'busy = true; connect.submitPattern([...S.patPath]); render();',
  );
  // 메모 화면(player-adapter.js vMemo)을 화면 목록에 올린다.
  replace('chat: vChat, safe: vSafe', 'chat: vChat, memo: vMemo, safe: vSafe');
  const end = script.lastIndexOf('})();');
  if (end < 0) throw new Error('원본 초기화 범위를 찾을 수 없습니다.');
  return (
    script.slice(0, end) +
    readFileSync(adapterPath, 'utf8') +
    '\n' +
    script.slice(end)
  );
}

/**
 * Player에는 시험판(#proto)까지만 있으면 된다. 뒤의 순서도·공통 규정·에셋 목록(본문 99%, data: 이미지 96개)은
 * 붙지 않는 backstage에만 들어가 화면에 안 보이는데도 기기마다 파싱·이미지 로드·메모리를 쓴다.
 */
export function playerBody(bodyHtml, script) {
  const cut = bodyHtml.indexOf('<div class="split">');
  if (cut < 0) throw new Error('원본 본문 구분점(.split)을 찾을 수 없습니다.');
  const kept = bodyHtml.slice(0, cut),
    dropped = bodyHtml.slice(cut);
  // render()가 만드는 id(pv-in 등)는 본문에 없다 — 잘라 낸 쪽에 있는 id를 찾을 때만 막는다.
  for (const m of script.matchAll(/\$\('([^']+)'\)|getElementById\('([^']+)'\)/g))
    if (dropped.includes(`id="${m[1] ?? m[2]}"`))
      throw new Error(`시험판 밖 요소를 원본 스크립트가 찾습니다: #${m[1] ?? m[2]}`);
  return kept;
}

/** Player 글자는 phone/src/style.css의 로컬 서브셋만 쓴다 — 현장 태블릿엔 인터넷이 없을 수 있다. */
export const playerHead = (headHtml) =>
  headHtml.replace(/<link\b[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*/gi, '');

export function upstreamHintphone() {
  return {
    name: 'upstream-hintphone',
    resolveId(id) {
      if (id === moduleId) return resolvedId;
    },
    load(id) {
      if (id !== resolvedId) return;
      this.addWatchFile(sourcePath);
      this.addWatchFile(adapterPath);
      const { title, headHtml, bodyHtml, scripts } = readOriginalDocument();
      return `export const title = ${JSON.stringify(title)};\nexport const headHtml = ${JSON.stringify(headHtml)};\nexport const bodyHtml = ${JSON.stringify(bodyHtml)};\nexport const playerHeadHtml = ${JSON.stringify(playerHead(headHtml))};\nexport const playerBodyHtml =${JSON.stringify(playerBody(bodyHtml, scripts[0]))};\nexport function runOriginal(document, setTimeout, setInterval, addEventListener) {\n${scripts.join('\n;\n')}\n}\nexport function runPlayer(host, connect, document, setTimeout, setInterval, addEventListener) {\n${playerScript(scripts[0])}\n}\n`;
    },
  };
}
