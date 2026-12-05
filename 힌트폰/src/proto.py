# 힌트폰 시제품(눌러 보는 앱) 조각을 만든다 → post_proto.py가 논리도 페이지 위쪽에 붙인다
import pathlib, sys, json
HP = pathlib.Path(sys.argv[1])          # 힌트폰 폴더
OUT = pathlib.Path(sys.argv[2])         # 조각 html

SHIELD = (HP / '로고' / 'shield_plain.svg').read_text(encoding='utf-8').replace('shield_', 'pv_shield_').replace('width="512" height="512"', 'width="100%" height="100%"')

sys.path.insert(0, str(pathlib.Path(__file__).parent)); from shipmap import ROOMS as MAP_ROOMS, HULL as MAP_HULL, INSET as MAP_INSET, RX as MAP_RX
# 화면 문구: 시나리오·대사집·논리도에 있는 문장만. 정해지지 않은 문구는 null → 회색 막대
DATA = {
    'goals': [['알렉스의 승인 확보', '알렉스의 방'], ['오펠리아의 승인 확보', '오펠리아의 방'], ['노아의 승인 확보', '노아의 방'],
              ['오펠리아 재방문', '오펠리아의 방'], ['에바의 승인 확보', '에바의 방'], ['릴리의 승인', '릴리의 방']],
    'vea': ['우선 알렉스의 방에 다시 가 보지 않을래? 뭔가 남아 있는 것 같거든.',
            '오펠리아의 보고서에 제온이 뇌에 영향을 준다고 적혀 있었지? 그쪽을 다시 확인해 보자.',
            '혹시 노아가 가져간 거 아냐? 노아 방에 가 보자!',
            '네 방에 가 보자. 뭘 바꿔 놓았는지 궁금해.',
            '…뭔가 알아낸 모양이네. 좋아. 일단 가 보자고.'],
    'card135': {'title': '제온 추진 연료 전환 실험', 'by': '— 에바 펠로노르',
                'lines': ['소규모 실험에서 추진에 이용할 수 있는 반응을 확인했다.', '하지만 반응을 오래 유지하지 못했고, 현재 추진 장치에 적용하는 방법도 해결하지 못했다.',
                          '실험 조건과 실패 기록을 함께 남긴다.', '당장 돌아갈 방법은 아니지만, 연구를 이어 갈 가치는 있다.']},
    # 시험용 코드 (코드 형식은 아직 미정)
    'codes': {
        '0000': {'kind': 'hint', 'part': 1, 'demo': True, 'hints': ['예시 문구', '예시 문구', '예시 문구'], 'answer': '예시 문구'},  # 설명용 가짜 코드: Start 누르기 전에만
        'ABCD': {'kind': 'hint', 'q': 3, 'part': 1, 'hints': ['특정 동작을 통해 숨겨진 것을 알아내자.', '드래그했을 때 뭔가 보이는 것 같다.',
                                                              '각 행성일마다 한 글자씩 하이라이트되며, 이를 합쳐 답을 알 수 있다.'], 'answer': '끝없는탐구'},
        'KLMN': {'kind': 'hint', 'q': 10, 'part': 2, 'hints': ['별자리 필름이 다시 필요해 보이네.', None, None], 'answer': None},
        'PQRS': {'kind': 'story'},
    },
    'pattern': [0, 6, 5],  # 시험용 정답: 가운데 → 왼쪽 위 → 왼쪽 아래 (실제 정답은 보너스 문제 담당에게 받기)
    'map': {'rooms': [list(r) for r in MAP_ROOMS], 'hull': MAP_HULL, 'inset': MAP_INSET, 'rx': MAP_RX},
    'vea_intro': [['보호 시스템 로딩 중…', '로딩 완료.'], ['안녕! 나는 Virtual Entity AI.', '줄여서 V.E.A.', '그냥 비아라고 불러도 돼.']],
}

CSS = r'''
#proto { --ch-alex: #E53935; --cht-alex: #E57373; --ch-ophelia: #FDD835; --cht-ophelia: #FFF176; --ch-noah: #43A047; --cht-noah: #81C784; --ch-eva: #1E88E5; --cht-eva: #64B5F6; --ch-lily: #8E24AA; --cht-lily: #BA68C8; --ch-vea: #FB8C00; --c1: #cf86e6; --c2: #ffae4d; --err: #e5484d; --c0: #e9e6ee; }  /* 편집 패널에서 바꾸는 색 */

#proto { display: grid; gap: 16px; }
#proto .proto-wrap { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 28px; align-items: start; }
@media (max-width: 860px) { #proto .proto-wrap { grid-template-columns: minmax(0, 1fr); justify-items: center; } }
#proto .stage { width: 384px; height: 827px; position: relative; }
#proto .ph { position: absolute; left: 0; top: 0; width: 384px; height: 827px; border-radius: 52px; border: 12px solid #050407; background: #000; overflow: hidden;
  box-shadow: 0 0 0 1px var(--line), 0 18px 50px rgba(0,0,0,.45); transform-origin: 0 0; color: #f2eef6; font-family: var(--body); user-select: none; -webkit-user-select: none; }
#proto .layer { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 34px 18px 22px; gap: 14px; }
#proto .hidden { display: none !important; }
#proto .layer.enter { animation: penter .5s ease-out; }
@keyframes penter { from { opacity: 0; transform: scale(.96); } }
#proto .sv { position: relative; width: 140px; height: 140px; flex: none; }
#proto .sv > * { position: absolute; inset: 0; width: 100%; height: 100%; }
#proto .sv.zoom .sv-in { animation: ppop .5s ease-out; }
#proto .sf-t { animation: pfadein .5s .3s both; }
@keyframes kbup { from { transform: translateY(100%); } }
#proto .kbd.up { animation: kbup .28s cubic-bezier(.2,.8,.3,1); }
@keyframes pfadein { from { opacity: 0; transform: translateY(6px); } }
#proto .ph.paused * { animation-play-state: paused !important; }
#proto .pz { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; background: rgba(0,0,0,.55); cursor: pointer; }
#proto .pz span { width: 84px; height: 84px; border-radius: 50%; border: 2px solid rgba(255,255,255,.7); display: grid; place-items: center; }
#proto .glass { background: rgba(24, 21, 30, .62); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1.5px solid rgba(255,255,255,.12); border-radius: 14px; }
#proto .timer { width: 156px; height: 156px; margin: 2px auto 0; flex: none; display: grid; place-items: center; position: relative; font: 700 30px var(--display); font-variant-numeric: tabular-nums; letter-spacing: .01em; }
#proto .timer svg { position: absolute; inset: 0; transform: rotate(-90deg); }
#proto .timer span { position: relative; }
#proto .tup .timer [data-time] { color: var(--err); }
#proto .timer .prog { position: absolute; left: 0; right: 0; top: 66%; text-align: center; font: 600 12px var(--body); letter-spacing: 0; color: rgba(242,238,246,.75); } #proto .idle .timer .prog { font-size: 15px; }  /* 링 위에 숫자 */
#proto .timer .tr { fill: rgba(12,10,16,.45); stroke: rgba(255,255,255,.12); stroke-width: 7; }
#proto .timer .tp { fill: none; stroke: var(--c1); stroke-width: 7; stroke-linecap: round; }
#proto .p2 .timer .tp { stroke: var(--c2); }
#proto .sbar { position: absolute; top: 0; left: 0; right: 0; height: 30px; padding: 0 26px; display: flex; align-items: center; justify-content: space-between; font: 700 12px var(--body); color: #f2eef6; z-index: 5; pointer-events: none; font-variant-numeric: tabular-nums; }
#proto .sbar .ic { display: flex; gap: 6px; align-items: center; }
#proto .sbar .off { color: var(--err); }
#proto .idle { flex: 1; display: grid; place-items: center; }
#proto .idle .timer { width: 260px; height: 260px; margin: 0; font-size: 50px; }
#proto .idle .timer circle { stroke-width: 4.5; }
#proto .pre .timer .tp { stroke: var(--c0); }  /* 안전 모드 전엔 어느 화면이든 흰 링 (연결 끊김 포함) */
#proto .lb { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }


#proto .lb-top { display: grid; grid-template-columns: 76px 1fr; gap: 10px; height: 76px; }
#proto .lb-chatbox { height: 76px; border-radius: 16px; display: grid; } #proto .lb-chat { height: 100%; display: grid; justify-items: center; align-content: center; gap: 4px; cursor: pointer; font: 500 11px var(--body); color: #f2eef6; }
#proto .lb-chat b { position: relative; display: grid; color: var(--c1); } #proto .lb-chat b svg { width: 42px; height: 38px; } #proto .p2 .lb-chat b { color: var(--c2); } #proto .pre .lb-chat b { color: var(--c0); } #proto .lb-chat .badge { right: -8px; top: -6px; }

#proto .lb-goal { height: 76px; box-sizing: border-box; padding: 8px 14px; border-radius: 16px; display: flex; flex-direction: column; justify-content: center; gap: 2px; position: relative; overflow: hidden; }
#proto .lb-goal .lbl { font-size: 10px; line-height: 1.2; } #proto .lb-goal .goal { font-size: 15px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#proto .lb-goal .center { flex-direction: row; gap: 10px; justify-content: flex-start; } #proto .lb-goal .bigck { width: 34px; height: 34px; } #proto .lb-goal .bigck svg { width: 18px; height: 18px; }
#proto .lb-goal:has(.vea) { flex-direction: row; align-items: center; gap: 10px; } #proto .lb-goal .vea { align-items: center; } #proto .lb-goal .wave { height: 30px; flex: 1; }
#proto .p1 .lb-goal { border-color: var(--c1); } #proto .p2 .lb-goal { border-color: var(--c2); }
#proto .vearow { position: relative; flex: 1; align-self: stretch; display: flex; align-items: center; min-height: 30px; }
#proto .vearow .vea { position: absolute; top: 50%; translate: 0 -50%; left: calc(50% - 19px); } #proto .vearow.talk .vea { left: 0; } #proto .vearow .wave { margin-left: 48px; }
#proto .vearow.talk.mv .vea { animation: veal .6s cubic-bezier(.65,0,.35,1) both; } @keyframes veal { from { left: calc(50% - 19px); } }  /* 1) V가 가운데 → 왼쪽 */
#proto .vearow.talk.mv .wave { animation: veaw .3s .65s both; } @keyframes veaw { from { opacity: 0; } }  /* 2) 다 옮겨 간 뒤에 음성 */
#proto .vearow.talk.mv.enter .vea { animation: veae 1.5s both; } #proto .vearow.talk.mv.enter .wave { animation-delay: 1.5s; }  /* 처음 등장: 가운데에서 나타난 뒤 왼쪽으로 */
@keyframes veae { 0% { left: calc(50% - 19px); opacity: 0; scale: .85; animation-timing-function: ease-out; } 35% { left: calc(50% - 19px); opacity: 1; scale: 1; } 55% { left: calc(50% - 19px); animation-timing-function: cubic-bezier(.65,0,.35,1); } 100% { left: 0; } }  /* 가운데에서 살짝 커지며 나타나고, 잠깐 멈췄다가 왼쪽으로 */
#proto .vearow.mv:not(.talk) .wave { animation: veaw2 .25s forwards; } @keyframes veaw2 { to { opacity: 0; } }  /* 3) 음성이 먼저 꺼지고 */
#proto .vearow.mv:not(.talk) .vea { animation: vear .6s .3s cubic-bezier(.65,0,.35,1) both; } @keyframes vear { from { left: 0; } }  /* 4) 그다음 가운데로 */
#proto .lb-goal[data-act] { cursor: pointer; } #proto .lb-goal .room { font-size: 12px; } #proto .lb-goal .vea .av { width: 30px; height: 30px; }
#proto .lb-used { margin: 0 6px -6px; text-align: right; font: 500 12px var(--body); color: rgba(255,255,255,.65); }
#proto .lb-code .srow { grid-template-columns: 1fr 84px; }
#proto .lb.off .lb-chatbox, #proto .lb.off .lb-code, #proto .lb.off .lb-used { opacity: .45; pointer-events: none; }
#proto .lb.unoff :is(.lb-chatbox, .lb-code, .lb-used) { animation: unoff .7s ease both; } @keyframes unoff { from { opacity: .45; } }
#proto .lb.tooff :is(.lb-chatbox, .lb-code, .lb-used) { animation: tooff .5s ease both; } @keyframes tooff { from { opacity: 1; } }
#proto .lb-code { padding: 12px; border-radius: 18px; display: grid; gap: 10px; } #proto .lb-in { position: relative; } #proto .lb-in .input { width: 100%; box-sizing: border-box; }
#proto .mapov.hpov { animation: none; } #proto .mapov.hpov.new { animation: pfadein .25s; }
#proto .hpop { display: flex; flex-direction: column; gap: 10px; max-height: 80%; padding-top: 16px; } #proto .mapbox.hpop { padding-top: 12px; } #proto .hpop .hph { display: flex; align-items: center; justify-content: space-between; gap: 8px; } #proto .hpop .hph .mapx { position: static; flex: none; } #proto .hpop .hpt { font: 700 16px var(--body); padding: 0 4px; }  /* 제목과 X를 한 줄에 */ #proto .hpop .scroll { overflow: auto; display: grid; gap: 10px; }
#proto .idle .timer .tp { stroke: var(--c0); }
#proto .p1 .lb .idle .timer .tp { stroke: var(--c1); } #proto .p2 .lb .idle .timer .tp { stroke: var(--c2); }  /* 안전 모드 전: 아직 릴리 안내 전이라 무채색 */
#proto .kbd { margin: auto -14px -18px; padding: 10px 4px 14px; border-radius: 20px 20px 0 0; display: grid; gap: 8px; flex: none; }
#proto .chatin + .kbd { margin-top: 8px; }
#proto .ck .key { font: 500 16px var(--body); }
#proto .ck .key.num { font: 700 15px 'IBM Plex Mono', monospace; }
#proto .key.mid { width: 40px; background: rgba(255,255,255,.07); }
#proto .key.mid.on { background: color-mix(in srgb, var(--c1) 55%, transparent); }
#proto .p2 .key.mid.on { background: color-mix(in srgb, var(--c2) 55%, transparent); }
#proto .key.wide2 { width: 58px; font: 700 12px var(--body) !important; background: rgba(255,255,255,.07); }
#proto .key.space { width: 170px; }
#proto .kr { display: flex; justify-content: center; gap: 5px; }
#proto .key { width: 30px; height: 42px; border-radius: 7px; display: grid; place-items: center; font: 700 16px 'IBM Plex Mono', monospace; color: #f2eef6; background: rgba(255,255,255,.13); cursor: pointer; user-select: none; -webkit-user-select: none; }
#proto .key.num { background: rgba(255,255,255,.07); }
#proto .key.wide { width: 44px; }
#proto .kbd { container-type: inline-size; padding-inline: 6px; padding-bottom: 22px; } #proto .kbd .key { flex: none; width: calc((100cqw - 45px) / 10); }  /* 키 폭 = 판 폭에서 고르게 (넘치지 않아 좌우 여백이 같음) · 두 키보드 같이 */
#proto .kbd.kc .kr4 { justify-content: flex-end; } #proto .kbd .key.wide, #proto .kbd .key.mid { width: calc((100cqw - 45px) * .15 + 2.5px); }  /* 지우기 · 시프트 = 키 1.5칸 → 줄 끝이 P와 같음 · 간격도 같음 */
#proto .kbd .key.wide2 { width: calc((100cqw - 45px) * .2 + 5px); } #proto .kbd .key.space { flex: 1; width: auto; }  /* 한/영 = 키 2칸 · 띄어쓰기가 남는 폭을 채움 */
#proto .key:active, #proto .key:focus-visible { background: color-mix(in srgb, var(--c1) 55%, transparent); outline: none; }
#proto .p2 .key:active, #proto .p2 .key:focus-visible { background: color-mix(in srgb, var(--c2) 55%, transparent); }
#proto .srow { display: grid; grid-template-columns: 1fr 52px; gap: 8px; }
#proto .srow .btn { height: auto; }
#proto .badge { position: absolute; right: -2px; top: -3px; width: 11px; height: 11px; border-radius: 50%; background: var(--err); }
#proto .lbl { font-size: 12px; font-weight: 700; }
#proto .p1 .lbl, #proto .t-lily { color: color-mix(in srgb, var(--c1), white 15%); }
#proto .p2 .lbl, #proto .t-via { color: color-mix(in srgb, var(--c2), white 8%); }
#proto .goal { font: 700 19px/1.35 var(--display); }
#proto .room { display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: 14px; color: color-mix(in srgb, var(--c1), white 15%); }
#proto .room[data-act] { cursor: pointer; align-self: flex-start; border-radius: 6px; }
#proto .room[data-act]:focus-visible { outline: 2px solid var(--c1); outline-offset: 3px; }
#proto .mapov { position: absolute; inset: 0; z-index: 3; display: grid; place-items: center; padding: 18px; animation: pfadein .25s; }  /* 팝업 뒤 화면은 어둡게 하지 않음 */
#proto .mapbox { position: relative; width: 100%; padding: 50px 12px 16px; background: rgba(24,21,30,.94); }
#proto .sfpop { display: grid; justify-items: center; gap: 14px; padding: 26px 16px 24px; } #proto .sfpop .sv { width: 108px; height: 108px; }
#proto .mapbox svg { display: block; width: 100%; height: auto; }
#proto .mapx { position: absolute; right: 10px; top: 10px; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; border: 1.5px solid rgba(255,255,255,.18); }
#proto .mapx:focus-visible { outline: 2px solid var(--c1); }
#proto .ex { color: rgba(242,238,246,.45); font: 400 13px/1.5 var(--body); }
#proto .btn { height: 52px; border-radius: 10px; display: grid; place-items: center; font: 700 15px var(--body); cursor: pointer; border: 1.5px solid rgba(255,255,255,.2); background: rgba(24,21,30,.72); color: #f2eef6; position: relative; }
#proto .btn.next1 { color: color-mix(in srgb, var(--c1), white 15%); } #proto .btn.next2 { color: color-mix(in srgb, var(--c2), white 8%); }
#proto .btn.ans { background: color-mix(in srgb, color-mix(in srgb, var(--c1), black 30%) 50%, transparent); border-color: var(--c1); color: #fff; } #proto .p2 .btn.ans { background: color-mix(in srgb, color-mix(in srgb, var(--c2), black 30%) 50%, transparent); border-color: var(--c2); }  /* 정답 버튼: 흰색 말고 부 색 반투명 */
#proto .btn:active { transform: translateY(1px); }
#proto .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
#proto .head { display: grid; grid-template-columns: 96px 1fr 96px; align-items: center; margin: -34px -18px 0; padding: 34px 18px 12px; box-sizing: content-box; min-height: 40px; border-bottom: 1px solid rgba(255,255,255,.16); background: rgba(12,10,16,.5); }
#proto .head .ttl { text-align: center; font: 700 16px var(--display); }
#proto .head .ttl .sub { display: block; margin-top: 2px; font: 500 11px var(--body); color: rgba(255,255,255,.6); }
#proto .head .tm { justify-self: end; display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px 4px 8px; border-radius: 99px; border: 1px solid rgba(255,255,255,.2); background: rgba(255,255,255,.08); font: 700 13px var(--body); font-variant-numeric: tabular-nums; }
#proto .head .tm svg { width: 13px; height: 13px; opacity: .75; }
#proto .back { width: 36px; height: 36px; display: grid; place-items: center; cursor: pointer; border-radius: 50%; }
#proto .input { height: 54px; border-radius: 10px; padding: 0 16px; font: 700 20px 'IBM Plex Mono', monospace; letter-spacing: .12em; background: rgba(24,21,30,.72); border: 1.5px solid rgba(255,255,255,.2); color: #fff; outline: none; width: 100%; text-transform: uppercase; }
#proto .input:focus { border-color: rgba(255,255,255,.45); }
#proto .scroll { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-bottom: 6px; scrollbar-width: none; }
#proto .card { border-radius: 12px; padding: 12px 14px; display: grid; gap: 6px; font-size: 14px; line-height: 1.5; }
#proto .card.h1 { background: color-mix(in srgb, color-mix(in srgb, var(--c1), black 35%) 30%, transparent); border: 1.5px solid var(--c1); }
#proto .card.h2 { background: color-mix(in srgb, color-mix(in srgb, var(--c2), black 30%) 28%, transparent); border: 1.5px solid var(--c2); }
#proto .card .k { font-size: 12px; font-weight: 700; }
#proto .card.ansc { background: color-mix(in srgb, color-mix(in srgb, var(--c1), black 55%) 60%, transparent); border: 1.5px solid var(--c1); color: #fff; } #proto .p2 .card.ansc { background: color-mix(in srgb, color-mix(in srgb, var(--c2), black 55%) 60%, transparent); border-color: var(--c2); }  /* 정답 칸: 힌트 카드처럼 반투명, 대신 덜 투명하고 더 어둡게 */
#proto .card.ansc .v { font: 700 22px var(--display); }
#proto .vea { display: flex; gap: 10px; align-items: flex-start; }
#proto .vea .av { flex: none; width: 48px; height: 48px; border-radius: 50%; border: 1.5px solid var(--c2); background: color-mix(in srgb, color-mix(in srgb, var(--c2), black 30%) 30%, transparent); display: grid; place-items: center; font: 700 14px var(--body); color: color-mix(in srgb, var(--c2), white 8%); }
#proto .wave { display: flex; gap: 4px; align-items: center; height: 46px; justify-content: center; }
#proto .wave span { width: 5px; border-radius: 3px; background: var(--c2); animation: pwave 1s infinite ease-in-out; }
@keyframes pwave { 0%, 100% { transform: scaleY(.35); } 50% { transform: scaleY(1); } }
#proto .center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; text-align: center; }
#proto .timer.start { cursor: pointer; }
#proto .offov { position: absolute; inset: 0; z-index: 4; display: flex; flex-direction: column; justify-content: center; padding: 200px 22px 40px; background: rgba(8,6,12,.96); }
#proto .offov.lb-off { justify-content: flex-end; padding: 0 22px 44px; } #proto .offov .center { flex: none; }
#proto .offon .timer { z-index: 5; }
#proto .offmsg { margin: 0; font: 700 17px var(--display); color: #f2eef6; }
#proto .load { width: 160px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.16); overflow: hidden; }
#proto .load b { display: block; height: 100%; width: 0; background: var(--c1); border-radius: 3px; }
#proto .load.go b { animation: pload var(--d, 2s) linear forwards; }
@keyframes pload { to { width: 100%; } }
#proto .bigck { width: 76px; height: 76px; border-radius: 50%; background: var(--c1); display: grid; place-items: center; animation: ppop .4s; }
@keyframes ppop { from { transform: scale(.4); opacity: 0; } }
#proto .story { border-radius: 12px; padding: 14px 16px; font-size: 14px; line-height: 1.6; }
#proto .story.eva { background: rgba(30,136,229,.25); border: 1.5px solid #64b5f6; }
#proto .story .by { text-align: right; color: rgba(242,238,246,.7); font-size: 13px; margin-top: 6px; }
#proto .pat { position: relative; width: 280px; height: 280px; margin: 0 auto; touch-action: none; }
#proto .pat svg { width: 100%; height: 100%; }
#proto .msgs { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; scrollbar-width: none; margin: -14px -18px 0; padding: 16px 18px; background: rgba(12,10,16,.62); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
#proto .msg { max-width: 76%; border-radius: 16px; padding: 10px 14px; font-size: 14px; line-height: 1.5; word-break: break-word; }
#proto .msg.me { align-self: flex-end; background: color-mix(in srgb, color-mix(in srgb, var(--c1), black 35%) 40%, transparent); border: 1.5px solid var(--c1); }
#proto .msg.them { align-self: flex-start; background: rgba(24,21,30,.8); border: 1.5px solid rgba(255,255,255,.16); display: grid; gap: 6px; width: 60%; }
#proto .chatin { display: grid; grid-template-columns: 1fr 48px; gap: 8px; margin: -14px -18px -22px; padding: 12px 18px 22px; border-top: 1px solid rgba(255,255,255,.16); background: rgba(12,10,16,.5); }
#proto .chatin input { height: 48px; border-radius: 24px; padding: 0 16px; background: rgba(24,21,30,.8); border: 1.5px solid rgba(255,255,255,.2); color: #fff; font: 400 15px var(--body); outline: none; }
#proto .send { width: 48px; height: 48px; border-radius: 50%; background: color-mix(in srgb, color-mix(in srgb, var(--c1), black 35%) 50%, transparent); border: 1.5px solid var(--c1); display: grid; place-items: center; cursor: pointer; }
#proto .glitch { animation: pglitch .9s steps(2) 2; }
@keyframes pglitch { 0% { transform: translate(0); filter: none; } 20% { transform: translate(-4px, 2px); filter: hue-rotate(40deg); } 40% { transform: translate(5px, -1px); } 60% { transform: translate(-2px, 0); filter: hue-rotate(-30deg) saturate(1.6); } 100% { transform: translate(0); } }
#proto .stripes { position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, transparent 0 28px, color-mix(in srgb, var(--c2) 55%, transparent) 28px 34px, transparent 34px 90px); mix-blend-mode: screen; animation: pstripes .25s steps(3) infinite; }
@keyframes pstripes { 50% { transform: translateX(14px); } }
#proto .black { position: absolute; inset: 0; background: #000; }
#proto .blink { animation: pblink 1.6s infinite; }
@keyframes pblink { 50% { opacity: .35; } }
#proto .panel { display: grid; gap: 14px; }
#proto .panel h3 { font: 700 15px var(--display); margin: 0; }
#proto .panel .grp { display: flex; flex-wrap: wrap; gap: 8px; }
#proto .panel button { font: 700 13px var(--body); padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer; }
#proto .panel button:hover:not(:disabled), #proto .panel button:focus-visible { border-color: var(--lily); }
#proto .panel button:disabled { opacity: .4; cursor: default; }
#proto .panel button[aria-pressed="true"] { background: var(--lily-soft); border-color: var(--lily); color: var(--lily); }
#proto .panel .jump { display: grid; gap: 6px; } #proto .panel .jump .grp { align-items: center; } #proto .panel .jump .state { min-width: 44px; }
#proto .panel .codes { font-size: 13px; color: var(--muted); display: grid; gap: 4px; }
#proto .panel .codes code { font: 700 13px 'IBM Plex Mono', monospace; color: var(--ink); background: var(--sys-soft); padding: 1px 6px; border-radius: 5px; }
#proto .panel .state { font-size: 13px; color: var(--muted); }
#proto .ed { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; display: grid; gap: 10px; }
#proto .ed summary { font: 700 15px var(--display); cursor: pointer; }
#proto .ed[open] { gap: 10px; } #proto .ed[open] > * + * { margin-top: 10px; }
#proto .ed-tabs { display: flex; gap: 6px; } #proto .ed-tabs button[aria-selected="true"] { border-color: var(--lily); color: var(--lily); }
#proto .ed-list { display: grid; gap: 8px; max-height: 420px; overflow: auto; padding-right: 4px; }
#proto .ed-row { display: grid; gap: 3px; } #proto .ed-row small { font-size: 11px; color: var(--muted); }
#proto .ed-row.on small::after { content: ' · 바꿈'; color: var(--lily); }
#proto .ed-row input[type=text], #proto .ed input[type=search], #proto .ed textarea { width: 100%; box-sizing: border-box; font: 400 14px var(--body); color: var(--ink); background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 7px 9px; }
#proto .ed-row.inl { grid-template-columns: 1fr auto; align-items: center; } #proto .ed-row input[type=color] { width: 48px; height: 30px; border: 0; background: none; padding: 0; }
#proto .ed-row.sz { grid-template-columns: 1fr auto; } #proto .ed-row.sz input[type=range] { grid-column: 1 / -1; width: 100%; accent-color: var(--lily); } #proto .ed-row.sz output { font: 700 12px var(--body); color: var(--ink); }
#proto .ed-row input[type=number] { width: 72px; font: 400 14px var(--body); color: var(--ink); background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; }
'''

HTML = '''<section id="proto" class="line">
<h2 class="grp-title">시험해 보기</h2>
<div class="proto-wrap">
  <div class="stage" id="pv-stage"><div class="ph pre" id="pv"><div class="sbar" id="pv-sbar" aria-hidden="true"></div><div class="layer" id="pv-screen"></div><div class="pz hidden" id="pv-pz" role="button" tabindex="0" aria-label="계속"><span><svg width="30" height="34" viewBox="0 0 30 34"><path d="M4 2 L28 17 L4 32 Z" fill="#fff"/></svg></span></div></div></div>
  <div class="panel">
    <div><h3>진행 바꾸기</h3><p class="state" id="pv-state"></p></div>
    <div class="grp"><button type="button" id="pv-pause" aria-pressed="false">일시정지</button></div>
    <div class="grp" id="pv-wifi" role="group" aria-label="와이파이 칸 수"><span class="state">와이파이</span><button type="button" data-wifi="3" aria-pressed="true">3칸</button><button type="button" data-wifi="2" aria-pressed="false">2칸</button><button type="button" data-wifi="1" aria-pressed="false">1칸</button><button type="button" data-wifi="0" aria-pressed="false">0칸</button></div>
    <label class="state" style="display:grid;gap:4px">진행도 (서버에서 받는 값) <input type="range" id="pv-prog" min="0" max="100" value="0" aria-label="진행도"></label>
    <div class="grp" id="pv-ctl"></div>
    <div><h3>단계 건너뛰기</h3></div>
    <div class="jump" id="pv-jump"></div>
    <div><h3>시험용 코드</h3></div>
    <div class="codes">
      <span><code>0000</code> 설명용 가짜 코드 · Start 누르기 전에만 · 힌트 3단계 + 정답 + 진행도</span>
      <span><code>ABCD</code> 1부 힌트 (문제 3) · 비아 등장 전에만 · 힌트 3단계 + 정답</span>
      <span><code>KLMN</code> 2부 힌트 (문제 10) · 비아 등장 뒤에만</span>
      <span><code>PQRS</code> 스토리 코드 → 보너스 패턴 (시험용 정답: 가운데 → 왼쪽 위 → 왼쪽 아래)</span>
      <span>그 밖의 코드는 오류로 처리돼요. 코드와 패턴 정답은 시험용이에요.</span>
    </div>
    <details class="ed" id="pv-ed"><summary>편집 패널 · 문구 · 색 · 글자 크기</summary>
      <p class="state">바꾸면 폰에 바로 보여요. 이 브라우저에 저장되고, 원본에 넣으려면 ‘내보내기’로 복사해서 전해 주세요.</p>
      <div class="ed-tabs" role="tablist"><button type="button" data-ed="text" aria-selected="true">문구</button><button type="button" data-ed="color" aria-selected="false">색</button><button type="button" data-ed="size" aria-selected="false">글자 크기</button></div>
      <div class="ed-pane" data-pane="text"><input type="search" id="pv-ed-q" placeholder="문구 찾기" aria-label="문구 찾기"><p class="state">폰 화면에 한 번 나온 문구가 여기 쌓여요. 진행을 바꿔 가며 화면을 띄워 보세요.</p><div id="pv-ed-text" class="ed-list"></div></div>
      <div class="ed-pane" data-pane="color" hidden><div id="pv-ed-color" class="ed-list"></div></div>
      <div class="ed-pane" data-pane="size" hidden><div id="pv-ed-size" class="ed-list"></div></div>
      <div class="grp"><button type="button" id="pv-ed-out">내보내기 (복사)</button><button type="button" id="pv-ed-reset">모두 되돌리기</button></div>
      <textarea id="pv-ed-io" rows="3" placeholder="내보낸 내용을 여기 붙여 넣고 ‘불러오기’" aria-label="편집 내용 붙여 넣기"></textarea>
      <div class="grp"><button type="button" id="pv-ed-in">불러오기</button><span class="state" id="pv-ed-msg" role="status"></span></div>
    </details>
  </div>
</div>
</section>
'''

JS = r'''<script>
(() => {
const D = __DATA__, SH = __SHIELDS__, APPICON = __APPICON__;
const $ = s => document.getElementById(s);
const ph = $('pv'), scr = $('pv-screen');
const ICON = {
  chatL: '<svg width="38" height="34" viewBox="0 0 38 34" aria-hidden="true"><path d="M7 3 H31 A5 5 0 0 1 36 8 V20 A5 5 0 0 1 31 25 H17 L9 31 V25 H7 A5 5 0 0 1 2 20 V8 A5 5 0 0 1 7 3 Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="12" cy="14" r="2.2" fill="currentColor"/><circle cx="19" cy="14" r="2.2" fill="currentColor"/><circle cx="26" cy="14" r="2.2" fill="currentColor"/></svg>',
  shift: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M9 2 2 9.5h4V16h6V9.5h4z"/></svg>',
  del: '<svg width="24" height="18" viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M8 1.5h13a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H8L1.5 9z"/><path d="M12 6l6 6M18 6l-6 6"/></svg>',
  sw: '<svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true"><path d="M8 11.5 10.4 8.6a3.5 3.5 0 0 0-4.8 0zM8 3.2a8.6 8.6 0 0 1 5.9 2.3l1.3-1.5A10.6 10.6 0 0 0 8 1.2 10.6 10.6 0 0 0 .8 4l1.3 1.5A8.6 8.6 0 0 1 8 3.2zm0 2.9a5.7 5.7 0 0 1 3.9 1.5L13.1 6A7.6 7.6 0 0 0 8 4.1 7.6 7.6 0 0 0 2.9 6l1.2 1.6A5.7 5.7 0 0 1 8 6.1z"/></svg>',
  swoff: '<svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M1.5 4.5a9.5 9.5 0 0 1 13 0M4 7a6 6 0 0 1 8 0" opacity=".45"/><path d="M2 1l12 10"/></svg>',
  bat: '<svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true"><rect x=".75" y=".75" width="19.5" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".6"/><rect x="2.5" y="2.5" width="13" height="7" rx="1.6" fill="currentColor"/><rect x="21.5" y="4" width="1.8" height="4" rx=".9" fill="currentColor" opacity=".6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M13 3 L6 10 L13 17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pin: '<svg width="14" height="18" viewBox="-8 -9 16 18"><path d="M0 8 C-7 0 -6 -7 0 -7 C6 -7 7 0 0 8 Z" style="fill:var(--c1)"/><circle cx="0" cy="-1.5" r="2.4" fill="#211e26"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  chev: '<svg width="8" height="12" viewBox="0 0 8 12"><path d="M2 2 L6 6 L2 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  send: '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M3 10 H17 M11 4 L17 10 L11 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ck: '<svg width="40" height="40" viewBox="0 0 40 40"><path d="M10 21 L17 28 L30 13" fill="none" stroke="#211e26" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  wifi: '<svg width="70" height="60" viewBox="-35 -30 70 60"><path d="M-22 -4 A31 31 0 0 1 22 -4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".35"/><path d="M-13 5 A18 18 0 0 1 13 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".35"/><circle cx="0" cy="14" r="3.5" fill="currentColor"/><path d="M-20 -18 L20 22" style="stroke:var(--c2)" stroke-width="3" stroke-linecap="round"/></svg>',
};
const NM = { 알렉스: 'var(--ch-alex)', 오펠리아: 'var(--ch-ophelia)', 노아: 'var(--ch-noah)', 에바: 'var(--ch-eva)', 릴리: 'var(--ch-lily)' };
const NMT = { 알렉스: 'var(--cht-alex)', 오펠리아: 'var(--cht-ophelia)', 노아: 'var(--cht-noah)', 에바: 'var(--cht-eva)', 릴리: 'var(--cht-lily)' };  // 이름 글자색 (palette.py)
const tint = t => esc(t).replace(/(알렉스|오펠리아|노아|에바|릴리)(?=의 방)/g, n => `<span style="color:${NMT[n]}">${n}</span>`);
const bars = () => '<span class="ex">예시 문구</span>';  // 정해지지 않은 문구 자리
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const wave = () => '<div class="wave">' + [10,22,36,18,44,28,40,24,34,16,26,12].map((h, i) => `<span style="height:${h}px;animation-delay:${i*0.07}s"></span>`).join('') + '</div>';

let S, timers = [];
let PAUSED = false;
function arm(t) { t.due = Date.now() + t.left; t.id = setTimeout(() => { timers = timers.filter(x => x !== t); t.fn(); }, t.left); }
function later(fn, ms) { const t = { fn, left: ms }; timers.push(t); arm(t); return t; }
function clearLater() { timers.forEach(t => clearTimeout(t.id)); timers = []; }
function setPause(on) {
  if (on === PAUSED) return; PAUSED = on;
  if (on) timers.forEach(t => { clearTimeout(t.id); t.left = Math.max(0, t.due - Date.now()); });
  else timers.forEach(arm);
  ph.classList.toggle('paused', on); $('pv-pz').classList.toggle('hidden', !on); panel();
}
function reset() {
  clearLater(); if (typeof PAUSED !== 'undefined' && PAUSED) setPause(false); const pg = document.getElementById('pv-prog'); if (pg) pg.value = 0;
  S = { prog: 0, phase: 'pre', ct: [], ckb: false, klang: 'ko', kshift: false, view: 'main', time: 6300, run: false, goal: 0, vea: 0, story1: false, code: '', open: {}, used: {}, showHints: false,
        chat: [], unread: 0, offline: false, celebrate: false, patPath: [], patBad: false, introStep: 0, pending: false };
  render();
}
setInterval(() => { if (!PAUSED && S.run && S.time > 0 && !S.tup && !S.phase.startsWith('end')) { S.time--; if (!S.time) return timeUp(); const el = scr.querySelector('[data-time]'); if (el) el.textContent = fmt(); const rg = scr.querySelector('[data-ring]'); if (rg) { rg.setAttribute('stroke-dashoffset', ringOff()); rg.closest('.timer').style.setProperty('--off', ringOff()); } scr.querySelectorAll('[data-tm]').forEach(e => e.textContent = fmt()); } }, 1000);
const fmt = () => Math.floor(S.time / 3600) + ':' + String(Math.floor(S.time / 60) % 60).padStart(2, '0') + ':' + String(S.time % 60).padStart(2, '0');  // 105분 → 1:45:00
function timeUp() { clearLater(); S.tup = true; S.offline = false; render(); }  // 따로 페이지 없이 지금 화면 그대로 · 타이머 글자만 빨강
const part = () => S.phase === 'p2' ? 2 : 1;

function setBg() {
  ph.className = 'ph ' + (S.phase === 'pre' ? 'pre' : S.phase === 'p2' ? 'p2' : 'p1') + (PAUSED ? ' paused' : '');
}
let WIFI = 3;  // 와이파이 칸 수 (조작판에서 바꿔 봄)
function sbar() {  // 상태 표시줄: 폰 시각 · 와이파이 · 배터리
  const d = new Date(), t = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  $('pv-sbar').innerHTML = S.phase === 'end_escape' ? '' : `<span>${t}</span><span class="ic">${S.offline ? `<span class="off" aria-label="연결 끊김">${ICON.swoff}</span>` : `<span aria-label="와이파이 ${WIFI}칸">${ICON['sw' + WIFI]}</span>`}${ICON.bat}</span>`;
}
setInterval(() => S && sbar(), 20000);
function ringOff() { return (100 * (1 - S.time / 6300)).toFixed(2); }  // 남은 시간 비율만큼 링이 남음
function timerBox() {
  return `<div class="timer" style="--off:${ringOff()}"><svg viewBox="0 0 156 156" aria-hidden="true"><circle class="tr" cx="78" cy="78" r="72"/><circle class="tp" data-ring cx="78" cy="78" r="72" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${ringOff()}"/></svg><span data-time>${fmt()}</span>${S.phase !== 'pre' || S.run ? progBox() : ''}</div>`;
}
function progBox() {  // 전환부(진짜 이름 입력 ~ 비아 등장)는 50 고정
  const v = S.trans || S.view === 'intro' ? 50 : S.prog;
  return `<small class="prog" data-prog><span>진행도</span> <b>${v}%</b></small>`;  // 진행도: 서버에서 실시간으로 받는 값
}
function head(title, sub = '') {  // sub: 제목 아래 작은 줄
  return `<div class="head"><div class="back" data-act="home" role="button" aria-label="뒤로" tabindex="0">${ICON.back}</div><div class="ttl">${title}${sub ? `<small class="sub">${sub}</small>` : ''}</div><div class="tm">${ICON.clock}<span data-tm>${fmt()}</span></div></div>`;
}

let LASTOFF = false;
const ROOMBAR = false;  // 방 진행 막대: 앞으로 갈 방을 너무 미리 알려 줘서 일단 꺼 둠. true로 바꾸면 다시 나옴
const PEOPLE = ['알렉스', '오펠리아', '노아', '에바', '릴리'];
function roomBar() {  // 1부 방 진행: 지금 목표의 인물은 진하게, 앞 목표 인물은 옅게, 나머지는 선만 (오펠리아 재방문 땐 오펠리아가 다시 진하게)
  const who = i => D.goals[i][1].replace('의 방', ''), now = who(S.goal), done = new Set(D.goals.slice(0, S.goal).map((_, i) => who(i)));
  const W = 340, H = 8, d = 4, gap = 4, w = (W - d - 4 * gap) / 5;
  const cells = PEOPLE.map((n, i) => {
    const x0 = i * (w + gap), x1 = x0 + w, pts = [[x0, 0], [x1, 0], [x1 + d, H / 2], [x1, H], [x0, H]].concat(i ? [[x0 + d, H / 2]] : []);
    const st = n === now ? 'now' : done.has(n) ? 'done' : 'lock';
    return `<polygon class="${st}" points="${pts.map(p => p.map(v => +v.toFixed(1)).join(',')).join(' ')}"${st === 'lock' ? '' : ` style="fill:${NMT[n]}"`}/>`;
  });
  return `<svg class="roombar" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="방 진행: ${now}의 방">${cells.join('')}</svg>`;
}
function layB(timer, g, off = false) {  // 폰 기본 배치: 타이머 정가운데 · 목표 오른쪽 위 · 채팅 왼쪽 위 · 힌트코드 입력 아래 (off: 못 누름)
  g = g.replace(bars(), '');  // 시안 B 목표 칸은 작게: 정해지지 않은 설명 줄은 뺌
  const chat = `<div class="glass lb-chatbox"><div class="lb-chat" data-act="chat" role="button" tabindex="0" aria-label="채팅"><b>${ICON.chatL}${S.unread ? '<span class="badge" role="img" aria-label="새 답장"></span>' : ''}</b></div></div>`;  // 글자 없이 아이콘만 (이름은 aria-label)
  const fx = off === LASTOFF ? '' : off ? ' tooff' : ' unoff'; LASTOFF = off;  // 막힐 때 · 풀릴 때만 한 번 서서히
  return `<div class="lb${off ? ' off' : ''}${fx}"><div class="lb-top">${chat}${g ? `<div class="lb-goal glass"${S.phase === 'p1' && !S.celebrate && !S.trans ? ' data-act="map" role="button" tabindex="0" aria-haspopup="dialog"' : ''}>${g}</div>` : ''}</div>${ROOMBAR && S.phase === 'p1' && !S.trans && g ? roomBar() : ''}<div class="idle">${timer}</div>`
    + lbCode() + `</div>` + (S.kb ? kbd() : '') + (S.map ? mapOv() : '') + (S.hpop ? hintPop() : '');
}
function lbCode() {  // 시안 B 아래: 힌트코드 입력 창. 맞는 코드를 넣자마자 진행도가 보이고, 힌트 보기로 힌트코드 화면
  const c = S.code && codeOK(S.code), p = c && c.part ? c.part : part();
  return `<div class="lb-stats"><div class="st lb-used"><span>힌트 사용</span> <b>${Object.keys(S.used).length}회</b></div></div><div class="glass lb-code"><div class="srow"><div class="lb-in"><input class="input" id="pv-in" value="${esc(S.code)}" maxlength="8" autocomplete="off" spellcheck="false" inputmode="none" data-act="kb" aria-label="힌트코드"></div><div class="btn" data-act="bhint" role="button" tabindex="0">힌트 보기</div></div></div>`;
}
function hintPop() {  // 시안 B: 입력을 누르면 뜨는 힌트 팝업 (힌트 보기 → 다음 → 정답)
  const { body } = hintBody();
  const nw = S.hpopNew; S.hpopNew = false;
  return `<div class="mapov hpov${nw ? ' new' : ''}" data-act="hpx"><div class="mapbox glass hpop" data-act="noop" role="dialog" aria-label="힌트"><div class="hph"><div class="hpt">${D.codes[S.code]?.q ? `문제 ${D.codes[S.code].q}` : '예시 문구'}</div><div class="mapx" data-act="hpx" role="button" tabindex="0" aria-label="힌트 닫기">${ICON.x}</div></div><div class="scroll">${body}</div></div></div>`;
}
function vMain() {
  let g = '';
  if (S.phase === 'pre') {
    g = '';  // 스토리카드 1은 폰이 아니라 실물 카드
  } else if (S.phase === 'p1' && S.trans) {
    g = `<div class="lbl">현재 목표</div><div class="goal">예시 문구</div>`;
  } else if (S.phase === 'p1') {
    if (S.celebrate) {
      const [name] = D.goals[S.goal];
      g = `<div class="center"><div class="bigck">${ICON.ck}</div><div class="goal">${esc(name)}</div></div>`;
    } else {
      const [name, room] = D.goals[S.goal];
      g = `<div class="lbl">현재 목표</div><div class="goal">${esc(name)}</div><div class="room" data-act="map" role="button" tabindex="0" aria-haspopup="dialog">${ICON.pin}<span>${tint(room)}</span>${ICON.chev}</div>${bars(2)}`;
    }
  } else if (S.phase === 'p2') {
    const mv = S.veaMv ? ' mv' : ''; S.veaMv = false;  // 말 시작 · 끝 때만 한 번 움직임 (위 CSS 순서)
    g = `<div class="vearow${S.veaTalk ? ' talk' : ''}${mv}"><div class="vea"><div class="av" data-n="V" style="font-size:18px">V</div></div>${S.veaTalk || mv ? wave() : ''}</div>`;  // 비아 대사 글은 PC 화면에, 폰엔 재생 중 표시만
  }
  const t0 = S.phase === 'pre' && !S.run ? timerBox().replace('<div class="timer" ', '<div class="timer start" data-act="start" role="button" tabindex="0" ').replace(/<span data-time>.*?<\/span>/, '<span>Start</span>') : timerBox();
  return layB(t0, S.phase === 'pre' ? '' : g, !!S.trans);
}
// 지도 팝업: 갈 방만 그 사람 색으로 칠함. 바깥이나 X를 누르면 닫힘
function mapSvg(hi) {  // 지금 갈 방은 인물 색 · 지나온 길은 점선 · 아직 갈 차례가 아닌 방은 회색
  const { inset: i, rx } = D.map, R = Object.fromEntries(D.map.rooms.map(r => [r[0], r]));
  const order = D.goals.map(g => g[1].replace(/의 방$/, '')), cur = order.indexOf(hi, S.goal) < 0 ? S.goal : order.indexOf(hi, S.goal);
  const went = [...new Set(order.slice(0, cur + 1))].filter(n => R[n]);  // 처음 간 차례대로 한 번씩 (재방문은 방 색만 다시)
  const later = n => !order.slice(0, cur + 1).includes(n);
  const pt = n => { const [, x, y, w, h] = R[n]; return `${x + w / 2},${y + h / 2 - 10}`; };
  const P = went.map(n => pt(n).split(',').map(Number));
  // 지나온 길: 방 사이를 부드러운 곡선으로 (점선 꺾은선 대신)
  const d = P.length > 1 ? 'M' + P[0].join(' ') + P.slice(1).map((q, k) => { const o = P[k], mx = (o[0] + q[0]) / 2, my = (o[1] + q[1]) / 2 - 18; return ` Q${mx} ${my} ${q[0]} ${q[1]}`; }).join('') : '';
  const trail = d ? `<path class="trail" d="${d}" style="fill:none;stroke:rgba(242,238,246,.55);stroke-width:2;stroke-linecap:round"/>` + P.slice(0, -1).map(([x, y]) => `<circle class="trail" cx="${x}" cy="${y}" r="3" style="fill:rgba(242,238,246,.8)"/>`).join('') : '';
  const locks = D.map.rooms.filter(([n]) => n !== hi && later(n)).map(([n, x, y, w, h]) => `<rect class="lock" x="${x + i}" y="${y + i}" width="${w - 2 * i}" height="${h - 2 * i}" rx="${rx}" style="fill:rgba(140,136,148,.28)"/>`).join('');
  const zones = locks + trail + D.map.rooms.map(([n, x, y, w, h]) => n === hi
    ? `<rect class="zone" x="${x + i}" y="${y + i}" width="${w - 2 * i}" height="${h - 2 * i}" rx="${rx}" style="fill:${NM[n]};fill-opacity:.42"/><text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" style="fill:#fff;font:700 15px var(--body)">${n}</text>`
    : `<text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" style="fill:rgba(242,238,246,.5);font:400 13px var(--body)">${n}</text>`).join('');
  return `<svg viewBox="-10 -10 304 196" role="img" aria-label="우주선 지도, ${hi}의 방 구역 표시"><path d="${D.map.hull}" style="fill:rgba(255,255,255,.05);stroke:rgba(255,255,255,.3);stroke-width:1.5"/>${zones}</svg>`;
}
function mapOv() {
  const n = D.goals[S.goal][1].replace(/의 방$/, '');
  return `<div class="mapov" data-act="mapx"><div class="mapbox glass" data-act="noop" role="dialog" aria-label="우주선 지도"><div class="mapx" data-act="mapx" role="button" tabindex="0" aria-label="지도 닫기">${ICON.x}</div>${mapSvg(n)}</div></div>`;
}

function kbd() {  // 자체 키보드: 숫자 1줄 + 영문 3줄, 마지막 줄 끝에 지우기
  const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const up = S.kbNew ? ' up' : ''; S.kbNew = false;
  return `<div class="kbd kc glass${up}" role="group" aria-label="코드 키보드">` + rows.map((r, i) => (i === 3 ? '<div class="kr kr4">' : '<div class="kr">')
    + [...r].map(ch => `<div class="key${i ? '' : ' num'}" data-act="k:${ch}" role="button" tabindex="0">${ch}</div>`).join('')
    + (i === 3 ? `<div class="key wide" data-act="kdel" role="button" tabindex="0" aria-label="지우기">${ICON.del}</div>` : '') + '</div>').join('') + '</div>';
}
function setCode(v) {  // 키보드로 바꾼 코드: 칸만 고치고 화면은 그대로 (앞 코드 힌트는 다음에 누를 때 걷힘)
  v = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  S.stale = S.stale || S.showHints; S.code = v; S.showHints = false; S.ans = false;
  const i = $('pv-in'); if (i) i.value = v;
  if (S.view === 'main') render();  // 넣는 대로 진행도 보임
}
function hintBody() {  // 펼친 힌트 카드들 (힌트코드 화면 · 시안 B 팝업이 같이 씀)
  const c = D.codes[S.code], p = c && c.part ? c.part : part();
  const opened = S.showHints && c && c.kind === 'hint';
  let body = '';
  if (opened) {
    const st = S.open[S.code] || 0;
    if (c.kind === 'hint') {
      for (let i = 0; i < st; i++) body += `<div class="card h${p}"><span class="k ${p === 2 ? 't-via' : 't-lily'}">힌트 ${i + 1}</span>${c.hints[i] ? esc(c.hints[i]) : bars(2)}</div>`;
      if (st < c.hints.length) body += `<div class="btn next${p}" data-act="next" role="button" tabindex="0">${st ? '다음' : '힌트 보기'}</div>`;
      else if (!S.ans) body += '<div class="btn ans" data-act="ans" role="button" tabindex="0">정답</div>';
      else body += `<div class="card ansc"><span class="k">정답</span><span class="v">${c.answer ? esc(c.answer) : bars(1)}</span></div>`;
    }
  }
  return { body, opened, p };
}


const PTS = [[140, 140]].concat([-90, -30, 30, 90, 150, 210].map(a => [140 + 100 * Math.cos(a * Math.PI / 180), 140 + 100 * Math.sin(a * Math.PI / 180)]));
const HEX = [0, 60, 120, 180, 240, 300].map(a => [53 * Math.cos(a * Math.PI / 180), 53 * Math.sin(a * Math.PI / 180)]);  // 벌집 칸 하나 (보너스 문제 자료와 같은 7칸 배치)
function patSvg() {
  const red = S.patBad, path = S.patPath, col = red ? 'var(--err)' : 'var(--c2)';
  const line = path.length > 1 ? `<path d="M${path.map(i => PTS[i].join(' ')).join(' L')}" fill="none" style="stroke:${col}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  const cells = PTS.map(([x, y], i) => `<polygon class="hex${path.includes(i) ? ' on' : ''}" points="${HEX.map(([hx, hy]) => (x + hx).toFixed(1) + ',' + (y + hy).toFixed(1)).join(' ')}" style="stroke:${col};fill:${path.includes(i) ? col : 'none'}"/>`).join('');
  const dots = PTS.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${path.includes(i) ? 6 : 3}" style="fill:${path.includes(i) ? col : 'rgba(255,255,255,.22)'}"/>`).join('');
  return cells + line + dots + `<path id="pv-drag" fill="none" style="stroke:${col}" stroke-width="6" stroke-linecap="round" opacity=".6"/>`;
}
function vPattern() { return head('') + `<div class="center"><div class="pat" id="pv-pat"><svg viewBox="0 0 280 280">${patSvg()}</svg></div></div>`; }
function vCard135() {
  const c = D.card135;
  return head('') + `<div class="scroll"><div class="story eva"><b style="font-size:16px">${esc(c.title)}</b><div class="by" style="text-align:left;margin:0 0 8px">${esc(c.by)}</div>${c.lines.map(esc).join('<br>')}</div></div>`;
}
// 두벌식 한글 조합: 누른 낱자 배열 → 글자. 지우기는 마지막 낱자 하나를 빼고 다시 조합하면 된다
const HG = (() => {
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const V2 = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
  const J2 = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
  const SPLIT = Object.fromEntries(Object.entries(J2).map(([k, v]) => [v, [k[0], k[1]]]));
  const isC = j => CHO.includes(j), isV = j => JUNG.includes(j);
  const out = s => s.cho && s.jung ? String.fromCharCode(0xAC00 + (CHO.indexOf(s.cho) * 21 + JUNG.indexOf(s.jung)) * 28 + JONG.indexOf(s.jong || '')) : (s.cho || s.jung || '');
  function run(seq) {  // 낱자만 이어진 한 덩어리
    let r = '', s = {};
    for (const j of seq) {
      if (isC(j)) {
        if (s.cho && s.jung && !s.jong && JONG.includes(j)) s.jong = j;
        else if (s.jong && J2[s.jong + j]) s.jong = J2[s.jong + j];
        else { r += out(s); s = { cho: j }; }
      } else {
        if (s.cho && !s.jung) s.jung = j;
        else if (s.jung && !s.jong && V2[s.jung + j] && (s.cho || true)) s.jung = V2[s.jung + j];
        else if (s.jong) { const [a, b] = SPLIT[s.jong] || [null, s.jong]; s.jong = a || ''; r += out(s); s = { cho: b, jung: j }; }
        else { r += out(s); s = { jung: j }; }
      }
    }
    return r + out(s);
  }
  // 낱자가 아닌 것(띄어쓰기 · 숫자 · 영문 · 문장부호)이 끼면 거기서 끊고 따로 조합
  function compose(tokens) {
    let r = '', seq = [];
    for (const t of tokens) { if (isC(t) || isV(t)) seq.push(t); else { r += run(seq) + t; seq = []; } }
    return r + run(seq);
  }
  return { compose };
})();
const CK = {  // 채팅 키보드 배열 (시프트는 한 번만 먹음)
  ko: [['1234567890'], ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ'], ['ㅁㄴㅇㄹㅎㅗㅓㅏㅣ'], ['ㅋㅌㅊㅍㅠㅜㅡ']],
  en: [['1234567890'], ['qwertyuiop', 'QWERTYUIOP'], ['asdfghjkl', 'ASDFGHJKL'], ['zxcvbnm', 'ZXCVBNM']],
};
const ctext = () => HG.compose(S.ct);
function ckbd() {
  const L = CK[S.klang];
  const key = (ch, cls = '') => `<div class="key${cls}" data-act="ck:${esc(ch)}" role="button" tabindex="0">${esc(ch)}</div>`;
  const row = (r, i) => { const s = (S.kshift && r[1]) || r[0]; return [...s].map(ch => key(ch, i ? '' : ' num')).join(''); };
  const up = S.kbNew ? ' up' : ''; S.kbNew = false;
  return `<div class="kbd glass ck${up}" role="group" aria-label="채팅 키보드">`
    + `<div class="kr">${row(L[0], 0)}</div><div class="kr">${row(L[1], 1)}</div><div class="kr">${row(L[2], 2)}</div>`
    + `<div class="kr"><div class="key mid${S.kshift ? ' on' : ''}" data-act="ckshift" role="button" tabindex="0" aria-label="시프트" aria-pressed="${S.kshift}">${ICON.shift}</div>${row(L[3], 3)}<div class="key mid" data-act="ckdel" role="button" tabindex="0" aria-label="지우기">${ICON.del}</div></div>`
    + `<div class="kr"><div class="key wide2" data-act="cklang" role="button" tabindex="0" aria-label="한영 전환">${S.klang === 'ko' ? '한/영' : '영/한'}</div>${key('?')}<div class="key space" data-act="ck: " role="button" tabindex="0" aria-label="띄어쓰기"></div>${key('.')}</div></div>`;
}
function setChat() { const i = $('pv-chatin'); if (i) i.value = ctext(); }
function vChat() {
  const ms = S.chat.map(m => m.me ? `<div class="msg me">${esc(m.t)}</div>` : `<div class="msg them">${bars(2)}</div>`).join('');
  return `<div class="head chathead"><div class="back" data-act="home" role="button" aria-label="뒤로" tabindex="0">${ICON.back}</div><div class="ttl">채팅</div><div class="tm">${ICON.clock}<span data-tm>${fmt()}</span></div></div>`
    + `<div class="msgs" id="pv-msgs" role="log" aria-label="운영자 채팅" data-act="ckbx">${ms}</div><form class="chatin" id="pv-chat"><input id="pv-chatin" aria-label="운영자에게 보낼 말" autocomplete="off" inputmode="none" data-act="ckb" value="${esc(ctext())}"><button class="send" type="submit" aria-label="보내기" style="color:#fff">${ICON.send}</button></form>` + (S.ckb ? ckbd() : '');
}
function vSafe() {  // 메인 화면 위 팝업: 방패가 커지며 나타나고 아래 로딩 막대 (뒤 화면은 그대로)
  return vMain() + `<div class="mapov"><div class="mapbox glass sfpop" role="dialog" aria-label="안전 모드 감지"><div class="sv zoom"><div class="sv-in">${SH}</div></div>`
    + '<b class="sf-t" style="font-size:18px">안전 모드 감지</b><div class="load go sf-t" style="--d:3s"><b></b></div></div></div>';
}
// 비아 등장 지지직: [시작 ms, 길이 ms] — 지 · 지 · 직 — 쉬고 — 지 · 직, 차례마다 띠 개수 · 높이 · 휘는 정도가 커짐
const VFX = [[700, 110], [930, 90], [1110, 200], [1950, 130], [2180, 330]];  // 지직 구간 2.8초
const VLV = [{ n: 1, h: [26, 44], k: .6 }, { n: 1, h: [40, 70], k: .75 }, { n: 2, h: [70, 120], k: .95 }, { n: 2, h: [120, 190], k: 1.15 }, { n: 3, h: [160, 250], k: 1.35 }];
const talkMs = i => Math.max(2600, (D.vea[i] || '').length * 120);  // 시험판 '말 끝': 실제 음성 대신 대사 글자 수로 (실제 앱은 서버가 알려 줌)
function veaFx() {
  // 필터는 지직 층 안에 같이 둠 (실제 앱은 화면을 다른 문서 영역에 그려 document에서 못 찾음). 세로로만 변하는 노이즈로 줄마다 가로로만 밀기 (G 0.5 고정 = 세로 안 움직임)
  const filt = (seed, scale) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="veafx" x="-10%" y="0" width="120%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0 0.085" numOctaves="3" seed="${seed}" result="n"/><feColorMatrix in="n" values="1 0 0 0 0  0 0 0 0 .5  0 0 0 0 0  0 0 0 0 1" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const show = lv => {
    const fx = scr.querySelector('.stripes'); if (!fx) return; fx.innerHTML = ''; if (lv < 0) return;
    const L = VLV[lv], r = fx.getBoundingClientRect(), sr = scr.getBoundingClientRect(), H = r.height;
    fx.innerHTML = filt(Math.floor(rnd(1, 999)), Math.round(46 * L.k * rnd(.85, 1.15)));  // 매번 다른 물결
    for (let i = 0; i < L.n; i++) {
      const h = rnd(...L.h), top = rnd(10, Math.max(10, H - h - 10)), t = document.createElement('div'); t.className = 'tear'; t.style.top = top + 'px'; t.style.height = h + 'px';
      const c = scr.cloneNode(true); c.removeAttribute('id'); c.querySelector('.stripes')?.remove(); c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
      Object.assign(c.style, { left: (sr.left - r.left) + 'px', top: (sr.top - r.top - top) + 'px', width: sr.width + 'px', height: sr.height + 'px', filter: 'url(#veafx)' });
      const st = document.createElement('div'); st.className = 'streak'; st.style.backgroundPosition = `${rnd(-150, 150)}px ${rnd(-60, 60)}px`;
      t.append(c, st); fx.append(t);
    }
    for (let i = 0; i < (lv >= 3 ? 2 : 1); i++) { const l = document.createElement('div'); l.className = 'hline'; l.style.top = rnd(30, H - 30) + 'px'; l.style.opacity = rnd(.5, 1); fx.append(l); }
  };
  VFX.forEach(([s, d], i) => { later(() => show(i), s); later(() => show(i), s + Math.round(d / 2)); later(() => show(-1), s + d); });  // 한 번 지직 안에서도 물결이 바뀜
}
function vIntro() {
  if (S.introStep === 0) return vMain().replace('<div class="lb-goal glass"', '<div class="lb-goal glass glitch" style="border-color:var(--c1)"') + '<div class="stripes"></div>';
  const name = S.introStep === 1 ? '?' : 'V';  // 동그라미 안: 비아 → V
  const mv = S.veaMv ? ' mv enter' : ''; S.veaMv = false;  // 처음 나올 때만: 가운데에서 나타나 왼쪽으로 → 음성
  return layB(timerBox(), `<div class="vearow talk${mv}"><div class="vea"><div class="av" data-n="${name}" style="font-size:18px">${name}</div></div>${wave()}</div>`, true);  // 비아 소개 중: 채팅 · 입력은 보이되 못 누름
}
function vEnd() { return '<div class="black"></div>'; }  // 일단 두 엔딩 다 화면이 검게 꺼짐 (예전 송출 · 끊김 연출은 git 5b98d9b)
function vOffline() {  // 연결 끊김: 메인 화면 위를 통째로 덮고, 타이머만 그 자리 그 모양으로 위에 보임
  S.kb = S.ckb = S.hpop = false;
  return vMain() + `<div class="offov lb-off" role="alert"><div class="center">${ICON.wifi}<p class="offmsg">연결이 끊겼습니다</p></div></div>`;
}

function render() {
  S.stale = false;  // 화면에 남은 힌트·진행도가 지금 코드와 맞음
  if (S.view !== 'main' || S.phase !== 'p1' || S.celebrate || S.offline) S.map = false;  // 지도는 1부 목표 창 위에서만
  setBg();
  let h;
  if (S.phase.startsWith('end')) h = vEnd();
  else if (S.offline) h = vOffline();
  else h = ({ main: vMain, pattern: vPattern, card135: vCard135, chat: vChat, safe: vSafe, intro: vIntro })[S.view]();
  scr.innerHTML = h; sbar(); edText();
  if (S.view === 'intro' && S.introStep === 0) { if (!S.fxOn) { S.fxOn = true; veaFx(); } } else S.fxOn = false;  // 비아 등장 지지직은 처음 한 번만
  scr.classList.toggle('offon', !!S.offline && !S.phase.startsWith('end')); scr.classList.toggle('tup', !!S.tup);
  const fi = (S.kb && $('pv-in')) || (S.ckb && $('pv-chatin'));  // 키보드가 떠 있으면 칸에 초점 · 글자 끝에 커서 (맨 앞으로 가던 버그)
  if (fi) { fi.focus({ preventScroll: true }); const L = fi.value.length; try { fi.setSelectionRange(L, L); } catch (e) {} }
  const inp = $('pv-in'); if (inp && S.view === 'main') inp.oninput = () => setCode(inp.value);
  const ci = $('pv-chatin'); if (ci) ci.oninput = () => { S.ct = [...ci.value]; };
  const f = $('pv-chat'); if (f) { f.onsubmit = e => { e.preventDefault(); const t = $('pv-chatin').value.trim(); if (!t) return; S.chat.push({ me: true, t }); S.ct = []; S.kshift = false; render(); later(() => reply(), 2200); }; const m = $('pv-msgs'); m.scrollTop = m.scrollHeight; }
  if (S.view === 'pattern' && !S.phase.startsWith('end') && !S.offline) bindPattern();
  panel();
}
function reply() { S.chat.push({ me: false }); if (S.view !== 'chat') S.unread++; render(); }  // 위 알림 배너 없이 채팅 칸 숫자만

function codeOK(code) {  // 지금 받는 코드면 그 코드, 아니면 null (화면은 안 건드림)
  const c0 = D.codes[code], app = !!c0;  // 힌트코드 앱 하나에서 힌트 코드 · 스토리 코드 모두 받음
  const c = !app || ((c0.part === 2 || c0.kind === 'story') && S.phase !== 'p2') || (c0.part === 1 && c0.kind !== 'story' && S.phase === 'p2') || (c0.demo && (S.run || S.phase !== 'pre')) ? null : c0;  // 1부 코드는 비아 등장 전에만, 2부 코드는 뒤에만  // 가짜 코드는 Start 전에만  // 2부·스토리 코드는 비아 등장 후에만
  return c;
}
function check(code) {
  const c = codeOK(code);
  if (!c) {  // 없는 코드: 아무 반응 없음. 앞 코드의 힌트·진행도가 펼쳐져 있었다면 그것만 걷는다
    if (S.stale) { render(); const i = $('pv-in'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    return null;
  }
  return c;
}
scr.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  // 입력 칸 · 키보드 밖을 누르면 키보드가 내려감 (포커스가 풀린 것). 채팅 보내기 버튼은 입력 줄이라 그대로
  if ((S.kb || S.ckb) && !e.target.closest('.kbd, .chatin, #pv-in')) { S.kb = S.ckb = false; render(); }
  if (t) act(t.dataset.act);
});
scr.addEventListener('keydown', e => { if (e.key === 'Escape' && S.map) { act('mapx'); return; } if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.act) { e.preventDefault(); act(e.target.dataset.act); } else if (e.key === 'Enter' && e.target.id === 'pv-in') act('hint'); });
function act(a) {
  if (a === 'noop') return;
  if (a === 'map') { if (S.phase === 'p1' && S.view === 'main' && !S.celebrate) { S.map = true; render(); scr.querySelector('.mapx').focus(); } return; }
  if (a === 'mapx') { S.map = false; render(); scr.querySelector('.room')?.focus(); return; }
  if (a === 'chat') { S.ckb = false; S.view = 'chat'; S.unread = 0; render(); return; }
  if (a === 'home') { S.view = 'main'; S.patPath = []; render(); return; }
  if (a === 'ckb') { if (!S.ckb) { S.ckb = S.kbNew = true; render(); } return; }
  if (a === 'ckbx') { if (S.ckb) { S.ckb = false; render(); } return; }  // 대화 쪽을 누르면 키보드 내림
  if (a.startsWith('ck:')) { S.ct.push(a.slice(3)); if (S.kshift) { S.kshift = false; render(); } else setChat(); return; }
  if (a === 'ckdel') { S.ct.pop(); setChat(); return; }
  if (a === 'ckshift') { S.kshift = !S.kshift; render(); return; }
  if (a === 'cklang') { S.klang = S.klang === 'ko' ? 'en' : 'ko'; S.kshift = false; render(); return; }
  if (a === 'start') { S.run = true; render(); return; }
  if (a === 'bhint') {  // 시안 B: 힌트 보기 → 힌트 팝업
    const c = check(S.code); if (!c) return;
    act('hint'); if (c.kind === 'story') return;  // 힌트 보기 → 팝업에 힌트 1부터, 안에서 다음 → 정답
    S.hpop = S.hpopNew = true; render(); return;
  }
  if (a === 'hpx') { S.hpop = false; S.showHints = false; render(); return; }
  if (a === 'kb') { if (!S.kb) { S.kb = S.kbNew = true; render(); } return; }
  if (a.startsWith('k:')) { setCode(S.code + a.slice(2)); return; }
  if (a === 'kdel') { setCode(S.code.slice(0, -1)); return; }
  if (a === 'hint') {
    const c = check(S.code); if (!c) return;
    S.kb = false;  // 맞는 코드면 키보드 내림
    if (c.kind === 'story') { S.view = 'pattern'; S.patPath = []; S.patBad = false; render(); return; }
    if (c.kind === 'hint') S.open[S.code] = Math.max(1, S.open[S.code] || 0);
    if (!c.demo) S.used[S.code] = true;  // 힌트 사용 횟수: 코드 하나당 1회 (가짜 코드는 안 셈)
    S.showHints = true; S.ans = (S.answered || {})[S.code] || false; render(); return;
  }
  if (a === 'next') { const c = D.codes[S.code]; if (!c.demo) S.used[S.code] = true;  // 힌트 보기(첫 힌트)도 사용으로 셈
    S.open[S.code] = Math.min((S.open[S.code] || 0) + 1, c.hints.length); render(); return; }
  if (a === 'ans') { S.ans = true; (S.answered = S.answered || {})[S.code] = true; render(); return; }
}

function bindPattern() {
  const box = $('pv-pat'); if (!box) return;
  const svg = box.querySelector('svg'), drag = $('pv-drag');
  let down = false;
  const pt = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 280, (e.clientY - r.top) / r.height * 280]; };
  const hit = ([x, y]) => PTS.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 40);  // 칸 안쪽이면 닿은 것으로
  box.onpointerdown = e => { if (S.patBad) return; down = true; box.setPointerCapture(e.pointerId); S.patPath = []; const i = hit(pt(e)); if (i >= 0) { S.patPath = [i]; redraw(); } };
  box.onpointermove = e => {
    if (!down) return; const p = pt(e), i = hit(p);
    if (i >= 0 && !S.patPath.includes(i)) { S.patPath.push(i); redraw(); }
    const d = $('pv-drag'); if (d && S.patPath.length) { const [lx, ly] = PTS[S.patPath[S.patPath.length - 1]]; d.setAttribute('d', `M${lx} ${ly} L${p[0]} ${p[1]}`); }
  };
  box.onpointerup = () => {
    if (!down) return; down = false;
    if (!S.patPath.length) return;
    if (S.patPath.join() === D.pattern.join()) { S.view = 'card135'; render(); }
    else { S.patBad = true; redraw(); later(() => { S.patBad = false; S.patPath = []; render(); }, 900); }
  };
  function redraw() { svg.innerHTML = patSvg(); }  // 상자를 갈아 끼우지 않아야 드래그가 이어진다
}

// 진행 바꾸기 (시험용 조작판)
const CTL = [
  ['처음부터', () => true, () => reset()],
  ['안전 모드 가동', () => S.phase === 'pre' && S.run && S.view === 'main', () => { S.view = 'safe'; render();
    later(() => { S.phase = 'p1'; S.view = 'main'; render(); scr.classList.remove('enter'); void scr.offsetWidth; scr.classList.add('enter'); }, 3700); }],
  ['목표 완료', () => (S.phase === 'p1' && S.view === 'main' && !S.celebrate && S.goal < D.goals.length - 1) || (S.phase === 'p2' && S.view === 'main' && S.vea < D.vea.length - 1),
    () => { if (S.phase === 'p1') { S.celebrate = true; render(); later(() => { S.celebrate = false; S.goal++; render(); }, 1500); } else { S.vea++; S.veaTalk = true; S.veaMv = true; render(); const t = S.talkId = (S.talkId || 0) + 1; later(() => { if (t !== S.talkId) return; S.veaTalk = false; S.veaMv = true; render(); }, 600 + talkMs(S.vea)); } }],  // 대사가 겹치면 마지막 대사의 '말 끝'만 (앞 것이 다음 대사 도중 비아를 가운데로 보내지 않게)
  ['ALONE 입력 (전환부)', () => S.phase === 'p1' && S.view === 'main' && !S.celebrate && !S.trans, () => { S.trans = true; render(); }],
  ['2부로 · 비아 등장', () => S.phase === 'p1' && S.view === 'main', () => { S.view = 'intro'; S.introStep = 0; render(); later(() => { S.phase = 'p2'; S.introStep = 1; S.veaMv = true; render(); }, 2800); later(() => { S.introStep = 2; render(); }, 2800 + 2600); later(() => { S.view = 'main'; S.trans = false; S.veaTalk = true; render(); const t = S.talkId = (S.talkId || 0) + 1; later(() => { if (t !== S.talkId) return; S.veaTalk = false; S.veaMv = true; render(); }, talkMs(S.vea)); }, 2800 + 2600 + 3200); }],
  ['운영자 답장 보내기', () => !S.phase.startsWith('end'), () => reply()],
  ['연결 끊김', () => !S.phase.startsWith('end') && !S.offline, () => { S.offline = true; render(); }],
  ['다시 연결', () => S.offline, () => { S.offline = false; render(); }],
  ['타이머 −5분', () => S.run && !S.tup && !S.phase.startsWith('end'), () => { S.time = Math.max(0, S.time - 300); if (S.time) render(); else timeUp(); }],
  ['시간 종료', () => S.run && !S.tup && !S.phase.startsWith('end'), () => { S.time = 0; timeUp(); }],
  ['탈출 엔딩', () => S.phase === 'p2' && S.view === 'main', () => { S.phase = 'end_escape'; render(); }],
  ['행성 엔딩', () => S.phase === 'p2' && S.view === 'main', () => { S.phase = 'end_planet'; render(); }],
];
// 단계 건너뛰기: 진행 순서대로 그 단계의 폰 화면으로 바로 감. 순서는 노션 '기기 시나리오' · '힌트폰 UI' (폰 화면이 달라지는 단계만)
// [묶음, 이름, 지금 이 단계인지, 가는 법]
function jump(set) {  // 시간 · 채팅 · 본 힌트 · 진행도는 그대로 두고 단계만 바꿈
  const keep = { time: S.time || 6300, chat: S.chat, unread: S.unread, used: S.used, open: S.open, prog: S.prog };
  reset(); Object.assign(S, keep, { run: true }, set); $('pv-prog').value = S.prog; render();
}
const runCtl = n => CTL.find(c => c[0] === n)[2](), LASTG = D.goals.length - 1;
const JUMP = [
  ['시작', '시작 전', () => S.phase === 'pre' && !S.run, () => reset()],
  ['시작', '프롤로그 (문제 0 · 1)', () => S.phase === 'pre' && S.run && S.view !== 'safe', () => jump({})],
  ['시작', '안전 모드 감지', () => S.view === 'safe', () => { jump({}); runCtl('안전 모드 가동'); }],
  ...D.goals.map((g, i) => ['1부', `${g[0]} (문제 ${i + 2})`, () => S.phase === 'p1' && !S.trans && S.view !== 'intro' && S.goal === i, () => jump({ phase: 'p1', goal: i })]),
  ['전환부', 'ALONE 입력 뒤 (문제 8 · 9)', () => S.phase === 'p1' && !!S.trans && S.view !== 'intro', () => jump({ phase: 'p1', goal: LASTG, trans: true })],
  ['전환부', '레버 내림 · 비아 등장', () => S.view === 'intro', () => { jump({ phase: 'p1', goal: LASTG, trans: true }); runCtl('2부로 · 비아 등장'); }],
  ...['알렉스의 방 (문제 10)', '오펠리아의 방 (문제 11)', '노아의 방 (문제 12)', '에바의 방 (문제 13 · 13.5)', '릴리의 방 (문제 14 ~ 16)'].map((n, i) =>
    ['2부', n, () => S.phase === 'p2' && S.view !== 'intro' && S.vea === i, () => jump({ phase: 'p2', vea: i })]),
  ['엔딩', '탈출 엔딩 (레버 아래로)', () => S.phase === 'end_escape', () => jump({ phase: 'end_escape' })],
  ['엔딩', '행성 엔딩 (눈금 링 · 레버 위로)', () => S.phase === 'end_planet', () => jump({ phase: 'end_planet' })],
];
__SKINDECL__const CHATIC = 'E';  // 채팅 아이콘: 시안 E (A~F는 에셋 폴더에 남겨 둠, 바꾸려면 이 글자만)
const CALLIC = false;  // 채팅 대신 전화 아이콘: true로 바꾸면 나옴 (그림만 바뀌고 누르면 그대로 채팅)
Object.assign(ICON, SKINICON, { chatL: CALLIC ? LINEICON.call : SKINCHAT[CHATIC] }, LINEICON);  // 아이콘: skin.py 한 벌 + skin_line.py에서 바꾼 것
$('pv-wifi').addEventListener('click', e => { const b = e.target.closest('[data-wifi]'); if (!b) return; WIFI = +b.dataset.wifi;
  $('pv-wifi').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); sbar(); });
const ctl = $('pv-ctl');
CTL.forEach(([label, ok, fn], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { if (ok()) fn(); }; ctl.append(b); });
const jmp = $('pv-jump');
JUMP.forEach(([grp, label, , fn]) => {  // 묶음마다 한 줄
  let g = [...jmp.children].find(x => x.dataset.g === grp);
  if (!g) { g = document.createElement('div'); g.className = 'grp'; g.dataset.g = grp; g.innerHTML = `<span class="state">${grp}</span>`; jmp.append(g); }
  const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; g.append(b);
});
$('pv-pause').onclick = () => setPause(!PAUSED);
$('pv-pz').onclick = () => setPause(false);
$('pv-pz').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPause(false); } };
function panel() {
  [...ctl.children].forEach((b, i) => b.disabled = PAUSED || !CTL[i][1]());
  jmp.querySelectorAll('button').forEach((b, i) => { b.disabled = PAUSED; b.setAttribute('aria-pressed', String(!!JUMP[i][2]())); });  // 지금 단계 표시
  const pb = $('pv-pause'); pb.textContent = PAUSED ? '재생' : '일시정지'; $('pv-pz').setAttribute('aria-label', '재생'); pb.setAttribute('aria-pressed', String(PAUSED));
  const ph = { pre: '안전 모드 이전', p1: '1부 · 릴리 안내', p2: '2부 · 비아 안내', end_escape: '탈출 엔딩', end_planet: '행성 엔딩' }[S.phase] + (S.tup ? ' · 시간 종료' : '');
  $('pv-state').textContent = '지금: ' + ph + (S.phase === 'p1' ? ` · 목표 ${S.goal + 1}/${D.goals.length}` : S.phase === 'p2' ? ` · 비아 안내 ${S.vea + 1}/${D.vea.length}` : '');
}
// 좁은 화면에서는 폰을 줄여 보이기
function fit() { const st = $('pv-stage'), w = Math.min(384, st.parentElement.clientWidth); const k = w / 384; ph.style.transform = `scale(${k})`; st.style.width = 384 * k + 'px'; st.style.height = 827 * k + 'px'; }
addEventListener('resize', fit); fit();
// ── 편집 패널: 문구 · 색 · 글자 크기 (이 브라우저에 저장) ──
const ED_KEY = 'hintphone-edit-v1';
let ED = { text: {}, color: {}, size: {} };
try { Object.assign(ED, JSON.parse(localStorage.getItem(ED_KEY) || '{}')); } catch (e) {}
const edSave = () => { try { localStorage.setItem(ED_KEY, JSON.stringify(ED)); } catch (e) {} };
const SEEN = [];  // 폰에 나온 원래 문구 (처음 나온 순서)
const COLORS = [['--c1', '1부 색 (릴리 안내)', '#cf86e6'], ['--c2', '2부 색 (비아 안내)', '#ffae4d'], ['--err', '오류 · 시간 종료 빨강', '#e5484d'], ['--c0', '안전 모드 전 링', '#e9e6ee'],
  ['--ch-alex', '알렉스 (지도 구역)', '#E53935'], ['--ch-ophelia', '오펠리아 (지도 구역)', '#FDD835'], ['--ch-noah', '노아 (지도 구역)', '#43A047'], ['--ch-eva', '에바 (지도 구역)', '#1E88E5'], ['--ch-lily', '릴리 (지도 구역)', '#8E24AA'], ['--ch-vea', '비아 (말하는 사람 점)', '#FB8C00'],
  ['--cht-alex', '알렉스 이름 글자', '#E57373'], ['--cht-ophelia', '오펠리아 이름 글자', '#FFF176'], ['--cht-noah', '노아 이름 글자', '#81C784'], ['--cht-eva', '에바 이름 글자', '#64B5F6'], ['--cht-lily', '릴리 이름 글자', '#BA68C8']];
const SIZES = [['#proto .idle .timer', '링 타이머 숫자', 50], ['#proto .timer', '채팅 위 작은 타이머 숫자', 30], ['#proto .goal', '목표 제목', 19], ['#proto .room', '목표 방 이름', 14], ['#proto .lbl', '‘현재 목표’ 같은 작은 제목', 12],
  ['#proto .btn', '버튼 글자', 15], ['#proto .head .ttl', '위 줄 제목', 16], ['#proto .timer .prog', '진행도', 12], ['#proto .lb-stats .st', '힌트 사용 칸', 11], ['#proto .input', '코드 입력 칸', 20], ['#proto .card', '힌트 카드 글', 14], ['#proto .msg', '채팅 말풍선', 14],
  ['#proto .key', '키보드 글자', 16], ['#proto .offmsg', '연결 끊김 문구', 17]];
const edCss = document.createElement('style'); document.head.append(edCss);
function edApplyStyle() {
  const root = document.getElementById('proto');
  COLORS.forEach(([v]) => ED.color[v] ? root.style.setProperty(v, ED.color[v]) : root.style.removeProperty(v));
  edCss.textContent = SIZES.filter(([sel]) => ED.size[sel]).map(([sel]) => `${sel} { font-size: ${+ED.size[sel]}px !important; }`).join('\n');
}
function edText() {  // 화면 글자를 바꾼 문구로 갈아 끼우고, 새로 나온 문구는 목록에 쌓음
  const w = document.createTreeWalker(scr, NodeFilter.SHOW_TEXT); let n, grew = false;
  while ((n = w.nextNode())) {
    const el = n.parentElement; if (!el || el.closest('.kbd, [data-time], [data-tm], .ed')) continue;
    const raw = n.nodeValue, t = raw.trim(); if (!t || /^[\d\s:%.,·\-−+→]+$/.test(t)) continue;
    const orig = n.__orig || t; n.__orig = orig;
    if (!SEEN.includes(orig)) { SEEN.push(orig); grew = true; }
    if (ED.text[orig] != null) n.nodeValue = raw.replace(t, ED.text[orig]);
  }
  if (grew && $('pv-ed').open) edList();
}
function edList() {
  const q = ($('pv-ed-q').value || '').trim(), box = $('pv-ed-text');
  const rows = SEEN.filter(t => !q || t.includes(q) || (ED.text[t] || '').includes(q));
  box.innerHTML = rows.length ? '' : '<p class="state">아직 없음</p>';
  rows.forEach(t => {
    const r = document.createElement('label'); r.className = 'ed-row' + (ED.text[t] != null ? ' on' : '');
    r.innerHTML = '<small></small><input type="text">'; r.querySelector('small').textContent = t;
    const i = r.querySelector('input'); i.value = ED.text[t] ?? t;
    i.oninput = () => { if (i.value === t) delete ED.text[t]; else ED.text[t] = i.value; r.classList.toggle('on', ED.text[t] != null); edSave(); render(); };
    box.append(r);
  });
}
function edBuild() {
  $('pv-ed-color').innerHTML = ''; $('pv-ed-size').innerHTML = '';
  COLORS.forEach(([v, l, d]) => {
    const r = document.createElement('label'); r.className = 'ed-row inl' + (ED.color[v] ? ' on' : ''); r.innerHTML = '<small></small><input type="color">';
    r.querySelector('small').textContent = l; const i = r.querySelector('input'); i.value = ED.color[v] || d;
    i.oninput = () => { if (i.value.toLowerCase() === d.toLowerCase()) delete ED.color[v]; else ED.color[v] = i.value; r.classList.toggle('on', !!ED.color[v]); edSave(); edApplyStyle(); };
    $('pv-ed-color').append(r);
  });
  SIZES.forEach(([sel, l, d]) => {
    const r = document.createElement('label'); r.className = 'ed-row inl' + (ED.size[sel] ? ' on' : ''); r.className += ' sz'; r.innerHTML = `<small></small><output></output><input type="range" min="${Math.max(6, Math.round(d * .5))}" max="${Math.round(d * 2.5)}" step="1">`;  // 글자 크기: 슬라이더 (기본의 0.5 ~ 2.5배)
    r.querySelector('small').textContent = l + ' (기본 ' + d + ')'; const i = r.querySelector('input'), o = r.querySelector('output'); i.value = ED.size[sel] || d; o.textContent = i.value + 'px';
    i.setAttribute('aria-label', l);
    i.oninput = () => { const v = +i.value; o.textContent = v + 'px'; if (!v || v === d) delete ED.size[sel]; else ED.size[sel] = v; r.classList.toggle('on', !!ED.size[sel]); edSave(); edApplyStyle(); };
    $('pv-ed-size').append(r);
  });
  edList();
}
document.querySelectorAll('#pv-ed [data-ed]').forEach(b => b.onclick = () => {
  document.querySelectorAll('#pv-ed [data-ed]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
  document.querySelectorAll('#pv-ed [data-pane]').forEach(p => p.hidden = p.dataset.pane !== b.dataset.ed);
});
$('pv-ed').addEventListener('toggle', () => { if ($('pv-ed').open) edBuild(); });
$('pv-ed-q').oninput = edList;
const edMsg = t => { $('pv-ed-msg').textContent = t; };
$('pv-ed-out').onclick = () => {
  const s = JSON.stringify(ED, null, 1); $('pv-ed-io').value = s; $('pv-ed-io').select();
  (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => edMsg('복사했어요'), () => { try { document.execCommand('copy'); edMsg('복사했어요'); } catch (e) { edMsg('아래 칸 내용을 직접 복사해 주세요'); } });
};
$('pv-ed-in').onclick = () => {
  try { const v = JSON.parse($('pv-ed-io').value); ED = { text: v.text || {}, color: v.color || {}, size: v.size || {} }; edSave(); edApplyStyle(); edBuild(); render(); edMsg('불러왔어요'); }
  catch (e) { edMsg('내용을 읽을 수 없어요'); }
};
$('pv-ed-reset').onclick = () => { ED = { text: {}, color: {}, size: {} }; edSave(); edApplyStyle(); edBuild(); render(); edMsg('모두 되돌렸어요'); };
edApplyStyle();

$('pv-prog').oninput = e => { S.prog = +e.target.value; render(); };
reset();  // 처음엔 시작 전 화면: 폰의 Start를 눌러야 시간이 감
})();
</script>
'''
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from icon import inline
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import skin
import skin_line
CSS += skin_line.CSS; JS = JS.replace('__SKINDECL__', skin.JSDECL + skin_line.JSDECL)  # skin.py에서는 아이콘만 씀 (모양은 skin_line.py)
JS = JS.replace('__APPICON__', json.dumps(inline('pv-appicon', '100%'))).replace('__DATA__', json.dumps(DATA, ensure_ascii=False)).replace('__SHIELDS__', json.dumps(SHIELD, ensure_ascii=False))
OUT.write_text(json.dumps({'css': CSS, 'html': HTML, 'js': JS}, ensure_ascii=False), encoding='utf-8')
print('proto', len(JS) // 1024, 'KB js')
