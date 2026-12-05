# 시험판 모양 (레퍼런스 reff/ 1·2번): 검은 바탕 + 부 색 한 가지 + 얇은 선 + 고정폭 글자. 그림 에셋 없이 CSS만으로 그림
# proto.py가 CSS · JSDECL을 가져다 붙임. 힌트폰 폴더에서 실행 기준.
import base64, json, pathlib, re
import skin

_d = re.search(r' d="([^"]+)"', pathlib.Path('로고/app_icon.svg').read_text(encoding='utf-8'))[1]  # 앱 아이콘 속 로고 모양을 한 색으로
LOGO = 'url("data:image/svg+xml;base64,' + base64.b64encode(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 750"><path d="{_d}"/></svg>'.encode()).decode() + '")'

ICON = {  # skin.py 아이콘에서 이것만 바꿔 낌 (나머지는 아래 CSS로 선 굵기 · 끝 모양만 맞춤)
    'del': '<svg width="22" height="17.6" viewBox="2 4 20 16" aria-hidden="true"><path d="M9 5h12v14H9L3 12ZM12.5 9.5l5 5M17.5 9.5l-5 5" fill="none" stroke="currentColor"/></svg>',
    # 연결 끊김(아래 큰 그림): 경고 세모 — 맨 위 줄 와이파이와 겹치지 않게 다른 그림, 느낌표만 부 색 (시안 F)
    'wifi': '<svg width="84" height="84" viewBox="0 0 48 48" fill="none" stroke="currentColor" aria-hidden="true"><path d="M24 7L43 40H5Z"/><path d="M24 19v11" style="stroke:var(--a)"/><rect x="22.75" y="33" width="2.5" height="2.5" style="fill:var(--a);stroke:none"/></svg>',
    # 채팅 대신 들어갈 수도 있는 전화기 (시안 F: 둥근 수화기라 선 끝도 둥글게). proto.py CALLIC로 켬
    'call': '<svg width="38" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" fill="none" stroke="currentColor" style="stroke-linecap:round;stroke-linejoin:round"/></svg>',
    'bat': re.sub(r' rx="[^"]*"', '', skin.ICON['bat']),  # 둥근 모서리 없는 배터리
}
JSDECL = 'const LINEICON = ' + json.dumps(ICON, ensure_ascii=False) + ';\n'

_C = 'linear-gradient(var(--a) 0 0)'  # 꺾쇠 한 획
CSS = r'''
/* 선 굵기 기준 — 가는 선 1.5px(--w1): 칸 · 키 테두리, 꺾쇠, 지도 / 기본 선 2px(--w2): 화면 테두리, 아이콘, 타이머 바닥 링 · 눈금, 벌집 칸 / 굵은 선 6px(--w3): 타이머 남은 시간, 패턴 선, 로딩 막대 */
& { --w1: 1.5px; --w2: 2px; --w3: 6px; --a: var(--c1); --body: 'IBM Plex Mono', 'Noto Sans KR', 'Malgun Gothic', monospace; --display: var(--body); }  /* 영문 · 숫자는 고정폭, 한글은 원래 글꼴 */
&.pre { --a: var(--c0); } &.p2 { --a: var(--c2); }
&::after { content: ''; position: absolute; inset: 6px; border: var(--w2) solid var(--a); border-radius: 30px; pointer-events: none; z-index: 6; }  /* 화면을 감싸는 선 */
&:has(.black)::after, &:has(.black) .sbar { display: none; }  /* 엔딩: 검게 꺼짐 */
& .layer { padding: 66px 20px 24px; gap: 12px; }
/* 맨 위 줄: 왼쪽 로고 · 오른쪽 와이파이 · 배터리 · 채팅 (시각은 뺌) */
& .sbar { top: 20px; height: 34px; padding: 0 66px 0 24px; }
&:not(:has(.lb-chatbox)) .sbar { padding-right: 24px; }
& .sbar > span:first-child { display: none; }
& .sbar::before { content: ''; width: 32px; height: 32px; background: currentColor; -webkit-mask: __LOGO__ center/contain no-repeat; mask: __LOGO__ center/contain no-repeat; }
& .sbar .ic { gap: 9px; } & .sbar .ic svg { overflow: visible; }  /* 와이파이 점 · 끊김 사선이 그림 틀 밖으로 나가 잘리던 것 */
& .sbar .ic { gap: 9px; } & .sbar .ic svg { height: 15px; width: auto; }
& :is(.sbar, .lb-chat, .key, .mapx, .room, .back, .send) svg * { stroke-width: var(--w2); vector-effect: non-scaling-stroke; stroke-linecap: butt; stroke-linejoin: miter; }  /* 아이콘: 화면 테두리와 같은 굵기 · 끝은 각지게 */
& .lb-top { grid-template-columns: 1fr; height: 68px; }
& .lb-top:not(:has(.lb-goal)) { height: 0; margin-bottom: -12px; }  /* 목표가 없을 땐(안전 모드 전) 타이머 영역이 목표 자리까지 올라옴 */
& .lb-chatbox.glass { position: absolute; top: 21px; right: 24px; width: 32px; height: 32px; border: var(--w2) solid #f2eef6; border-radius: 50%; }
& .lb-chat { position: relative; } & .lb-chat::after { content: ''; position: absolute; inset: -8px; }  /* 그림은 그대로, 누르는 자리만 44 */
& .lb-chat b { color: #f2eef6; } & .lb-chat b svg { width: 19px; height: 17px; } & .lb-chat .badge { right: -9px; top: -8px; width: 8px; height: 8px; }
/* 칸 · 버튼 · 카드: 색 채움 없이 1px 선, 모서리 4px */
& .glass { background: none; -webkit-backdrop-filter: none; backdrop-filter: none; border: var(--w1) solid var(--a); border-radius: 4px; }
& .mapbox { background: #000; }
& .mapx { border: 0; color: var(--a); }
& .lb-goal { height: 68px; padding: 7px 11px; justify-content: space-between; }
& .lb-goal:has(.vea), & .lb-goal:has(.center) { justify-content: center; }
& .lbl { font-size: 10px; font-weight: 400; color: var(--a); }
& .lb-goal .goal { font-size: 15px; line-height: 19px; } & .lb-goal .lbl { font-size: 12px; line-height: 13px; }
& .lb-goal { padding-block: 5px; } & .lb-goal > * { flex: none; }  /* 세 줄(13 + 19 + 20)이 68 칸 안에 눌리지 않고 들어가게 */  /* 글자 크기 네 단계: 12 · 15 · 20 · 38 */
& .lb-goal .room[data-act] { align-self: stretch; color: var(--a); font-weight: 400; }
& .lb-goal .room::before { content: '/'; } & .lb-goal .room > svg:first-child { display: none; } & .lb-goal .room > span { margin-right: auto; color: #f2eef6; }  /* 이름만 인물 색, 뒤 글자는 흰색 (릴리 색이 1부 색과 비슷해 안 갈리던 것) */
& .idle { position: relative; }
& .roombar { display: block; width: 100%; height: 8px; flex: none; margin-top: -4px; overflow: visible; } & .roombar .done { fill-opacity: .4; } & .roombar .lock { fill: none; stroke: rgba(255,255,255,.3); stroke-width: var(--w1); vector-effect: non-scaling-stroke; }  /* 1부 방 진행 막대 (시안 B) */
& .idle::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: __C__ 0 0/10px 1px, __C__ 0 0/1px 10px, __C__ 100% 0/10px 1px, __C__ 100% 0/1px 10px, __C__ 0 100%/10px 1px, __C__ 0 100%/1px 10px, __C__ 100% 100%/10px 1px, __C__ 100% 100%/1px 10px; background-repeat: no-repeat; }  /* 네 귀퉁이 꺾쇠 */
& .idle .timer { width: 262px; height: 262px; font-size: 38px; }
& .idle .timer::before { content: ''; position: absolute; inset: -6px; border-radius: 50%; background: repeating-conic-gradient(var(--a) 0 .84deg, transparent .84deg 6deg); -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 6px), #000 calc(100% - 6px)); mask: radial-gradient(closest-side, transparent calc(100% - 6px), #000 calc(100% - 6px)); }  /* 눈금 60개 */
& .timer .tr { fill: none; stroke: var(--a); stroke-width: 1.2; opacity: .6; }
& .idle .timer .tp { stroke-width: 3.6; stroke-linecap: butt; }
/* 이름 / 값 표기 (레퍼런스 아래쪽 타일): 진행도는 시간 바로 아래 링 안에, 힌트 사용은 입력칸 위 한 줄 칸으로 */
& .timer .prog, & .idle .timer .prog { font-size: 12px; font-weight: 400; color: var(--a); } & .timer .prog b { font-weight: 700; color: #f2eef6; } & .timer .prog b::before { content: '/ '; font-weight: 400; color: var(--a); }
& .lb-stats { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
& .lb-stats .st { margin: 0 2px -4px; display: flex; justify-content: flex-end; align-items: baseline; gap: 6px; padding: 0; border: 0; font: 400 12px var(--body); color: var(--a); text-align: left; }
& .lb-stats .st b { font: 700 12px var(--body); color: #f2eef6; font-variant-numeric: tabular-nums; } & .lb-stats .st b::before { content: '/ '; font-weight: 400; color: var(--a); }
& .lb-code { border: 0; padding: 0; } & .lb-code .srow { grid-template-columns: 1fr 92px; gap: 6px; } & .lb-code .input { height: 48px; }  /* 누르는 자리 44 이상이면 충분: 버튼 · 입력칸 48 */
& .input, & .input:focus { height: 56px; border: var(--w1) solid var(--a); border-radius: 4px; background: none; }
& .btn, & .btn.ans { border: var(--w1) solid var(--a); border-radius: 4px; background: var(--a); color: #000; }
& .card { border-radius: 4px; } & .card.h1, & .card.h2, & .card.ansc { background: none; border: var(--w1) solid var(--a); }
& .card .k { font-size: 10px; font-weight: 400; color: var(--a); } & .card .k::after { content: ' /'; }
& .kbd { margin: auto -4px 0; padding: 8px 0 2px; border: 0; }
& .kbd .key:not(.wide2) { font-size: 15px; }
& .key { box-sizing: border-box; background: none; border: var(--w1) solid color-mix(in srgb, var(--a) 55%, transparent); border-radius: 3px; }
& .key.wide { color: var(--a); }
& .kbd.kc .kr4 { justify-content: flex-start; padding-inline: calc(((100cqw - 45px) / 10 + 5px) / 2); } & .kbd.kc .kr4 .key.wide { flex: 1; width: auto; }  /* 맨 아랫줄: Z는 A 바로 아래에서 시작, 지우기 키가 남은 폭(2칸)을 채워 L에서 끝남 */
& .key:active, & .key:focus-visible, & .key.mid.on { background: color-mix(in srgb, var(--a) 55%, transparent); }
& .vea .av { background: none; border-width: var(--w1); } & .wave span { width: 3px; border-radius: 0; }
/* 안전 모드 감지 창: 릴리 색 선 · 방패는 칠 없이 윤곽 두 겹 (번짐 · 반사 그림은 숨김) */
& .sfpop { --a: var(--c1); gap: 18px; padding: 30px 16px 28px; }
& .sfpop .sv svg path { fill: none; stroke: var(--a); stroke-width: var(--w2); stroke-opacity: 1; stroke-linejoin: miter; vector-effect: non-scaling-stroke; filter: none; opacity: 1; }
& .sfpop .sv svg path:nth-of-type(1), & .sfpop .sv svg path:nth-of-type(4) { display: none; }
& .sfpop .sv svg path:nth-of-type(3) { stroke-width: var(--w1); opacity: .5; }
& .load { height: var(--w3); border-radius: 0; background: color-mix(in srgb, var(--a) 25%, transparent); } & .load b { border-radius: 0; background: var(--a); }
& .bigck { background: var(--a); border-radius: 4px; }
/* 지도: 바닥 윤곽 · 아직 못 가는 방은 칠 없이 선만, 갈 방만 인물 색 칠 (그림 속 값은 style로 박혀 있어 !important) */
& .mapbox svg > path:first-child { fill: none !important; stroke: var(--a) !important; stroke-width: var(--w1) !important; }
& .mapbox svg rect { rx: 3px; } & .mapbox svg .zone { fill-opacity: .6 !important; } & .mapbox svg .lock { fill: none !important; stroke: rgba(242,238,246,.3); stroke-width: var(--w1); }
& .mapbox svg .trail { stroke-width: var(--w1) !important; stroke-linecap: butt !important; }
& .mapx { border-radius: 4px; } & .mapx:focus-visible { outline: var(--w1) solid var(--a); }
/* 연결 끊김 · 비아 끼어들기 줄무늬 · 보너스 패턴 */
& .offov { background: rgba(0,0,0,.96); } & .offov svg * { stroke-width: var(--w2); vector-effect: non-scaling-stroke; stroke-linecap: butt; }
/* 비아 등장 1) 지지직: 화면을 한 번 더 그려 띠로 잘라 내고, 띠 안의 줄마다 다르게 옆으로 밀어 물결처럼 휨 (JS veaFx). 지직할수록 띠가 넓어지고 많아짐. 위아래 끝은 흐리게 */
& .stripes { mix-blend-mode: normal; background: none; animation: none; overflow: hidden; }
& .stripes .tear { position: absolute; left: 0; right: 0; overflow: hidden; background: #000; -webkit-mask: linear-gradient(transparent, #000 22%, #000 78%, transparent); mask: linear-gradient(transparent, #000 22%, #000 78%, transparent); }
& .stripes .tear > div:first-child { position: absolute; margin: 0; }
& .stripes .streak { position: absolute; inset: 0; opacity: .45; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='120'%3E%3Cfilter id='s'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.004 .55' numOctaves='2' seed='4'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 .82 0 0 0 0 .6 0 0 0 7 -4.3'/%3E%3C/filter%3E%3Crect width='300' height='120' filter='url(%23s)'/%3E%3C/svg%3E") 0 0 / 300px 120px; }
& .stripes .hline { position: absolute; left: 0; right: 0; height: var(--w2); background: var(--c2); }
& .lb-goal.glitch { animation: none; } & .lb-goal.glitch > * { animation: vcut .2s 2.2s steps(2) both; } @keyframes vcut { to { opacity: 0; } }  /* 목표 글자는 마지막 지직 때 꺼짐 */
/* 2) 화면 색이 보라 → 주황으로 한 번에 바뀌지 않고 서서히 */
@property --a { syntax: '<color>'; inherits: true; initial-value: #cf86e6; }
& { transition: --a .8s ease; }
& .pat svg { overflow: visible; } & .pat .hex { stroke-width: var(--w2); stroke-opacity: .55; fill-opacity: .18; } & .pat .hex.on { stroke-opacity: 1; }
& .pat path { stroke-width: var(--w3); stroke-linecap: butt; stroke-linejoin: miter; }
& .pz span { border-width: var(--w2); border-color: #f2eef6; }
/* 채팅 · 보너스 화면 */
& .head { margin: -66px -14px 0; padding: 66px 14px 12px; background: none; border-bottom-color: var(--a); }
& .head .tm { border-radius: 4px; border-color: var(--a); background: none; }
& .msgs { margin: -12px -20px 0; background: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
& .msg { border-radius: 14px; } & .msg.me { background: color-mix(in srgb, var(--a) 18%, transparent); border: var(--w1) solid var(--a); border-bottom-right-radius: 3px; } & .msg.them { background: none; border: var(--w1) solid rgba(255,255,255,.3); border-bottom-left-radius: 3px; }
& .chatin { margin: -12px -14px -24px; padding: 12px 14px 24px; background: none; border-top-color: var(--a); }
& .chatin input { border: var(--w1) solid var(--a); border-radius: 4px; background: none; }
& .send { border: 0; border-radius: 4px; background: var(--a); color: #000; }
& .story { border-radius: 4px; } & .story.eva { background: none; }
'''.replace('__LOGO__', LOGO).replace('__C__', _C).replace('&', '#proto.line .ph')
