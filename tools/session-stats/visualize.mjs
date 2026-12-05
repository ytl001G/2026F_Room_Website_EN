#!/usr/bin/env node
// csv/(export.mjs 산출물) → report.html — 시간 지표(시각·걸린 시간·남은 시간)는 빼고 횟수와 선택만 그린다. 서버에 접속하지 않는다.
// 사용: node tools/session-stats/visualize.mjs [--csv <폴더>] [--out <파일>]
// 세션은 sessions.csv 순서대로 「팀 1, 팀 2 …」로 부른다(시각 대신 세션 id 앞 8자를 같이 적는다). 파일 하나로 끝나는 HTML이라 그대로 열거나 보내면 된다.
// 색: 크기는 파랑 한 색의 짙기(히트맵·막대), 고른 팀만 주황으로 강조한다. 팀이 늘어도 팀마다 색을 주지 않는다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
const CSV = resolve(opt('--csv', join(HERE, 'csv')));
const OUT = resolve(opt('--out', join(HERE, 'report.html')));

function readCsv(name) {
  const file = join(CSV, `${name}.csv`);
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8').replace(/^\ufeff/, ''), rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch !== '"') cell += ch; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const sessions = readCsv('sessions');
if (!sessions.length) { console.error(`${CSV}/sessions.csv가 없다 — 먼저 export.mjs를 돌린다.`); process.exit(2); }
const [puzzles, rooms, hints, devices, documents, dialogues, chat] = ['puzzles', 'rooms', 'hints', 'devices', 'documents', 'dialogues', 'chat'].map(readCsv);

const S = sessions.map((s, i) => ({ id: s.session, name: `팀 ${i + 1}`, row: s }));
const sIndex = Object.fromEntries(S.map((s, i) => [s.id, i]));
const esc = (v) => String(v ?? '').replace(/[&<>"\n]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\n': '&#10;' })[c]);
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const fmt = (v) => (v == null ? '' : Number.isInteger(v) ? String(v) : v.toFixed(1));
const mean = (list) => { const v = list.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const sum = (list) => list.reduce((a, b) => a + (b ?? 0), 0);
const perSession = (rows, fn) => { const out = S.map(() => null); for (const r of rows) if (r.session in sIndex) out[sIndex[r.session]] = fn(r); return out; };
const DEVICE = { main: '메인', alex: '알렉스', ophelia: '오펠리아', noah: '노아', eva: '에바', lily: '릴리', lever: '레버', hintphone: '힌트폰', operator: '운영자 창' };
const tip = (...lines) => ` data-tip="${esc(lines.filter(Boolean).join('\n'))}"`;

// ── 조각: 히트맵(표 그대로 — 칸에 값이 적혀 있어 따로 표 보기가 없다)
// rows: [{ label, sub, cells: [{ bin 0~6, text, tip } | null(해당 없음)], total }]
const colHead = () => S.map((s, i) => `<th scope="col" data-s="${i}"><button type="button" data-pick="${i}" title="${esc(s.id)}">${esc(s.name)}</button></th>`).join('');
function heat({ rows, totalLabel = '', scale }) {
  const body = rows.map((r) => `<tr><th scope="row">${esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</th>${r.cells.map((c, i) => (c == null ? `<td class="na" data-s="${i}"${tip('해당 없음', `${r.label} · ${S[i].name}`)}></td>` : `<td class="q${c.bin}" data-s="${i}"${tip(...c.tip, `${r.label} · ${S[i].name} (${S[i].id})`)}>${esc(c.text)}</td>`)).join('')}${totalLabel ? `<td class="total">${esc(r.total ?? '')}</td>` : ''}</tr>`).join('');
  const legend = scale ? `<p class="scale"><span>${esc(scale[0])}</span>${[1, 2, 3, 4, 5, 6].map((b) => `<i class="q${b}"></i>`).join('')}<span>${esc(scale[1])}</span></p>` : '';
  return `<div class="scroll"><table class="heat"><thead><tr><th></th>${colHead()}${totalLabel ? `<th scope="col" class="total">${esc(totalLabel)}</th>` : ''}</tr></thead><tbody>${body}</tbody></table></div>${legend}`;
}
const countBin = (v, max) => (v <= 0 ? 0 : max <= 1 ? 3 : 1 + Math.round(((v - 1) / (max - 1)) * 5));
function countHeat(rows, unit, { totalLabel = '합계', scale = true } = {}) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => v ?? 0)));
  return heat({
    totalLabel, scale: scale ? ['적음', `많음 (최대 ${max}${unit})`] : null,
    rows: rows.map((r) => ({ label: r.label, sub: r.sub, total: sum(r.values), cells: r.values.map((v, i) => (v == null ? null : { bin: countBin(v, max), text: v ? v : '', tip: [`${v}${unit}`, r.tips?.[i]] })) })),
  });
}

// ── 조각: 막대(팀 평균) + 점(팀별 값). 값이 적혀 있지 않으므로 표 보기를 붙인다.
const niceMax = (v) => { if (v <= 5) return 5; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map((m) => m * p).find((m) => m >= v); };
function dotPlot(title, note, groups, unit) {
  const all = groups.flatMap((g) => g.rows.flatMap((r) => r.values.filter((v) => v != null)));
  if (!all.length) return '';
  const max = niceMax(Math.max(...all)), pct = (v) => `${Math.round((v / max) * 1000) / 10}%`;
  const body = groups.map((g) => `<div class="group">${esc(g.name)}</div>${g.rows.map((r) => {
    const m = mean(r.values);
    const each = S.map((s, i) => `${s.name} ${r.values[i] == null ? '없음' : r.values[i]}`).join(' · ');
    return `<div class="row" tabindex="0"${tip(`평균 ${fmt(m)}${unit}`, `${g.name} ${r.label} — ${title}`, each)}><span class="lab">${esc(r.label)}</span><span class="track"><i class="bar" style="width:${pct(m ?? 0)}"></i>${r.values.map((v, i) => (v == null ? '' : `<i class="dot" data-s="${i}" style="left:${pct(v)}"></i>`)).join('')}</span><span class="val">${fmt(m)}</span></div>`;
  }).join('')}`).join('');
  const table = `<details><summary>표로 보기</summary><div class="scroll"><table class="plain"><thead><tr><th></th>${S.map((s) => `<th scope="col">${esc(s.name)}</th>`).join('')}<th scope="col">평균</th></tr></thead><tbody>${groups.flatMap((g) => g.rows.map((r) => `<tr><th scope="row">${esc(`${g.name} ${r.label}`)}</th>${r.values.map((v) => `<td>${v ?? '–'}</td>`).join('')}<td>${fmt(mean(r.values))}</td></tr>`)).join('')}</tbody></table></div></details>`;
  return `<figure class="card"><figcaption><b>${esc(title)}</b><span>${esc(note)}</span></figcaption><div class="dots">${body}<div class="axis"><span></span><span class="ticks"><i>0</i><i>${max / 2}</i><i>${max}</i></span><span></span></div></div>${table}</figure>`;
}

// ── 1. 머리 숫자
const first = (k) => S.map((s) => s.row[k]);
const wrongs = first('wrong_total').map(num), usedHints = first('hints_used').map(num);
const tiles = [
  ['팀', S.length, '분석한 세션'],
  ['레버 첫 선택이 행성', `${first('ending_first').filter((v) => v === 'planet').length} / ${S.length}`, `다시 시도 ${first('retry').filter((v) => v === 'Y').length}팀`],
  ['팀당 오답', fmt(mean(wrongs)), `가장 적은 팀 ${Math.min(...wrongs.map((v) => v ?? 0))} · 많은 팀 ${Math.max(...wrongs.map((v) => v ?? 0))}`],
  ['팀당 연 힌트', fmt(mean(usedHints)), `한 번도 안 연 팀 ${usedHints.filter((v) => !v).length}`],
  ['보너스 해결', `${first('bonus_solved_kst').filter(Boolean).length} / ${S.length}`, `팀당 제출 ${fmt(mean(first('bonus_tries').map(num)))}회`],
].map(([label, value, sub]) => `<div class="tile"><span>${esc(label)}</span><b>${esc(value)}</b><small>${esc(sub)}</small></div>`).join('');

// ── 2. 문제별 오답 · 힌트
const puzzleNos = [...new Set(puzzles.map((p) => p.no))];
const pz = (no) => puzzles.filter((p) => p.no === no);
const pLabel = (p) => ({ label: p.no === '13.5' ? '13.5 보너스 패턴' : `${p.no === '-' ? '' : `${p.no} `}${p.title}`, sub: DEVICE[p.device] ?? p.device });
const wrongRows = puzzleNos.filter((no) => !['16', '13.5'].includes(no)).map((no) => {
  const list = pz(no);
  return { ...pLabel(list[0]), values: perSession(list, (p) => (p.via === 'unsolved' ? null : num(p.wrong))), tips: perSession(list, (p) => (p.hint_max_step ? `힌트 ${p.hint_max_step}단계까지 봄${p.hint_before_solve === 'N' ? '(푼 뒤)' : ''}` : '')) };
});
// 힌트 깊이(순서가 있는 단계): 안 넣음 → 스토리카드만 → 힌트 1…n단계 → 정답
const hintCell = (p) => {
  if (!p.card_entered_kst && !p.hint_max_step) return { bin: 0, text: '', tip: ['코드를 넣지 않음'] };
  const late = p.card_before_solve === 'N' ? '*' : '', lateTip = late ? '문제를 푼 뒤에 넣음' : '';
  if (p.answer_viewed_kst) return { bin: 6, text: `정답${late}`, tip: ['정답까지 봄', lateTip] };
  const k = num(p.hint_max_step), n = num(p.hint_steps_total) ?? k;
  if (!k) return { bin: 1, text: `카드${late}`, tip: ['스토리카드만 봄', lateTip] };
  return { bin: 2 + Math.round(((k - 1) / Math.max(1, n - 1)) * 3), text: `${k}/${n}${late}`, tip: [`힌트 ${k}단계까지 (전체 ${n}단계)`, p.hint_before_solve === 'N' ? '힌트는 푼 뒤에 엶' : '', lateTip] };
};
const storyCards = [...new Set(hints.filter((h) => h.type === 'story').map((h) => h.codes))].map((codes) => {
  const list = hints.filter((h) => h.codes === codes);
  return { label: list[0].title.replace(/^스토리 — /, ''), sub: codes, cells: S.map((s) => (list.some((h) => h.session === s.id) ? { bin: 1, text: '카드', tip: ['스토리카드를 봄'] } : { bin: 0, text: '', tip: ['코드를 넣지 않음'] })) };
});
const hintRows = [...storyCards, ...puzzleNos.filter((no) => pz(no)[0].codes).map((no) => {
  const list = pz(no), cells = perSession(list, hintCell).map((c) => c ?? { bin: 0, text: '', tip: ['코드를 넣지 않음'] });
  return { ...pLabel(list[0]), sub: list[0].codes, cells };
})].map((r) => ({ ...r, total: `${r.cells.filter((c) => c.bin >= 2).length} / ${S.length}` }));

// ── 3. 방별 조작(부 × 목표 방). 메인 컴퓨터는 화면 효과음을 서버로 보내지 않아 파일 열기·장 넘기기·키 입력이 없다.
const ROOM = { alex: '알렉스', ophelia: '오펠리아', noah: '노아', 'ophelia-hidden': '오펠리아 · 숨겨진 기록', eva: '에바', lily: '릴리' };
const roomGroups = (key, parts = ['1부', '2부']) => parts.map((part) => ({
  name: part,
  rows: Object.keys(ROOM).filter((room) => rooms.some((r) => r.part === part && r.room === room)).map((room) => ({ label: part === '2부' && room === 'lily' ? '릴리 + 메인' : ROOM[room], values: perSession(rooms.filter((r) => r.part === part && r.room === room), (r) => num(r[key])) })),
})).filter((g) => g.rows.length);
const roomCharts = [
  ['오답', '암호·코드를 틀리게 넣은 횟수', 'wrong'],
  ['파일 열기', '바탕화면에서 파일을 연 횟수', 'file_opens'],
  ['장 넘기기', '문서의 장을 넘긴 횟수', 'page_turns'],
  ['키 입력', '화면 키보드로 친 글자 수', 'keystrokes'],
  ['지우기', '지우기 키를 누른 횟수', 'backspaces'],
  ['1부 화면 터치', '승인 차례에 방 기기를 건드린 횟수', 'touches_p1', ['1부']],
  ['입력창 닫음', '풀지 않고 입력창을 닫은 횟수', 'input_closed', ['2부']],
  ['방치 하이라이트', '진행이 없어 서버가 다음 할 일을 짚어 준 횟수', 'idle_highlights', ['2부']],
].map(([title, note, key, parts]) => dotPlot(title, note, roomGroups(key, parts), '회')).join('');

// ── 4. 세션별 요약 표
const BRANCH = { opened: '기본 — 추가 잠금 뒤에 찾음', early: '비공개 기록보다 먼저 찾음', 'early-2': '비공개 기록 뒤·승인 완료 전에 찾음', late: '노아 승인 전에 찾음(추가 잠금 없음)', 'late-2': '노아 승인 뒤·메모 전에 찾음' };
const END = { planet: '행성', escape: '탈출', 'time-up': '시간 종료', '': '–' };
const text = (k, map) => S.map((s) => (map ? map(s.row[k], s.row) : s.row[k]) || '–');
const summary = [
  ['엔딩과 선택', [
    ['엔딩', text('ending_first', (v, r) => (r.ending_final && r.ending_final !== v ? `${END[v]} → ${END[r.ending_final]}` : END[v] ?? v))],
    ['레버 첫 선택', text('lever_first', (v) => ({ up: '위(행성)', down: '아래(탈출)' })[v])],
    ['레버 앞에서 들은 대기 대사', text('lever_wait_stage', (v) => (v === '' ? '' : `${v} / 6단계`))],
    ['탈출 엔딩 뒤 다시 시도', text('retry', (v) => (v === 'Y' ? '예' : ''))],
    ['1부 노아의 숨겨진 기록', text('p1_hidden_branch', (v) => BRANCH[v] ?? v)],
    ['비아 소개 뒤 선택', text('vea_intro_choice', (v) => ({ yes: '예', no: '아니오' })[v])],
    ['비아 「다시 켜줘」', text('vea_again', (v) => (num(v) ? `${v}회` : ''))],
  ]],
  ['풀이', [
    ['오답 합계', text('wrong_total')], ['기기별 오답', text('wrong_by_device', (v) => v.replace(/(\w+):(\d+)/g, (_, d, n) => `${DEVICE[d] ?? d} ${n}`).replace(/ (?=\D)/g, ' · '))],
    ['넣은 힌트폰 카드', text('cards_entered')], ['카드를 연 횟수(다시 연 것 포함)', text('card_opens')], ['연 힌트(단계)', text('hints_used_codes')], ['없는 코드 입력', text('wrong_hint_codes', (v) => (num(v) ? `${v}회` : ''))],
    ['보너스 패턴', text('bonus_tries', (v, r) => (num(v) ? `제출 ${v}회${r.bonus_solved_kst ? ' · 해결' : ''}` : ''))], ['힌트폰 지도 창 누름', text('quest_taps')],
  ]],
  ['조작(태블릿·릴리의 컴퓨터)', [['파일 열기', text('file_opens')], ['장 넘기기', text('page_turns')], ['키 입력', text('keystrokes')], ['지우기', text('backspaces')], ['1부 화면 터치', text('touches_p1')], ['입력창 닫음', text('input_closed')], ['방치 하이라이트', text('idle_highlights')]]],
  ['운영', [
    ['채팅(플레이어 · 운영자)', text('chat_player', (v, r) => (num(v) || num(r.chat_operator) ? `${v} · ${r.chat_operator}` : ''))], ['운영 조치', text('operator_actions', (v) => (num(v) ? `${v}회` : ''))],
    ['건너뛰기', text('operator_skips', (v) => v.split(' | ').map((x) => x.replace(/^\d\d:\d\d:\d\d /, '')).join(' / '))], ['기기 끊김', text('device_offline', (v) => (num(v) ? `${v}회` : ''))], ['전달 실패', text('failed_commands', (v) => (num(v) ? `${v}건` : ''))],
  ]],
].map(([group, rows]) => `<tr class="grp"><th colspan="${S.length + 1}">${esc(group)}</th></tr>${rows.map(([label, cells]) => `<tr><th scope="row">${esc(label)}</th>${cells.map((c, i) => `<td data-s="${i}">${esc(c)}</td>`).join('')}</tr>`).join('')}`).join('');

// ── 5. 그 밖: 조건부 대사, 이름이 남는 문서 사건, 기기 끊김, 없는 코드, 채팅
const pivot = (rows, keyOf) => { const m = new Map(); for (const r of rows) { const k = keyOf(r); if (k == null || !(r.session in sIndex)) continue; const v = m.get(k) ?? m.set(k, S.map(() => 0)).get(k); v[sIndex[r.session]]++; } return m; };
// 대사는 화면·스피커 두 기기로 함께 나가므로 이름으로 묶어 기기 가운데 큰 값을 쓴다. 모든 팀이 꼭 한 번씩 들은 대사는 뺀다.
const byDevice = pivot(dialogues, (r) => `${r.dialogue}\t${r.device}`), lines = new Map();
for (const [k, v] of byDevice) { const name = k.split('\t')[0], cur = lines.get(name); lines.set(name, cur ? cur.map((x, i) => Math.max(x, v[i])) : v); }
const lineRows = [...lines].filter(([, v]) => v.some((x) => x !== 1)).map(([label, values]) => ({ label, values }));
const DOC_ACTION = { 'voice-play': '음성 재생', 'vea-open': '비아가 다시 엶' };
const docRows = [...pivot(documents, (r) => (DOC_ACTION[r.action] ? `${DEVICE[r.device] ?? r.device} ${r.doc}${r.section ? `/${r.section}` : ''}\t${DOC_ACTION[r.action]}` : null))].map(([k, values]) => ({ label: k.split('\t')[0], sub: k.split('\t')[1], values }));
const offRows = [...new Set(devices.map((d) => d.device))].filter((d) => d !== 'operator').map((d) => ({ label: DEVICE[d] ?? d, values: perSession(devices.filter((x) => x.device === d), (x) => num(x.offline_count)) })).filter((r) => r.values.some(Boolean));
const wrongCodes = hints.filter((h) => h.type === 'wrong-code').map((h) => `<li><code>${esc(h.codes)}</code> ${esc(h.count)}회 <small>${esc(S[sIndex[h.session]]?.name)}</small></li>`).join('');
const chatList = chat.map((c) => `<li><small>${esc(S[sIndex[c.session]]?.name)} · ${c.from === 'player' ? '플레이어' : '운영자'}</small>${esc(c.text)}</li>`).join('');
const card = (title, note, inner, cls = '') => (inner ? `<figure class="card ${cls}"><figcaption><b>${esc(title)}</b><span>${esc(note)}</span></figcaption>${inner}</figure>` : '');

const CSS = `
:root{color-scheme:light;--plane:#f9f9f7;--surface:#fcfcfb;--ink:#0b0b0b;--ink2:#52514e;--muted:#898781;--grid:#e1e0d9;--axis:#c3c2b7;--border:rgba(11,11,11,.10);--series:#2a78d6;--accent:#eb6834;--dot:#898781;
--q0:#f0efec;--q1:#cde2fb;--q2:#9ec5f4;--q3:#6da7ec;--q4:#3987e5;--q5:#256abf;--q6:#104281;--k1:#0b0b0b;--k2:#0b0b0b;--k3:#0b0b0b;--k4:#0b0b0b;--k5:#fff;--k6:#fff}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--plane:#0d0d0d;--surface:#1a1a19;--ink:#f0efec;--ink2:#c3c2b7;--grid:#2c2c2a;--axis:#383835;--border:rgba(255,255,255,.10);--series:#3987e5;--accent:#d95926;
--q0:#242422;--q1:#0d366b;--q2:#184f95;--q3:#256abf;--q4:#3987e5;--q5:#6da7ec;--q6:#b7d3f6;--k1:#f0efec;--k2:#f0efec;--k3:#f0efec;--k4:#0b0b0b;--k5:#0b0b0b;--k6:#0b0b0b}}
*{box-sizing:border-box}
body{margin:0;background:var(--plane);color:var(--ink);font:14px/1.5 system-ui,-apple-system,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic",sans-serif}
main{max-width:1240px;margin:0 auto;padding:28px 16px 64px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:36px 0 12px}
.lede{margin:0;color:var(--ink2)}
.picks{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:18px -16px 0;padding:10px 16px;background:var(--plane);border-bottom:1px solid var(--grid)}
.picks span{color:var(--muted);margin-right:4px}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.picks button{padding:4px 10px;border:1px solid var(--axis);border-radius:999px;color:var(--ink2)}
.picks button small{color:var(--muted);margin-left:6px}
.picks button[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);color:var(--ink)}
button:focus-visible,.row:focus-visible,summary:focus-visible{outline:2px solid var(--series);outline-offset:2px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:20px}
.tile{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:14px 16px;display:flex;flex-direction:column;gap:2px}
.tile span{color:var(--ink2)}.tile b{font-size:28px;font-weight:600;line-height:1.2}.tile small{color:var(--muted);font-size:12px}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-items:start}
.grid.two{grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))}
.card{margin:0;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:16px;min-width:0}
figcaption{display:flex;flex-direction:column;margin-bottom:12px}figcaption b{font-weight:600}figcaption span{color:var(--ink2);font-size:12.5px}
.scroll{overflow-x:auto}
table{border-collapse:separate;border-spacing:2px;font-variant-numeric:tabular-nums}
th{font-weight:400;text-align:left;color:var(--ink2);white-space:nowrap}
th small{color:var(--muted);margin-left:8px;font-size:12px}
.heat thead th{font-size:12px;text-align:center;padding:0 0 4px}.heat thead button{color:var(--ink2);padding:2px 4px;border-radius:4px}
.heat tbody th{padding-right:12px;height:26px}
.heat tbody th,.sum tbody th{position:sticky;left:0;background:var(--surface);z-index:1}
@media (max-width:560px){.heat tbody th,.sum tbody th{white-space:normal;max-width:150px;line-height:1.25}.heat tbody th small{display:block;margin:0}.heat td{min-width:44px}.sum td{min-width:96px}}
.heat td{min-width:52px;height:26px;padding:0 6px;text-align:center;border-radius:3px;font-size:12.5px;white-space:nowrap}
.heat td.total{background:none;color:var(--ink2);text-align:right;min-width:44px}.heat th.total{text-align:right}
.q0{background:var(--q0)}.q1{background:var(--q1);color:var(--k1)}.q2{background:var(--q2);color:var(--k2)}.q3{background:var(--q3);color:var(--k3)}.q4{background:var(--q4);color:var(--k4)}.q5{background:var(--q5);color:var(--k5)}.q6{background:var(--q6);color:var(--k6)}
td.na{background:none;box-shadow:inset 0 0 0 1px var(--grid)}
.scale{display:flex;align-items:center;gap:2px;margin:10px 0 0;color:var(--muted);font-size:12px}.scale i{width:18px;height:10px;border-radius:2px}.scale span{margin:0 6px}
.note{margin:10px 0 0;color:var(--muted);font-size:12px}
.has-sel .heat td[data-s]:not(.on),.has-sel .sum td:not(.on){opacity:.3}
.has-sel th.on button,.has-sel .heat thead th.on button{color:var(--ink);box-shadow:inset 0 -2px 0 var(--accent)}
.dots .group{color:var(--muted);font-size:12px;margin:8px 0 2px}.dots .group:first-child{margin-top:0}
.row,.axis{display:grid;grid-template-columns:118px 1fr 34px;align-items:center;gap:8px}
.row{height:24px;border-radius:4px}.row:hover{background:var(--q0)}
.lab{color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.track{position:relative;height:24px;border-left:1px solid var(--axis);margin-right:6px}
.bar{position:absolute;left:0;top:7px;height:10px;background:var(--series);border-radius:0 4px 4px 0}
.dot{position:absolute;top:6px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--dot);border:2px solid var(--surface)}
.dot.on{background:var(--accent);z-index:2;top:4px;width:16px;height:16px;margin-left:-8px}
.has-sel .dot:not(.on){opacity:.45}
.val{color:var(--ink2);text-align:right;font-variant-numeric:tabular-nums;font-size:12.5px}
.axis{margin-top:2px}.ticks{display:flex;justify-content:space-between;margin-right:6px;color:var(--muted);font-size:11px;font-variant-numeric:tabular-nums}.ticks i{font-style:normal;width:0;display:flex;justify-content:center}
.key{display:flex;flex-wrap:wrap;gap:4px 16px;margin:0 0 12px;color:var(--ink2);font-size:12.5px}.key span{display:flex;align-items:center;gap:6px}
.key i{display:inline-block}.key .kb{width:18px;height:10px;background:var(--series);border-radius:0 4px 4px 0}.key .kd{width:8px;height:8px;border-radius:50%;background:var(--dot)}.key .ka{width:10px;height:10px;border-radius:50%;background:var(--accent)}
details{margin-top:10px}summary{color:var(--ink2);font-size:12.5px;cursor:pointer;width:max-content}
.plain{margin-top:8px;font-size:12.5px}.plain th,.plain td{padding:2px 8px}.plain td{text-align:right}.plain thead th{text-align:right;color:var(--muted)}
.sum{border-spacing:0;width:100%}.sum th,.sum td{padding:6px 12px 6px 0;border-bottom:1px solid var(--grid);vertical-align:top}.sum td{min-width:120px}
.sum thead th{border-bottom-color:var(--axis)}.sum thead button{color:var(--ink)}.sum thead small{display:block;margin:0;font-size:11px}
.sum .grp th{color:var(--muted);font-size:12px;padding-top:16px;border-bottom-color:var(--axis)}
ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}li small{display:block;color:var(--muted);font-size:12px}ul.inline li small{display:inline;margin-left:4px}
code{font:12.5px ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--q0);padding:1px 5px;border-radius:3px}
#tip{position:fixed;z-index:10;pointer-events:none;max-width:320px;background:var(--surface);color:var(--ink2);border:1px solid var(--border);box-shadow:0 4px 16px rgba(0,0,0,.14);border-radius:6px;padding:8px 10px;font-size:12px}
#tip .v{color:var(--ink);font-weight:600;font-size:13px}
`;
const JS = `
const tipBox=document.getElementById('tip');
function showTip(el,x,y){tipBox.replaceChildren(...el.dataset.tip.split('\\n').map((line,i)=>{const d=document.createElement('div');d.textContent=line;if(!i)d.className='v';return d;}));tipBox.hidden=false;
const w=tipBox.offsetWidth,h=tipBox.offsetHeight;tipBox.style.left=Math.max(8,Math.min(x+14,innerWidth-w-8))+'px';tipBox.style.top=(y+18+h>innerHeight?Math.max(8,y-h-12):y+18)+'px';}
document.addEventListener('pointermove',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(el)showTip(el,e.clientX,e.clientY);else tipBox.hidden=true;});
document.addEventListener('pointerleave',()=>{tipBox.hidden=true;});
document.addEventListener('focusin',e=>{const el=e.target.closest('[data-tip]');if(el){const r=el.getBoundingClientRect();showTip(el,r.left+r.width/2,r.bottom-12);}});
document.addEventListener('focusout',()=>{tipBox.hidden=true;});
let picked='';
function pick(s){picked=picked===s?'':s;document.body.classList.toggle('has-sel',picked!=='');
document.querySelectorAll('[data-s]').forEach(el=>el.classList.toggle('on',el.dataset.s===picked));
document.querySelectorAll('.picks [data-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===picked)));}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(b)pick(b.dataset.pick);});
`;

const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>행성·탈출 플레이 통계</title><style>${CSS}</style></head>
<body><main>
<h1>『행성·탈출』 플레이 통계</h1>
<p class="lede">프로덕션 세션 ${S.length}개의 서버 기록에서 뽑은 횟수와 선택. 시각·걸린 시간·남은 시간은 넣지 않았다. 팀 이름은 세션 순서다.</p>
<div class="picks"><span>팀 강조</span><button type="button" data-pick="" aria-pressed="true">전체</button>${S.map((s, i) => `<button type="button" data-pick="${i}" aria-pressed="false">${esc(s.name)}<small>${esc(s.id)}</small></button>`).join('')}</div>
<div class="tiles">${tiles}</div>

<h2>문제별 오답과 힌트</h2>
<div class="grid two">
${card('문제별 오답', '암호·코드를 틀리게 넣은 횟수. 빈 칸은 0, 테두리만 있는 칸은 그 문제에 닿지 않음', countHeat(wrongRows, '회'))}
${card('문제별 힌트폰 사용', '카드 = 스토리카드만 봄 · 2/3 = 힌트 3단계 가운데 2단계까지 · 오른쪽은 힌트를 연 팀 수', `${heat({ rows: hintRows, totalLabel: '힌트 연 팀', scale: ['카드만', '정답까지'] })}<p class="note">* 문제를 푼 뒤에 코드를 넣음</p>`)}
</div>

<h2>방별 조작</h2>
<p class="key"><span><i class="kb"></i>팀 평균</span><span><i class="kd"></i>팀별 값</span><span><i class="ka"></i>강조한 팀</span><span>메인 컴퓨터는 파일 열기·장 넘기기·키 입력이 기록되지 않는다</span></p>
<div class="grid">${roomCharts}</div>

<h2>팀별 요약</h2>
${card('엔딩·풀이·조작·운영', '팀 이름을 누르면 모든 그림에서 그 팀이 강조된다', `<div class="scroll"><table class="sum"><thead><tr><th></th>${S.map((s, i) => `<th scope="col" data-s="${i}"><button type="button" data-pick="${i}">${esc(s.name)}</button><small>${esc(s.id)}</small></th>`).join('')}</tr></thead><tbody>${summary}</tbody></table></div>`)}

<h2>그 밖의 기록</h2>
<div class="grid two">
${card('조건에 따라 나오는 대사', '모든 팀이 꼭 한 번씩 들은 대사는 뺐다. 재촉·입력창 닫음·차례 안내·분기 대사가 남는다', lineRows.length ? countHeat(lineRows, '회') : '')}
<div class="grid">
${card('이름이 남는 문서 사건', '음성 문서를 재생한 횟수와, 입력창을 닫아 비아가 문서를 다시 연 횟수', docRows.length ? countHeat(docRows, '회', { scale: false }) : '')}
${card('기기 접속 끊김', '게임 중 기기가 서버에서 끊긴 횟수', offRows.length ? countHeat(offRows, '회', { scale: false }) : '')}
${card('힌트폰에 넣은 없는 코드', '', wrongCodes ? `<ul class="inline">${wrongCodes}</ul>` : '')}
${card('힌트폰 ↔ 운영자 채팅', '', chatList ? `<ul>${chatList}</ul>` : '')}
</div>
</div>
</main><div id="tip" hidden></div><script>${JS}</script></body></html>
`;
writeFileSync(OUT, html);
console.log(`세션 ${S.length}개 → ${OUT} (${Math.round(html.length / 1024)}KB)`);
