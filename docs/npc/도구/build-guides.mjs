// NPC 가이드 원본/*.md → *.html(보기) + 워드/*.docx: 리셋 가이드·총괄 NPC 가이드·일반 NPC 가이드
// 사용: node docs/npc/도구/build-guides.mjs [--open] [이름…]   (이름을 빼면 셋 다. 또는 「가이드 열기.bat」 더블클릭)
// 원본은 원본/의 .md. .html·.docx는 여기서 만들어지므로 직접 고치지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = dirname(fileURLToPath(import.meta.url))
const dir = dirname(tools) // docs/npc
const args = process.argv.slice(2)
const open = args.includes('--open') // 「가이드 열기.bat」: 만든 뒤 브라우저로 연다
const picked = args.filter((a) => a !== '--open')
const names = picked.length ? picked : ['리셋 가이드', '총괄 NPC 가이드', '일반 NPC 가이드']
for (const name of names) build(name)
if (process.exitCode) console.error('\n실패한 것이 있습니다. 위 오류를 확인해 주세요.')
if (open) for (const name of names) spawnSync('cmd', ['/c', 'start', '', join(dir, `${name}.html`)])

function build(name) {
const src = readFileSync(join(dir, '원본', `${name}.md`), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')

// 메모(//) 줄을 뺀 본문
const lines = src.split('\n').filter((l) => !l.trim().startsWith('//'))
const body = lines.join('\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n'

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[확인 필요\]/g, '<mark>[확인 필요]</mark>')

let title = '리셋 가이드'
const sections = [] // { name, items: [{ kind: 'li'|'warn'|'p', text }] }
let cur = null
for (const raw of body.split('\n')) {
  const line = raw.trim()
  const sub = /^\s{2,}-/.test(raw) // 들여쓴 하위 항목
  if (!line) continue
  if (line.startsWith('## ')) {
    cur = { name: line.slice(3).trim(), items: [] }
    sections.push(cur)
  } else if (line.startsWith('# ')) {
    title = line.slice(2).trim()
  } else {
    if (!cur) {
      cur = { name: '', items: [] }
      sections.push(cur)
    }
    if (line[0] === '-') cur.items.push({ kind: sub ? 'li sub' : 'li', text: line.slice(1).trim() })
    else if (line[0] === '!') cur.items.push({ kind: 'warn', text: line.slice(1).trim() })
    else if (line[0] === '>') cur.items.push({ kind: 'quote', text: line.slice(1).trim() })
    else if (/^\d+[).]\s/.test(line)) cur.items.push({ kind: 'step', text: line })
    else cur.items.push({ kind: 'p', text: line })
  }
}

const sectionHtml = sections
  .map((s) => {
    const rows = s.items
      .map((it) =>
        it.kind === 'p' || it.kind === 'quote' || it.kind === 'step'
          ? `<p class="${it.kind}">${inline(it.text)}</p>`
          : `<li class="${it.kind}"><span class="mk">${it.kind === 'warn' ? '!' : '▸'}</span><span>${inline(it.text)}</span></li>`,
      )
      .join('\n      ')
    return `  <section>\n    ${s.name ? `<h2>${inline(s.name)}</h2>` : ''}\n    <ul>\n      ${rows}\n    </ul>\n  </section>`
  })
  .join('\n')

const html = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<!-- 자동 생성 파일입니다. 「원본/${name}.md」를 고친 뒤 「가이드 열기.bat」을 실행하세요. -->
<style>
  :root { --fg:#1f2430; --muted:#6b7280; --line:#e3e6ec; --card:#fff; --bg:#f4f5f8; --accent:#5b4bc4; --warn:#c0392b; --warnbg:#fdecea; --markbg:#fff3bf; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.7 'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif; }
  .page { max-width: 820px; margin: 0 auto; padding: 28px 16px 56px; }
  h1 { font-size: 24px; margin: 0 0 20px; }
  section { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:16px 20px; margin:0 0 14px; break-inside: avoid; }
  h2 { font-size: 17px; margin:0 0 8px; color:var(--accent); }
  ul { list-style:none; margin:0; padding:0; }
  li { display:flex; gap:10px; padding:5px 0; }
  li + li { border-top:1px dashed var(--line); }
  .mk { flex:none; width:1.2em; text-align:center; color:var(--accent); font-weight:700; }
  li.warn { color:var(--warn); background:var(--warnbg); border-radius:6px; padding:6px 8px; margin:3px 0; border-top:0; }
  li.warn .mk { color:var(--warn); }
  mark { background:var(--markbg); color:inherit; padding:0 3px; border-radius:3px; }
  p { margin:6px 0; color:var(--muted); }
  p.step { color:var(--fg); font-weight:700; margin-top:12px; }
  p.quote { color:var(--fg); border-left:3px solid var(--line); padding-left:10px; margin:2px 0; }
  li.sub { padding-left:1.6em; }
  li + li.sub { border-top:0; }
  @media print {
    body { background:#fff; font-size:10.5pt; }
    .page { max-width:none; padding:0; }
    section { border-color:#ccc; }
  }
</style>
</head>
<body>
<div class="page">
  <h1>${inline(title)}</h1>
${sectionHtml}
</div>
</body></html>
`

writeFileSync(join(dir, `${name}.html`), html)
console.log(`만들었습니다: ${name}.html (묶음 ${sections.length}개)`)

// 워드: 기존 docx를 틀로 python-docx가 다시 쓴다
const docx = join(dir, '워드', `${name}.docx`)
const py = spawnSync('python', [join(tools, 'md2docx.py'), join(dir, '원본', `${name}.md`), docx], { stdio: 'inherit' })
if (py.status !== 0) {
  console.error(`워드 실패: ${name}.docx (python·python-docx 확인)`)
  process.exitCode = 1
} else console.log(`만들었습니다: 워드/${name}.docx`)
}
