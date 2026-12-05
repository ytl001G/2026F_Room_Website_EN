// 영어판 문서: *.txt 원고 → *.html(머리 <head>·스타일은 기존 html 것을 그대로 쓴다) → *.pdf(Chrome).
// 사용: node english-docs/build.mjs   (txt를 고친 뒤)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const DIR = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// 문서마다 폴더 하나: <폴더>/<이름>.txt → .html → .pdf
const FOLDER = { 'rules-en': '01-rules', 'lily-team-notes-en': '02-lily-notes', 'noah-journal-en': '03-noah-journal' };
const at = (name, ext) => join(DIR, FOLDER[name], `${name}.${ext}`);
const lines = (name) => readFileSync(at(name, 'txt'), 'utf8').replace(/\r/g, '').split('\n').filter((l) => !l.startsWith('# '));
const paras = (ls) => ls.join('\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

function write(name, body) {
  const html = readFileSync(at(name, 'html'), 'utf8');
  const head = html.slice(0, html.indexOf('<body>') + '<body>'.length);
  writeFileSync(at(name, 'html'), `${head}\n${body}\n</body>\n</html>\n`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${at(name, 'pdf')}`, pathToFileURL(at(name, 'html')).href], { stdio: 'ignore' });
  console.log(`${name}: html·pdf`);
}

// 노아 일지 — 경로가 BRAIN인지, 형광펜 밖 방향 단어가 없는지 검사한다.
{
  const days = lines('noah-journal-en').join('\n').split(/^## /m).slice(1).map((d) => {
    const [title, ...rest] = d.split('\n');
    return { title: title.trim(), text: rest.join(' ').replace(/\s+/g, ' ').trim() };
  });
  const grid = { 3: ['ABC', 'DEF', 'GHI'], 2: ['JKL', 'M%N', 'OPQ'], 1: ['RST', 'UVW', 'XYZ'] };
  const mv = { up: [1, 0, 0], down: [-1, 0, 0], front: [0, -1, 0], back: [0, 1, 0], left: [0, 0, -1], right: [0, 0, 1] };
  let L = 2, r = 1, c = 1, word = '';
  const problems = [];
  for (const { title, text } of days) {
    for (const m of text.matchAll(/(\w?)\[(\w+)\](\w?)/g)) {
      const d = mv[m[2].toLowerCase()];
      if (!d) { problems.push(`${title}: [${m[2]}]는 방향 단어가 아님`); continue; }
      if (!m[1] && !m[3]) problems.push(`${title}: [${m[2]}]가 따로 선 단어`);
      L += d[0]; r += d[1]; c += d[2];
    }
    const stray = text.replace(/\w*\[\w+\]\w*/g, ' ').match(/\b(up|down|left|right|front|back)\b/gi);
    if (stray) problems.push(`${title}: 형광펜 밖 방향 단어 ${stray.join(', ')}`);
    word += grid[L]?.[r]?.[c] ?? '?';
  }
  if (word !== 'BRAIN') problems.push(`경로 결과 ${word} (BRAIN이어야 함)`);
  if (problems.length) console.warn(`노아 일지 경고:\n  ${problems.join('\n  ')}`);
  write('noah-journal-en', days.map(({ title, text }) =>
    `<div class="pg"><h2>${esc(title)}</h2>\n<p>${esc(text).replace(/\[(\w+)\]/g, '<b>$1</b>')}</p></div>`).join('\n\n'));
}

// 릴리의 팀원 관찰 기록
{
  const all = lines('lily-team-notes-en');
  const meta = Object.fromEntries(all.filter((l) => /^(cover|sign):/.test(l)).map((l) => [l.split(':')[0], l.slice(l.indexOf(':') + 1).trim()]));
  const [c1, c2] = meta.cover.split('|').map((s) => esc(s.trim()));
  const inline = (s) => esc(s)
    .replace(/\[sticker-(r|l)\]/g, '<span class="sticker $1"></span>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/_(.+?)_/g, '<span class="key">$1</span>');
  const pages = all.filter((l) => !/^(cover|sign):/.test(l)).join('\n').split(/^## /m).slice(1).map((d) => {
    const [name, ...rest] = d.split('\n');
    const body = paras(rest).map((p) => (p.startsWith('> ') ? `<p class="scribble">${esc(p.slice(2))}</p>` : `<p>${inline(p.replace(/\s*\n\s*/g, ' '))}</p>`)).join('\n  ');
    return `<div class="pg lined">\n  <h2>${esc(name.trim())}</h2>\n  ${body}\n</div>`;
  });
  write('lily-team-notes-en', [`<div class="pg cover">\n  <h1><span>${c1}</span><br>${c2}</h1>\n  <div class="sign">${esc(meta.sign)}</div>\n</div>`, ...pages].join('\n\n'));
}

// 주의사항
{
  const all = lines('rules-en');
  const title = esc(all.find((l) => l.startsWith('title:')).slice(6).trim());
  const inline = (s) => esc(s).replace(/!!(.+?)!!/g, '<b class="red">$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const blocks = all.join('\n').split(/^=== /m).slice(1);
  const pageCount = blocks.filter((b) => b.startsWith('page')).length;
  let n = 0;
  const body = blocks.map((b) => {
    const [kind, ...rest] = b.split('\n');
    if (kind.trim() === 'intro') {
      return `<section class="page intro">\n  <img class="intro-logo" src="../assets/planet-escape.svg" alt="PLANET·ESCAPE">\n  <div class="intro-name">PLANET·ESCAPE</div>\n${paras(rest).map((p) => `  <p>${p.split('\n').map(inline).join('<br>')}</p>`).join('\n')}\n</section>`;
    }
    n += 1;
    let out = '', open = false;
    for (const l of rest) {
      if (l.startsWith('## ')) { if (open) out += '  </ul>\n'; out += `\n  <div class="sec">${esc(l.slice(3))}</div>\n  <ul>\n`; open = true; }
      else if (l.startsWith('- ')) out += `    <li>${inline(l.slice(2))}</li>\n`;
      else if (l.startsWith('! ')) out += `    <li class="warn">${inline(l.slice(2))}</li>\n`;
    }
    if (open) out += '  </ul>\n';
    return `<section class="page">\n  <img class="wm" src="../assets/planet-escape.svg" alt="">\n  <header><div class="brand"><img class="emblem" src="../assets/planet-escape.svg" alt="PLANET·ESCAPE"><div><div class="name">PLANET·ESCAPE</div><h1 class="title">${title}</h1></div></div><img class="puple" src="../assets/puple-logo.png" alt="Puple"></header>\n${out}<div class="foot"><span>PLANET·ESCAPE</span><span>${n} / ${pageCount}</span><img src="../assets/puple-logo.png" alt=""></div>\n</section>`;
  }).join('\n\n');
  write('rules-en', body);
}
