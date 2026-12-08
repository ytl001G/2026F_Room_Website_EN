// Injected inside the original renderer's closure in the player-only build.
// Keep upstream rendering/assets; substitute authoritative transport/state only.
// 운영자 채팅 진동 반복(2026-11-19): 채팅이 오면 화면을 누를 때까지 CHAT_NAG_MS마다 다시 울린다. 지원하지 않는 기기(iOS 등)는 조용히 넘어간다.
const CHAT_NAG_MS = 2500;
let chatNag = 0;
const stopChatNag = () => {
  if (!chatNag) return;
  clearInterval(chatNag);
  chatNag = 0;
  document.removeEventListener('pointerdown', stopChatNag, true);
  document.removeEventListener('touchstart', stopChatNag, true);
};
const buzz = () => { ding(); try { navigator.vibrate?.([200, 100, 200]); } catch {} }; // 진동과 함께 소리도(2026-11-19)
let remoteHint = null,
  remoteBonusHtml = '',
  // 힌트 코드에 같은 문제의 스토리카드가 붙어 있으면(params.story) 그 카드를 먼저 보이고, 카드 아래 「힌트 보기」를 눌러야 힌트 1이 뜬다(2026-11-14).
  storyGate = false,
  noticeArmed = '',
  // 스토리카드 코드를 넣은 문제 번호. 새로고침에도 남게 localStorage에, 새 판(prologue-start)에서 비운다.
  // shortcut: 기기 한 대 기준 — 힌트폰을 바꾸면 기록이 없다, 그때는 서버 vars로 옮긴다.
  cardsSeen = (() => { try { return new Set(JSON.parse(localStorage.getItem('pe.cardsSeen') || '[]')); } catch { return new Set(); } })(),
  bonusGate = false, // FUEL: 보너스 스토리카드 13.5를 먼저 보여 주고 「다음」을 누르면 패턴(2026-11-15)
  bonusIntro = false, // FUEL 코드를 넣으면 스토리카드 앞에 보너스 안내 팝업 — 「확인」(bonusok)을 누르면 카드(2026-11-16)
  // 보너스를 한 번 맞히면(서버 phone.bonus solved) 그 카드 글. 이후 FUEL을 넣거나 「다음」을 누르면 패턴 없이 이 카드로 바로 간다(2026-11-16).
  // 새로고침에도 남게 localStorage에 두고 새 판(prologue-start)에서 비운다 — cardsSeen과 같은 방식.
  bonusSolvedHtml = (() => { try { return localStorage.getItem('pe.bonusSolved') || ''; } catch { return ''; } })(),
  storyMeta = null; // 지금 카드 화면(card135)의 스토리카드 번호·인물 {card, person} — 틀 색과 위 테두리 라벨에 쓴다
// 스토리카드(2026-11-15): 인쇄 스토리카드(tools/hint-stickers/index.html storyFrame·renderStory)와 같은 모양.
// 힌트 배지 틀(kranox, HintCode.tsx)을 정사각형으로 늘리고 위 테두리 가운데에 「STORY #n」, 서명 뺀 글은 카드 정가운데, 서명(— 이름)은 오른쪽 아래.
// 치수는 인쇄판 단위(1/18 mm, 카드 한 변 STORY_F)이고 화면에서는 카드 폭 비율(cqw, style.css .scard)로 바뀐다. 글자 크기도 인쇄판처럼 가장 긴 카드가 들어가는 비율.
const STORY_F = 1559,
  STORY_TINT = { alex: '#f55538', lily: '#b98aff', ophelia: '#ffe047', noah: '#62f98f', eva: '#429eff', vea: '#ff9a1f' };
const storyKranox = (W, H, p, sw, bsw, ss, sll, lll) => {
  const bso = bsw / 2, so = sw / 2, X = (v) => W - v, Y = (v) => H - v, q = p + bso;
  const lt = [[q + 2 * ss, Y(q + 2 * sw)], [q + ss, Y(q + 2 * sw + ss)], [q + ss, q + 2 * sw + lll + 3 * ss + sll], [q, q + 2 * sw + lll + 2 * ss + sll],
    [q, q + 2 * sw + 2 * ss + sll], [q + ss, q + 2 * sw + sll + ss], [q + ss, q + sw + ss], [q + 2 * ss - sw, q + 2 * sw], [X(q + 2 * ss), q + 2 * sw]];
  const rb = [[X(q + ss), q + 2 * sw + ss], [X(q + ss), Y(q + 2 * sw + 3 * ss + sll + lll)], [X(q), Y(q + 2 * sw + 2 * ss + sll + lll)],
    [X(q), Y(q + 2 * sw + 2 * ss + sll)], [X(q + ss), Y(q + 2 * sw + ss + sll)], [X(q + ss), Y(q + sw + ss)], [X(q + 2 * ss - sw), Y(q + 2 * sw)], [q + 2 * ss, Y(q + 2 * sw)]];
  const d1 = [[p + so - 2 * sw + ss, p + so + ss + sll], [p + so - 2 * sw + ss, p + so + ss], [p + so - 2 * sw + 2 * ss, p + so], [p + so - 2 * sw + 2 * ss + lll, p + so]];
  const d2 = [[X(p + so + ss) + 2 * sw, Y(p + so + ss + sll)], [X(p + so + ss) + 2 * sw, Y(p + so + ss)], [X(p + so + 2 * ss) + 2 * sw, Y(p + so)], [X(p + so + 2 * ss + lll) + 2 * sw, Y(p + so)]];
  const pts = (ps) => ps.map(([x, y]) => `${x},${y}`).join(' ');
  return { plate: pts([...lt, ...rb]), d1: pts(d1), d2: pts(d2) };
};
const STORY_OUTER = storyKranox(STORY_F, STORY_F, 20, 5, 3, 18, 22, 72),
  STORY_INNER = storyKranox(STORY_F, STORY_F, 32, 5, 0, 14, 18, 72);
const storyLabel = (card) => (/^\d/.test(card ?? '') ? `STORY #${card}` : card === 'noah-memo' ? 'MEMO' : 'STORY');
// 라벨 자리(위 테두리를 끊는 폭): 인쇄판과 같은 셈(Orbitron 700 40 단위 글자 폭 + 자간 6 × 글자 수 + 양옆 26). 글꼴이 아직 안 올라왔으면 글자당 30으로 어림한다.
const storyLabelW = (t) => {
  let w = t.length * 30;
  try {
    const c = (storyLabelW.c ??= document.createElement('canvas').getContext('2d'));
    c.font = "700 40px Orbitron";
    if (document.fonts?.check?.("700 40px Orbitron")) w = c.measureText(t).width;
  } catch {}
  return w + 6 * t.length + 52;
};
const storyCard = (html, meta) => {
  const tint = STORY_TINT[meta?.person] ?? '#ece6da', label = storyLabel(meta?.card), lw = storyLabelW(label), F = STORY_F;
  const parts = String(html ?? '').split(/<br\s*\/?>/i);
  const sig = parts.length > 1 && /^\s*—/.test(parts[parts.length - 1]) ? parts.pop() : null;
  return `<div class="scard" style="--t:${tint}"><svg viewBox="0 0 ${F} ${F}" aria-hidden="true"><defs><clipPath id="scard-cut"><path clip-rule="evenodd" d="M-20 -20H${F + 20}V${F + 20}H-20Z M${(F - lw) / 2} 0h${lw}v60h-${lw}Z"/></clipPath></defs>`
    + `<polygon class="plate" points="${STORY_OUTER.plate}"/><g clip-path="url(#scard-cut)"><polygon class="edge" points="${STORY_OUTER.plate}"/><polygon class="edge" points="${STORY_INNER.plate}"/></g>`
    + `<text class="label" x="${F / 2}" y="37">${label}</text><polyline class="bracket" points="${STORY_OUTER.d1}"/><polyline class="bracket" points="${STORY_OUTER.d2}"/>`
    + `<path class="edge" d="M${F - 166} 68H${F - 66} M${F - 116} 80H${F - 66} M66 ${F - 80}H116 M66 ${F - 68}H166"/></svg>`
    + `<div class="scol"><div class="sin"><div class="stext">${parts.map((x) => `<p>${x}</p>`).join('')}</div>${sig ? `<p class="ssig">${sig}</p>` : ''}</div></div></div>`;
};
// 테마 제한 시간 105분(timeLimitMs 6300000, 원본 ringOff도 6300). Helper는 남은 시간만 주고 전체 길이는 주지 않는다.
const timerTotal = 6300;
let timerKnown = false,
  busy = false,
  notice = '';
let lastQuest = null,
  transitionToken = 0,
  fxActive = false,
  takeover = false, // 비아 등장 중: 'steps'(서버가 대사에 맞춰 단계를 줌) | 'timed'(옛 8.6초 연출) | false
  // 노아 추가 잠금 중(phone.quest.locked, 서버가 정한다): 지도 창이 잠긴다 — 누르면 지도도 서버 신호(phone:quest-tap)도 없고 글자가 뭉개져 보인다.
  locked = false,
  veaLine = '', // 영어판: 힌트폰에서 재생 중인 비아 줄의 글(자막) — 파형 옆에 보인다
  questLine = ''; // 2부: 지도 창을 누르면 서버에 보낼 phone.quest.line(그 체크포인트의 "비아 (힌트폰)" 줄). 1부는 늘 'turn'
const hintPages = new Map();
// 힌트 데이터(서버 phone.hints, 2026-11-15): 있으면 코드·「다음」·「정답」을 서버에 묻지 않고 여기서 연다 — 응답 모양은 서버 hint 이벤트와 같다(localPage).
// reached: 원래 코드별로 지금까지 본 가장 먼 단계(정답 = 단계 수) — 다른 코드를 보고 돌아와도 보던 단계까지 다시 펼친다. 새 판(prologue-start)에서 비운다.
let hintData = null;
const reached = new Map();
const hintFor = (code) => hintData?.hints[hintData.codes[String(code).trim().toUpperCase()]] ?? null;
const localPage = (h, step, hintId = h.key) => {
  const isAnswer = step >= h.steps.length, s = isAnswer ? h.answer : h.steps[step];
  return { hintId, code: h.code, step, stepCount: h.steps.length, hasAnswer: !!h.answer, isAnswer, textHtml: s.html, imageUrl: s.image ? connect.hintImage(s.image) : null, params: h.params };
};
const LOCK_ICON =
  '<svg class="lockic" width="12" height="14" viewBox="0 0 12 14" aria-label="Locked" role="img"><rect x="1" y="6" width="10" height="7.5" rx="1.5" fill="currentColor"/><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
// 노아 추가 잠금 사슬(사이트의 초록 사슬과 같은 고리): 지도 창을 얼기설기 가로지른다. 줄 모양은 처음 한 번만 무작위로 짜서(다시 그려도 안 바뀐다) 캐시한다.
let lockChainsSvg = '';
const lockChains = () => {
  if (lockChainsSvg) return lockChainsSvg;
  const W = 360, H = 170, R = Math.hypot(W, H), PITCH = 15;
  let links = '',
    n = 0;
  for (let j = 0; j < 7; j++) {
    const a = ((Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 68) * Math.PI) / 180,
      cx = W * (0.15 + Math.random() * 0.7),
      cy = H * (0.1 + Math.random() * 0.8),
      deg = ((a * 180) / Math.PI).toFixed(1),
      count = Math.round((2 * R) / PITCH),
      phase = Math.random() < 0.5 ? 0 : 1;
    n = 0;
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count - 0.5,
        x = cx + Math.cos(a) * 2 * R * t,
        y = cy + Math.sin(a) * 2 * R * t;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      const body = (k + phase) % 2
        ? '<line class="h" x1="-10" x2="10"/><line class="e" x1="-10" x2="10"/>'
        : '<rect class="h" x="-11" y="-5.5" width="22" height="11" rx="5.5"/><rect class="f" x="-11" y="-5.5" width="22" height="11" rx="5.5"/>';
      links += '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + deg + ')"><g class="lk" data-rope="' + j + '" style="--k:' + n++ + '">' + body + '</g></g>';
    }
  }
  return (lockChainsSvg = '<svg class="lockchains" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + links + '</svg>');
};
// 손가락이 밧줄을 가로지르면 밧줄이 손가락 앞에 밀려 휘고, 손가락이 떠나거나 미끄러져 지나가면 출렁이다 곧 팽팽해진다.
// site/src/components/ui/ropes.ts와 같은 계산이다 — 값(SPRING 등)을 바꾸면 양쪽을 같이 고친다.
const ROPE = { SPRING: 0.45, PULL: 0.025, DAMP: 0.955, REACH: 6, SLIP: 20, SIGMA: 2.2, KICK: 3 };
// 화면이 다시 그려져도(render가 innerHTML을 새로 만든다) 출렁이던 밧줄이 멈추지 않게, 움직이는 동안의 줄 상태를 다음 lockRopes로 넘긴다.
let ropeCarry = null,
  ropeStop = null;
const lockRopes = (host) => {
  const svg = host.querySelector('.lockchains');
  if (!svg) return;
  ropeStop?.(); // 이전 화면의 줄 루프는 끝낸다(떨어져 나간 요소를 계속 그리지 않게)
  const byRope = {};
  for (const el of svg.querySelectorAll('.lk')) (byRope[el.dataset.rope] ||= []).push(el);
  const ropes = [];
  const g = (x) => Math.exp(-(x * x) / (2 * ROPE.SIGMA * ROPE.SIGMA));
  let raf = 0,
    last = 0,
    ready = false;
  const measure = () => {
    ropes.length = 0;
    for (const els of Object.values(byRope)) {
      if (els.length < 4) continue;
      els.sort((a, b) => a.style.getPropertyValue('--k') - b.style.getPropertyValue('--k'));
      const pts = els.map((e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }),
        [x0, y0] = pts[0],
        [x1, y1] = pts[pts.length - 1],
        len = Math.hypot(x1 - x0, y1 - y0) || 1;
      ropes.push({ els, cx: x0, cy: y0, ux: (x1 - x0) / len, uy: (y1 - y0) / len, step: len / (els.length - 1), d: els.map(() => 0), v: els.map(() => 0), side: 0, held: null, prevP: 0 });
    }
    ready = true;
  };
  const loc = (r, x, y) => ({ s: (x - r.cx) * r.ux + (y - r.cy) * r.uy, p: -(x - r.cx) * r.uy + (y - r.cy) * r.ux });
  const nodeAt = (r, s) => Math.max(1, Math.min(r.els.length - 2, Math.round(s / r.step)));
  const frame = (t) => {
    const steps = Math.min(4, Math.max(1, Math.round((t - last) / 16.7))),
      k = 1 / (svg.getScreenCTM()?.a || 1);
    last = t;
    let energy = 0,
      held = false;
    for (const r of ropes) {
      const n = r.d.length;
      for (let s = 0; s < steps; s++) {
        if (r.held)
          for (let i = 0; i < n; i++) {
            const w = g(i - r.held.i);
            if (w > 0.02) ((r.d[i] += (r.held.to * w - r.d[i]) * 0.55 * w), (r.v[i] *= 1 - w * 0.6));
          }
        for (let i = 1; i < n - 1; i++) r.v[i] = (r.v[i] + ROPE.SPRING * (r.d[i - 1] + r.d[i + 1] - 2 * r.d[i]) - ROPE.PULL * r.d[i]) * ROPE.DAMP;
        for (let i = 1; i < n - 1; i++) r.d[i] += r.v[i];
      }
      held = held || !!r.held;
      for (let i = 0; i < n; i++) {
        const d = r.d[i],
          el = r.els[i];
        energy = Math.max(energy, Math.abs(d), Math.abs(r.v[i]) * 4);
        if (Math.abs(d) < 0.02) {
          if (el.style.translate) ((el.style.translate = ''), (el.style.rotate = ''));
          continue;
        }
        el.style.translate = '0 ' + (d * k).toFixed(2) + 'px';
        el.style.rotate = Math.atan2((r.d[Math.min(n - 1, i + 1)] - r.d[Math.max(0, i - 1)]) * k, 2 * r.step * k).toFixed(3) + 'rad';
      }
    }
    if (energy > 0.03 || held) {
      ropeCarry = ropes.map((r) => ({ d: r.d, v: r.v }));
      raf = requestAnimationFrame(frame);
    }
    else {
      raf = 0;
      ready = false;
      ropeCarry = null;
      for (const r of ropes) for (const el of r.els) ((el.style.translate = ''), (el.style.rotate = '')); // 거의 멈춘 고리도 제자리로
    }
  };
  const wake = () => raf || ((last = performance.now()), (raf = requestAnimationFrame(frame)));
  ropeStop = () => (cancelAnimationFrame(raf), (raf = 0));
  if (ropeCarry) {
    measure();
    ropes.forEach((r, i) => ropeCarry[i]?.d.length === r.d.length && ((r.d = ropeCarry[i].d), (r.v = ropeCarry[i].v)));
    ropeCarry = null;
    wake();
  }
  host.addEventListener('pointerdown', (e) => {
    if (!ready || !raf) measure();
    for (const r of ropes) {
      const { s, p } = loc(r, e.clientX, e.clientY);
      r.prevP = p;
      if (Math.abs(p) > ROPE.REACH * 2 || s < 0 || s > r.step * (r.els.length - 1)) continue;
      const i = nodeAt(r, s);
      for (let j = Math.max(1, i - 8); j < Math.min(r.els.length - 1, i + 9); j++) r.v[j] += (p === 0 ? 1 : -Math.sign(p)) * ROPE.KICK * g(j - i);
      r.side = Math.sign(p) || 1;
    }
    wake();
  });
  host.addEventListener('pointermove', (e) => {
    if (!ropes.length || (e.pointerType === 'mouse' && e.buttons === 0)) return;
    for (const r of ropes) {
      const { s, p } = loc(r, e.clientX, e.clientY);
      if (s < 0 || s > r.step * (r.els.length - 1)) ((r.held = null), (r.side = 0), (r.prevP = p));
      else {
        if (r.side === 0 && Math.sign(r.prevP) !== Math.sign(p) && Math.abs(r.prevP) < 40) r.side = Math.sign(r.prevP) || 1;
        if (r.side === 0 && Math.abs(p) <= ROPE.REACH) r.side = Math.sign(r.prevP || p) || 1;
        if (r.side !== 0) {
          const to = p - r.side * ROPE.REACH;
          if (r.side * to > 0 || Math.abs(to) > ROPE.SLIP) ((r.held = null), (r.side = 0));
          else r.held = { i: nodeAt(r, s), to };
        }
        r.prevP = p;
      }
    }
    wake();
  });
  const up = () => (ropes.forEach((r) => ((r.held = null), (r.side = 0))), wake());
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(ev, up);
};
const baseRender = render,
  baseAct = act;
const baseFmt = fmt;
fmt = () => (timerKnown ? baseFmt() : '—:—:—');
ringOff = () =>
  timerKnown
    ? (
        100 *
        (1 - Math.max(0, Math.min(timerTotal, S.time)) / timerTotal)
      ).toFixed(2)
    : '0';
// 힌트 창 스크롤: 화면을 다시 그리면(innerHTML) 창 안 스크롤이 맨 위로 돌아갔다(2026-11-15) — 그리기 전 위치를 되돌리고,
// 「다음」·「정답」으로 새 카드가 붙으면 그 카드가 보이게 내린다(hintScrollToNew).
let hintScrollToNew = false;
// 코드를 넣어 「스토리」를 눌렀는지(다음·정답이 아니라) — 그때는 몇 번째든 스토리카드를 먼저 보인다(2026-11-15: 스토리를 여러 번 볼 수 있게).
let codeSubmitted = false;
render = () => {
  if (S.view !== 'main' || S.phase !== 'p2' || S.offline) S.vmap = false;
  const prevHintScroll = scr.querySelector('.hpop .scroll')?.scrollTop ?? 0;
  baseRender();
  // 영어판: 영어 글은 한국어보다 길다 — 스토리카드 글이 정사각 틀(서명이 있으면 서명 위)을 넘으면 들어갈 때까지 글자를 줄인다(가장 작게 62%).
  for (const col of scr.querySelectorAll('.scard .scol')) {
    const text = col.querySelector('.stext'), sig = col.querySelector('.ssig'), box = col.querySelector('.sin');
    if (!text || !box) continue;
    for (let k = 1; k >= 0.62; k -= 0.03) {
      col.style.fontSize = `calc(${(70.2 * k).toFixed(2)} * 100cqw / 1559)`;
      const t = text.getBoundingClientRect(), b = box.getBoundingClientRect(), pad = parseFloat(getComputedStyle(box).paddingTop) || 0;
      const floor = sig ? sig.getBoundingClientRect().top - t.height * 0.02 : b.bottom - pad;
      if (t.height > 0 && t.bottom <= floor && t.top >= b.top + pad - 0.5) break;
    }
  }
  // 메인 화면 맨 오른쪽 아래 코드 입력 단추: 원본 「힌트 보기」 → 「스토리」(2026-11-15 — 코드를 넣으면 스토리카드가 먼저, 카드 아래 「힌트 보기」로 힌트).
  const codeBtn = scr.querySelector('.lb-code [data-act="bhint"]');
  if (codeBtn) codeBtn.textContent = 'Story';
  // 보너스 문제(패턴) 화면은 테두리·선까지 에바 색으로(2026-11-15) — style.css #proto.bonus-eva
  document.getElementById('proto')?.classList.toggle('bonus-eva', S.view === 'pattern');
  const hintScroll = scr.querySelector('.hpop .scroll');
  if (hintScroll) {
    hintScroll.scrollTop = prevHintScroll;
    if (hintScrollToNew) {
      hintScrollToNew = false;
      const cards = hintScroll.querySelectorAll('.card');
      const last = cards[cards.length - 1];
      if (last) hintScroll.scrollTop = Math.max(prevHintScroll, last.offsetTop - hintScroll.offsetTop - 8);
    }
  }
  const form = $('pv-chat');
  if (form)
    form.onsubmit = (event) => {
      event.preventDefault();
      const text = $('pv-chatin').value.trim();
      if (!text || text.length > 1000 || S.offline) return;
      stopChatNag();
      S.chat.push({ me: true, t: text });
      S.ct = [];
      S.kshift = false;
      connect.sendChat(text);
      render();
    };
  // 메모 단추: 채팅 단추 옆. 메인 화면에서만 그려지고(채팅 단추가 있는 곳), 못 누르는 때는 act()가 막는다.
  scr.querySelector('.lb-chatbox')?.insertAdjacentHTML('afterend', MEMO_BTN);
  const pad = $('pv-memo');
  if (pad) bindMemo(pad);
  const input = $('pv-in');
  if (input) {
    input.disabled = busy || S.offline;
    input.oninput = () => setCode(input.value); // 원본은 메인 화면에서만 묶는다 — 비아 등장 화면의 입력칸도 받는다
  }
  for (const button of scr.querySelectorAll(
    '[data-act="bhint"], [data-act="next"], [data-act="ans"]',
  )) {
    button.setAttribute(
      'aria-disabled',
      String(busy || S.offline),
    );
    button.style.pointerEvents =
      busy || S.offline ? 'none' : '';
  }
  // 안내 한 줄은 3초 뒤 저절로 사라진다(2026-11-16 — 「등록되지 않은 코드입니다.」가 다음 입력 때까지 남아 있었다).
  if (notice && notice !== noticeArmed) {
    const shown = (noticeArmed = notice);
    setTimeout(() => { if (notice === shown) { notice = ''; render(); } noticeArmed = ''; }, 3000);
  }
  if (notice) {
    const error = document.createElement('div');
    error.className = 'glass player-notice';
    error.setAttribute('role', 'status');
    error.textContent = notice;
    scr.append(error);
  }
  if (bonusIntro) scr.insertAdjacentHTML('beforeend', BONUS_INTRO);
  const goal = locked && S.phase === 'p1' && !S.trans ? scr.querySelector('.lb-goal') : null;
  if (goal) {
    goal.classList.add('locked');
    goal.setAttribute('aria-disabled', 'true');
    for (const el of [goal, ...goal.querySelectorAll('[data-act="map"]')])
      for (const attr of ['data-act', 'role', 'tabindex', 'aria-haspopup']) el.removeAttribute(attr);
    const chev = goal.querySelector('.room > :last-child');
    chev?.insertAdjacentHTML('afterend', LOCK_ICON);
    chev?.remove();
    goal.insertAdjacentHTML('beforeend', lockChains());
    lockRopes(goal);
  }
  const pattern = $('pv-pat');
  if (pattern) pattern.style.pointerEvents = busy || S.offline ? 'none' : '';
  // 진행 속도 경고: 늦은 동안 상태 줄 오른쪽 위 모래시계, 늦어진 순간에는 중앙 창(PACE_POP). 엔딩에서는 걷는다.
  const paceOn = paceLate && !S.phase.startsWith('end');
  if (paceOn && paceOpen) scr.insertAdjacentHTML('beforeend', PACE_POP);
  const paceIc = paceOn && !paceOpen ? (scr.querySelector('.sbar .ic') || document.querySelector('#pv-sbar .ic')) : null;
  if (paceIc) {
    paceIc.insertAdjacentHTML('afterbegin', '<span class="pace-ic" role="button" tabindex="0" aria-label="Pace warning">' + PACE_SVG + '</span>');
    const ic = paceIc.firstElementChild, from = paceFly;
    ic.onclick = () => act('pacewhy'); // 상태 줄은 화면(scr)의 data-act 위임 밖이라 직접 묶는다
    paceFly = null;
    if (from && ic.animate) {
      // 중앙 창 모래시계 자리에서 상태 줄 자리로 줄어들며 옮겨 온 뒤 두 번 깜빡인다. 폰 전체가 scale()로 줄어 있으니 화면 거리를 그 배율로 되돌린다.
      const to = ic.getBoundingClientRect(), k = to.width / (ic.offsetWidth || to.width) || 1;
      const dx = (from.left + from.width / 2 - (to.left + to.width / 2)) / k, dy = (from.top + from.height / 2 - (to.top + to.height / 2)) / k;
      ic.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.5,0,.2,1)' })
        .finished.then(() => ic.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 1200 })).catch(() => {});
    }
  }
};
// 2부 목표 창: 원본은 비아 얼굴만 두고 지도는 1부에서만 연다. 1부와 같은 창(목표·방 → 누르면 지도)에 비아 얼굴을 붙이고,
// 말하는 동안(서버가 힌트폰에서 대사를 재생해 자막이 오는 동안 — talk)만 목표 대신 파형을 보인다. 원본 render()가 2부에서 S.map을 끄므로 S.vmap을 따로 쓴다.
const veaCap = () => (veaLine ? `<p class="veacap">${esc(veaLine)}</p>` : '');
const baseMain = vMain;
vMain = () => {
  // 전환부(ALONE·레버 안내): 원본은 목표 칸 문구가 정해지지 않아 '예시 문구'를 그린다 — 서버가 준 문구(body, 없으면 title)로 바꾼다.
  if (S.phase === 'p1' && S.trans) return baseMain().replace('<div class="goal">Sample text</div>', `<div class="goal">${esc(lastQuest?.body || lastQuest?.title || '')}</div>`);
  if (S.phase !== 'p2') return baseMain();
  const [name, room] = D.goals[S.goal];
  const g = `<div class="vearow p2q${S.veaTalk ? ' talk' : ''}"><div class="vea"><div class="av" data-n="V" style="font-size:18px">V</div></div>${S.veaTalk ? wave() + veaCap() : `<div class="p2goal"><div class="goal">${esc(name)}</div>${room ? `<div class="room" data-act="map" role="button" tabindex="0" aria-haspopup="dialog">${ICON.pin}<span>${tint(room)}</span>${ICON.chev}</div>` : ''}</div>`}</div>`;
  const tap = room ? ' data-act="map" role="button" tabindex="0" aria-haspopup="dialog"' : '';
  return layB(timerBox(), g).replace('<div class="lb-goal glass">', `<div class="lb-goal glass"${tap}>`) + (S.vmap ? mapOv() : '');
};
// 비아 등장(intro): 원본은 늘 파형(talk)을 그리지만, 등장 대사는 메인에서 나온다 — 힌트폰이 직접 말할 때(talk)만 파형, 아니면 V만 가운데에.
const baseIntro = vIntro;
vIntro = () => {
  const h = baseIntro();
  if (S.veaTalk) return h.replace(/<div class="wave">.*?<\/div>/, (w) => w + veaCap());
  return h.replace(/<div class="vearow talk( mv enter)?">/, (_, mv) => `<div class="vearow${mv ? ' vin' : ''}">`).replace(/<div class="wave">.*?<\/div>/, '');
};
scr.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.vmap) act('mapx');
});
// 키보드는 손가락이 닿는 순간 올린다(원본은 click — 손을 뗄 때까지 기다려 늦게 올라온다). act('kb'|'ckb')는 이미 열려 있으면 아무것도 하지 않아 뒤따르는 click과 겹쳐도 안전하다.
// iOS: 키보드를 올리며 화면을 다시 그리면(누른 입력칸이 새것으로 바뀐다) 손을 뗄 때의 click이 입력칸 밖(공통 부모)으로 가서
// 원본의 "입력 칸 밖을 누르면 키보드 내림"이 방금 올린 키보드를 곧바로 닫는다(올라왔다가 툭 사라짐). 그래서 올린 손짓의 click 한 번은 삼킨다.
let swallowClick = false;
// 운영자 채팅 알림음(2026-11-16). 브라우저는 사용자가 한 번 만진 뒤에야 소리를 낼 수 있어 첫 터치에서 오디오를 깨워 둔다.
let ac = null;
function wakeAudio() {
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
  } catch {}
}
scr.addEventListener('pointerdown', wakeAudio, { capture: true });
function ding() {
  try {
    wakeAudio();
    if (!ac || ac.state !== 'running') return;
    [[988, 0], [1319, 0.16]].forEach(([hz, at]) => {
      const t = ac.currentTime + at;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.75);
    });
  } catch {}
}
scr.addEventListener('pointerdown', (e) => {
  swallowClick = false;
  const t = e.target.closest?.('[data-act="kb"], [data-act="ckb"]');
  if (!t) return;
  const wasOpen = t.dataset.act === 'kb' ? S.kb : S.ckb;
  notice = ''; // 입력창을 누르면 안내 한 줄(「등록되지 않은 코드입니다.」 등)은 바로 사라진다(2026-11-16)
  act(t.dataset.act);
  swallowClick = !wasOpen;
});
scr.parentNode.addEventListener(
  'click',
  (e) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
  },
  true,
);
codeOK = (code) =>
  remoteHint && code === remoteHint.code
    ? {
        kind: remoteHint.params.type === 'hint' ? 'hint' : 'story',
        part: part(),
      }
    : null;
hintBody = () => {
  const p = part();
  let body = '';
  if (remoteHint && S.showHints) {
    for (const [step, hint] of [...hintPages.entries()].sort(
      (a, b) => a[0] - b[0],
    )) {
      if (hint.isAnswer)
        body += `<div class="card ansc"><span class="k">Answer</span><span class="v">${hint.textHtml}</span>${hint.imageUrl ? `<img src="${esc(hint.imageUrl)}" alt="Answer image" style="max-width:100%">` : ''}</div>`;
      else
        body += `<div class="card h${p}"><span class="k ${p === 2 ? 't-via' : 't-lily'}">Hint ${step + 1}</span>${hint.textHtml}${hint.imageUrl ? `<img src="${esc(hint.imageUrl)}" alt="Hint image" style="max-width:100%">` : ''}</div>`;
    }
    // 다음·정답 단추는 지금까지 받은 가장 먼 단계로 정한다(2026-11-15): 정답을 본 뒤 같은 코드를 다시 넣어 1단계가 다시 오면 「다음」이 또 뜨던 것.
    const pages = [...hintPages.values()];
    const answered = remoteHint.isAnswer || pages.some((h) => h.isAnswer);
    const far = Math.max(remoteHint.step, ...pages.map((h) => h.step));
    if (!answered && far + 1 < remoteHint.stepCount)
      body += `<div class="btn next${p}" data-act="next" role="button" tabindex="0">Next</div>`;
    else if (!answered && remoteHint.hasAnswer)
      body +=
        '<div class="btn ans" data-act="ans" role="button" tabindex="0">Answer</div>';
  }
  return { body, opened: !!remoteHint && S.showHints, p };
};
vCard135 = () =>
  head('') +
  `<div class="scroll">${storyCard(remoteBonusHtml, storyMeta)}${storyGate ? `<div class="btn next${part()}" data-act="storyhint" role="button" tabindex="0">Show hint</div>` : bonusGate ? `<div class="btn next${part()}" data-act="bonuspat" role="button" tabindex="0">Next</div>` : ''}</div>`;
// 진행 속도 경고(2026-11-21, 서버 phone.pace {kind, needMs}): 남은 제한 시간 ≤ needMs면 늦음. 'p1'은 1부 동안 매초, 'room'은 받은 순간(시간을 아직 모르면 알게 된 순간) 한 번 판단한다.
// 늦어진 순간에만 중앙 창 + 「확인」을 누를 때까지 CHAT_NAG_MS마다 진동. 확인하면 모래시계가 상태 줄 오른쪽 위로 옮겨가 남고(누르면 창을 다시 연다 — 진동 없이),
// 늦음이 이어지면 진동 없이 아이콘만, 따라잡으면 사라진다. 늦음 여부와 마지막 기준은 새로고침에도 남게 localStorage에(같은 기준을 다시 받아도 다시 판단하지 않는다), 새 판(prologue-start)·끔('')에서 비운다.
const PACE_SVG =
  '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M4 2h16M4 26h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6.5 2v3.2C6.5 9.6 11 11.6 11 14s-4.5 4.4-4.5 8.8V26M17.5 2v3.2c0 4.4-4.5 6.4-4.5 8.8s4.5 4.4 4.5 8.8V26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.6 7.2h6.8c-.9 2.2-2.6 3.6-3.4 4.9-.8-1.3-2.5-2.7-3.4-4.9z" fill="currentColor" opacity=".45"/><path d="M8.2 24.6c.6-2.9 2.6-4.4 3.8-5 1.2.6 3.2 2.1 3.8 5z" fill="currentColor"/><path class="pace-stream" d="M12 13.2v6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="1.2 1.8"/></svg>';
const PACE_POP =
  '<div class="player-pace" role="alertdialog" aria-modal="true" aria-labelledby="pv-pace"><div class="glass box"><span class="pace-glass">' + PACE_SVG + '</span><p id="pv-pace">You\'re behind schedule.<br>At this pace you may not reach the ending, so keep an eye on the time.</p><div class="btn" data-act="paceok" role="button" tabindex="0">OK</div></div></div>';
const paceStore = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch {} };
let pace = { kind: '', need: 0, due: false },
  paceLate = (() => { try { return localStorage.getItem('pe.paceLate') === '1'; } catch { return false; } })(),
  paceOpen = false,
  paceNag = 0,
  paceFly = null; // 「확인」 순간 중앙 모래시계의 화면 위치 — 다음 render()가 상태 줄 아이콘을 거기서부터 옮겨 온다
const stopPaceNag = () => { clearInterval(paceNag); paceNag = 0; };
function setPaceLate(late) {
  if (late === paceLate) return;
  paceLate = late;
  paceStore('pe.paceLate', late ? '1' : '');
  stopPaceNag();
  paceOpen = late; // 늦어진 순간에만 창을 연다(이어지는 늦음은 setPaceLate가 부르지 않는다)
  if (late) {
    buzz();
    paceNag = setInterval(() => (S.phase.startsWith('end') ? stopPaceNag() : buzz()), CHAT_NAG_MS);
  }
  render();
}
function judgePace() {
  if (!pace.kind || !timerKnown || S.phase.startsWith('end')) return;
  if (pace.kind === 'room' && !pace.due) return;
  pace.due = false;
  const live = timerFrozen ? syncMs : syncMs - (performance.now() - syncAt);
  setPaceLate(live <= pace.need);
}
function clearPace() {
  pace = { kind: '', need: 0, due: false };
  paceStore('pe.paceKey', '');
  setPaceLate(false);
}
// 보너스 코드(FUEL)를 넣으면 스토리카드 13.5 앞에 뜨는 안내 팝업(2026-11-16). 「확인」 → 스토리카드 → 「다음」 → 패턴.
const BONUS_INTRO =
  '<div class="player-bonus-intro" role="dialog" aria-modal="true" aria-labelledby="pv-bonus-intro"><div class="glass box"><p class="k">Bonus Puzzle</p><p id="pv-bonus-intro">This is a bonus puzzle. It is not part of the main story, but it does change the ending. If you have time to spare, solve it now. If not, you can solve it after the ending.</p><div class="btn" data-act="bonusok" role="button" tabindex="0">OK</div></div></div>';
// 보너스 패턴: 위에 안내 한 줄(2026-11-15).
vPattern = () => head('') + `<div class="center"><p class="pat-title">Enter the pattern</p><div class="pat" id="pv-pat"><svg viewBox="0 0 280 280">${patSvg()}</svg></div></div>`;
// 힌트 창 제목: 원본은 데모 코드표(D.codes)에서 문제 번호를 찾는다 — 서버 힌트의 문제 번호·이름으로 바꾼다.
const baseHintPop = hintPop;
hintPop = () => {
  const q = remoteHint?.params;
  const label = q?.puzzle != null ? `Puzzle ${Number(q.puzzle)}${q.title ? ` · ${q.title}` : ''}` : 'Hint';
  return baseHintPop().replace('<div class="hpt">Sample text</div>', `<div class="hpt">${esc(label)}</div>`);
};
vChat = () => {
  const messages = S.chat
    .map((m) => `<div class="msg ${m.me ? 'me' : 'them'}">${esc(m.t)}</div>`)
    .join('');
  return (
    `<div class="head chathead"><div class="back" data-act="home" role="button" aria-label="Back" tabindex="0">${ICON.back}</div><div class="ttl">Chat</div><div class="tm">${ICON.clock}<span data-tm>${fmt()}</span></div></div><div class="msgs" id="pv-msgs" role="log" aria-label="Operator chat" data-act="ckbx">${messages}</div><form class="chatin" id="pv-chat"><input id="pv-chatin" aria-label="Message to the operator" autocomplete="off" inputmode="none" data-act="ckb" value="${esc(ctext())}"><button class="send" type="submit" aria-label="Send" style="color:#fff">${ICON.send}</button></form>` +
    (S.ckb ? ckbd() : '')
  );
};
// 메모: 손가락으로 그리는 메모장. 획(점 배열)은 기기 메모리(S.memo)에만 둔다(서버·저장 없음) — 새 판(prologue-start)·ui.reset에서 비워진다.
// 점은 캔버스 CSS 픽셀(폰이 scale()로 줄어든 것을 되돌린 값)이라 폰 크기가 바뀌어도 같은 그림이다. render()가 화면을 새로 만들 때마다 획 목록에서 다시 그린다.
const MEMO_BTN =
  '<div class="glass lb-chatbox lb-memobox"><div class="lb-chat" data-act="memo" role="button" tabindex="0" aria-label="Memo"><b><svg width="38" height="34" viewBox="0 0 38 34" aria-hidden="true"><path d="M9 3 H29 A3 3 0 0 1 32 6 V28 A3 3 0 0 1 29 31 H9 A3 3 0 0 1 6 28 V6 A3 3 0 0 1 9 3 Z M12 12 H26 M12 18 H26 M12 24 H20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg></b></div></div>';
const MEMO_TOOL =
  '<div class="memotool"><div class="btn" data-act="memoundo" role="button" tabindex="0">Undo</div><div class="btn" data-act="memoclear" role="button" tabindex="0">Clear all</div></div>';
function bindMemo(cv) {
  S.memo ||= [];
  const r = cv.getBoundingClientRect();
  if (!r.width || !cv.offsetWidth) return;
  const dpr = devicePixelRatio || 1,
    k = (r.width * dpr) / cv.offsetWidth,
    ctx = cv.getContext('2d');
  cv.width = Math.round(r.width * dpr);
  cv.height = Math.round(r.height * dpr);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = ctx.fillStyle = getComputedStyle(cv).color; // 펜 색 = 그 부의 테마색(--a)
  const seg = (stroke, from) => {
    ctx.beginPath();
    ctx.moveTo(...stroke[from]);
    for (let i = from + 1; i < stroke.length; i++) ctx.lineTo(...stroke[i]);
    if (stroke.length === 1) ctx.lineTo(stroke[0][0] + 0.01, stroke[0][1]); // 점 하나도 보이게
    ctx.stroke();
  };
  S.memo.forEach((stroke) => seg(stroke, 0));
  let cur = null;
  const at = (e) => {
    const b = cv.getBoundingClientRect();
    return [((e.clientX - b.left) * cv.offsetWidth) / b.width, ((e.clientY - b.top) * cv.offsetHeight) / b.height];
  };
  cv.onpointerdown = (e) => {
    if (!e.isPrimary || cur) return;
    cv.setPointerCapture?.(e.pointerId);
    cur = [at(e)];
    S.memo.push(cur);
    seg(cur, 0);
  };
  cv.onpointermove = (e) => {
    if (!cur || !e.isPrimary) return;
    cur.push(at(e));
    seg(cur, cur.length - 2);
  };
  cv.onpointerup = cv.onpointercancel = () => (cur = null);
}
function vMemo() {
  return `<div class="head chathead"><div class="back" data-act="home" role="button" aria-label="Back" tabindex="0">${ICON.back}</div><div class="ttl">Memo</div><div class="tm">${ICON.clock}<span data-tm>${fmt()}</span></div></div><div class="memopad"><canvas id="pv-memo" role="img" aria-label="Memo pad"></canvas></div>${MEMO_TOOL}`;
}
act = (action) => {
  if (S.offline || S.phase.startsWith('end')) return; // 전환부(S.trans)에도 터치는 받는다(2026-11-15)
  if (action === 'start') return;
  if (action === 'paceok') {
    if (!paceOpen) return;
    paceFly = scr.querySelector('.player-pace .pace-glass')?.getBoundingClientRect() ?? null;
    paceOpen = false;
    stopPaceNag();
    render();
    return;
  }
  if (action === 'pacewhy') {
    paceOpen = true; // 아이콘을 누르면 같은 창을 다시 연다(진동 없이)
    render();
    return;
  }
  if (paceOpen) return; // 진행 속도 경고 창이 떠 있는 동안은 「확인」만
  if (action === 'memo') {
    S.view = 'memo';
    render();
    return;
  }
  if (S.view === 'memo' && (action === 'memoundo' || action === 'memoclear')) {
    if (action === 'memoundo') S.memo?.pop();
    else S.memo = [];
    render();
    return;
  }
  if (S.phase === 'p2' && (action === 'map' || action === 'mapx')) {
    S.vmap = action === 'map' && S.view === 'main';
    render();
    if (!S.vmap) return scr.querySelector('.room')?.focus();
    scr.querySelector('.mapx')?.focus();
    // 대사를 고르고 재생하는 것은 서버(ev.phone.quest-tap — 재생 중 누름은 무시). 여기서는 누른 것만 알린다.
    if (questLine) connect.questTap(questLine);
    return;
  }
  if (S.phase === 'p1' && action === 'map') {
    if (locked || S.trans) return; // 노아 추가 잠금·전환부: 지도도, 승인 차례 음성 요청도 없다
    baseAct(action); // 원본 1부 지도
    // 1부: "현재는 ○○ 님의 승인 코드를 입력할 차례입니다." — 누구 차례인지(없으면 침묵)는 서버가 정한다(ev.phone.quest-tap, line 'turn').
    if (S.map) connect.questTap('turn');
    return;
  }
  if (action === 'hint' || action === 'bhint') {
    if (busy || !S.code) return;
    // 힌트 보기를 누르면 입력창을 비운다(2026-11-14) — 보낼 코드는 비우기 전에 잡아 둔다.
    const code = S.code;
    codeSubmitted = true;
    S.code = '';
    notice = '';
    S.kb = false;
    const h = hintFor(code);
    if (hintData && !h) {
      // 없는 코드: 서버에 묻지 않고 바로 알린다(운영자는 세션 기록의 phone:hint-wrong:<입력>으로 본다).
      connect.hintWrong(code);
      codeSubmitted = false;
      notice = 'That code is not registered.';
      render();
      return;
    }
    if (h) {
      codeSubmitted = false;
      const far = reached.get(h.code) ?? 0, pages = [];
      for (let s = 0; s <= far; s++) pages.push(localPage(h, s));
      showHint(pages.pop(), true, pages);
      return;
    }
    busy = true;
    render();
    connect.submitHint(code); // 힌트 데이터가 아직 한 번도 오지 않았다 — 옛 서버 경로
    return;
  }
  if (action === 'bonusok') {
    if (!bonusIntro) return;
    bonusIntro = false;
    S.view = 'card135';
    render();
    return;
  }
  if (bonusIntro) return; // 안내 팝업이 떠 있는 동안은 「확인」만
  if (action === 'bonuspat') {
    if (!bonusGate) return;
    bonusGate = false;
    if (bonusSolvedHtml) { showBonusSolved(); render(); return; } // 이미 맞혔으면 패턴 없이 카드
    S.view = 'pattern';
    S.patPath = [];
    S.patBad = false;
    render();
    return;
  }
  if (action === 'storyhint') {
    if (!storyGate || !remoteHint) return;
    storyGate = false;
    S.view = 'main';
    S.showHints = true;
    S.hpop = S.hpopNew = true;
    markUsed(remoteHint.code);
    render();
    return;
  }
  if (action === 'next' || action === 'ans') {
    if (busy || !remoteHint || remoteHint.params.type !== 'hint') return;
    const h = hintFor(remoteHint.code);
    if (h) {
      const far = Math.max(remoteHint.step, ...hintPages.keys());
      const step = action === 'ans' ? h.steps.length : far + 1;
      if (step > h.steps.length || (step === h.steps.length && !h.answer)) return;
      notice = '';
      connect.hintProgress(h.code, step === h.steps.length ? 'answer' : step + 1);
      showHint(localPage(h, step, remoteHint.hintId), false); // hintId를 이어 받아 보던 카드들을 그대로 둔다(운영자가 보낸 힌트여도)
      return;
    }
    busy = true;
    notice = '';
    render();
    connect.hintStep(action === 'ans');
    return;
  }
  if (action === 'hpx' || action === 'home') {
    storyGate = false;
    connect.dismissHint();
    busy = false;
    notice = '';
    // 비아 등장 중에 연 스토리카드·힌트를 닫으면 등장 화면으로 돌아간다(원본은 메인으로).
    if (takeover) {
      baseAct(action);
      S.view = 'intro';
      return render();
    }
  }
  baseAct(action);
};
setPause = () => {}; // Session pause comes from the Player, never a local button.
fit = () => {
  const width = host.clientWidth || innerWidth,
    height = host.clientHeight || innerHeight;
  const scale = Math.min(width / 384, height / 827);
  $('pv-stage').style.width = `${384 * scale}px`;
  $('pv-stage').style.height = `${827 * scale}px`;
  ph.style.transform = `scale(${scale})`;
};
function applyQuest(q) {
  const mode = q?.mode || 'idle';
  if (!['idle', 'lily', 'vea', 'off'].includes(mode)) return;
  const old = lastQuest;
  lastQuest = q;
  // 최적해 먼저 분기(p1e-*)는 HIDE 코드를 볼 일이 없다 — 5번 카드를 본 것으로 쳐서 EVA(6번)가 막히지 않게(2026-11-16).
  if (String(q?.step).startsWith('p1e-')) markCard(5);
  // 비아 등장 중(takeover): 비아 모드 목표가 오면 등장을 끝내고 바로 그 목표로 — 그 전(전환부 릴리 목표)에는 보라색으로 돌아가지 않는다.
  if (takeover === 'steps' && mode === 'vea') {
    takeover = false;
    clearLater();
    transitionToken++;
    fxActive = false;
    S.view = 'main';
  }
  if (fxActive && q && mode !== 'off' && !String(q.step).startsWith('end-'))
    return;
  if (mode === 'off' || String(q?.step).startsWith('end-')) {
    clearLater();
    transitionToken++;
    fxActive = false;
  }
  if (!q || q.step === 'prologue-start') {
    fxActive = false;
    clearLater();
    transitionToken++;
    S.chat = [];
    S.memo = [];
    S.used = {};
    reached.clear();
    S.code = '';
    remoteHint = null;
    remoteBonusHtml = '';
    storyGate = bonusGate = bonusIntro = false;
    hintPages.clear();
    clearCards();
    clearPace();
    setBonusSolved('');
    busy = false;
    S.view = 'main';
    S.kb = S.ckb = S.hpop = false;
    S.prog = 0;
  }
  S.run = true;
  // 엔딩(탈출: mode off · 행성: end-planet)에서도 힌트폰을 끄지 않는다(2026-11-15) — 2부 화면·기능은 그대로 두고 시간만 그 자리에서 멈춘다.
  const ending = mode === 'off' || q?.step === 'end-planet';
  if (ending && !endingFreeze) {
    syncMs = timerKnown ? S.time * 1000 : syncMs;
    syncAt = performance.now();
    timerFrozen = true;
  }
  endingFreeze = ending;
  S.phase = ending
    ? 'p2'
    : mode === 'off'
      ? 'end_escape'
      : q?.step === 'end-planet'
        ? 'end_planet'
        : mode === 'vea'
          ? 'p2'
          : mode === 'lily'
            ? 'p1'
            : 'pre';
  S.trans = mode === 'lily' && String(q?.step).startsWith('tr-');
  S.prog =
    typeof q?.progress === 'number'
      ? Math.max(0, Math.min(100, q.progress))
      : S.trans
        ? 50
        : S.prog;
  questLine = (mode === 'vea' && q.line) || '';
  locked = mode === 'lily' && (q.locked === true || q.locked === 'true');
  if (mode === 'lily' || mode === 'vea') {
    const order = ['alex', 'ophelia', 'noah', 'ophelia', 'eva', 'lily'];
    // 2부 지도도 같은 칸을 쓴다: 첫 방문 칸(오펠리아 1)이라 지나온 길이 알렉스→오펠리아→노아→에바→릴리로 그려진다.
    // 노아 추가 잠금 중에는 서버가 room을 noah로 주므로 목표는 노아의 방에 멈춘다(오펠리아로 돌아가라는 것은 알리지 않는다).
    S.goal = Math.max(0, order.indexOf(q.room));
    const names = {
      alex: 'Alex',
      ophelia: 'Ophelia',
      noah: 'Noah',
      eva: 'Eva',
      lily: 'Lily',
    };
    D.goals[S.goal] = [
      (q.title || '').replace(/^(?:현재 목표|Current goal):\s*/, ''),
      names[q.room] ? `${names[q.room]}'s Room` : '',
    ];
  }
  if (
    S.phase.startsWith('end') ||
    old?.mode !== mode ||
    old?.step !== q?.step
  ) {
    S.view = 'main';
    S.map = S.vmap = false;
    S.kb = S.ckb = S.hpop = false;
    busy = false;
    notice = '';
  }
  render();
}
let syncMs = null,
  syncAt = 0,
  timerFrozen = false,
  endingFreeze = false, // 엔딩: 서버 시계가 와도 멈춘 시간을 그대로 둔다
  clockTick = 0;
// 시간 글자와 링만 바꾼다. 매초 화면 전체를 다시 그리면(innerHTML) 입력·채팅 스크롤·패턴·연출이 1초마다 처음으로 돌아간다.
// 상태 줄 배터리: 원본은 채움 폭이 고정(8.8)이다 — 실제 폰 잔량(Battery Status API)을 --batt로 넘기고 style.css가 폭을 바꾼다. 못 읽는 기기(iOS 등)는 원본 그대로.
navigator.getBattery?.().then((b) => { const set = () => document.documentElement.style.setProperty('--batt', String(b.level)); set(); b.addEventListener('levelchange', set); }).catch(() => {});
// 타이머가 생기거나 끝날 때만 다시 그린다.
function paintClock() {
  const wasKnown = timerKnown,
    wasUp = S.tup,
    was = S.time;
  timerKnown = syncMs !== null;
  const live = timerKnown ? (timerFrozen ? syncMs : syncMs - (performance.now() - syncAt)) : 0;
  // 0.1초마다 깨지 않고 표시 초가 바뀌는 순간에만 한 번 깬다. 새 표본이 오면 앞서 잡은 깨우기는 tick이 달라 아무 일도 안 한다.
  const tick = ++clockTick;
  if (timerKnown && !timerFrozen && live > 0)
    setTimeout(() => tick === clockTick && paintClock(), (live % 1000 || 1000) + 5);
  S.time = Math.max(0, Math.ceil(live / 1000));
  S.tup = timerKnown && S.time === 0;
  judgePace();
  if (wasKnown !== timerKnown || wasUp !== S.tup) return render();
  if (was === S.time) return;
  scr.querySelectorAll('[data-time], [data-tm]').forEach((e) => (e.textContent = fmt()));
  const rg = scr.querySelector('[data-ring]');
  if (rg) {
    rg.setAttribute('stroke-dashoffset', ringOff());
    rg.closest('.timer')?.style.setProperty('--off', ringOff());
  }
}
// 힌트를 처음 펼친 코드만 서버에 알린다(운영 요약의 힌트 사용 — 스토리카드만 본 코드는 세지 않는다, 2026-11-15).
function markUsed(code) { if (!S.used[code]) connect.hintUsed(code); S.used[code] = true; }
function cardSeen(n) { return cardsSeen.has(n); }
function markCard(n) { cardsSeen.add(n); try { localStorage.setItem('pe.cardsSeen', JSON.stringify([...cardsSeen])); } catch {} }
function clearCards() { cardsSeen.clear(); try { localStorage.removeItem('pe.cardsSeen'); } catch {} }
function setBonusSolved(html) { bonusSolvedHtml = html; try { if (html) localStorage.setItem('pe.bonusSolved', html); else localStorage.removeItem('pe.bonusSolved'); } catch {} }
/** 맞힌 보너스 카드(스토리카드 13.5 자리, 에바)를 바로 띄운다. */
function showBonusSolved() {
  remoteBonusHtml = bonusSolvedHtml;
  storyMeta = { card: '13.5', person: 'eva' }; // 보너스 카드: 스토리카드 13.5(story.13-5-bonus params.card·person)
  bonusGate = bonusIntro = false;
  S.view = 'card135';
}
// 힌트 한 장을 화면에 올린다 — 서버 hint 이벤트와 기기에서 연 힌트(localPage)가 같은 길로 온다. earlier: 같은 힌트의 앞 단계들(다시 넣은 코드).
function showHint(hint, fromCode, earlier = []) {
  if (S.phase.startsWith('end')) return;
  busy = false;
  notice = '';
  const fresh = remoteHint?.hintId !== hint.hintId || !hintPages.size;
  // 알렉스→릴리 순서(1부 02~07, 2부 10~14): 바로 앞 문제의 스토리카드 코드를 넣은 적이 없으면 열지 않는다(2026-11-15). 운영자가 보낸 힌트는 막지 않는다.
  const puzzle = Number(hint.params?.puzzle);
  if (fromCode && hint.params?.type === 'hint' && ((puzzle > 2 && puzzle <= 7) || (puzzle > 10 && puzzle <= 14)) && !cardSeen(puzzle - 1)) {
    notice = 'Please enter the previous Story Card first.';
    if (remoteHint?.hintId !== hint.hintId) connect.dismissHint();
    render();
    return;
  }
  if (fromCode && Number.isFinite(puzzle)) markCard(puzzle);
  // 코드를 넣어 열었으면 그 힌트의 코드·별칭을 알린다 — 방 화면의 STORY 배지는 넣어 본 코드면 반짝이지 않는다(2026-11-16).
  if (fromCode) {
    const at = hintData?.codes[String(hint.code).toUpperCase()];
    const codes = at === undefined ? [hint.code] : Object.keys(hintData.codes).filter((c) => hintData.codes[c] === at);
    connect.codeSeen(codes.join(','));
  }
  if (remoteHint?.hintId !== hint.hintId) hintPages.clear();
  for (const p of earlier) hintPages.set(p.step, p);
  const pc = hintFor(hint.code)?.code;
  if (pc) reached.set(pc, Math.max(reached.get(pc) ?? 0, hint.step));
  remoteHint = hint; // 입력창은 비운 채로 둔다(힌트 보기에서 비움)
  storyGate = false;
  S.kb = false;
  bonusGate = false;
  bonusIntro = false;
  if (hint.params.type === 'bonus-lock' && bonusSolvedHtml) {
    // 이미 맞힌 보너스: 안내 팝업·스토리카드·패턴 없이 맞힌 카드로 바로(2026-11-16).
    showBonusSolved();
    S.hpop = false;
  } else if (hint.params.type === 'bonus-lock') {
    // 스토리카드(보너스 안내)부터 — 「다음」(bonuspat)에서 패턴으로. 코드를 넣어 왔으면 그 앞에 보너스 안내 팝업(「확인」 → 카드, 2026-11-16).
    remoteBonusHtml = hint.textHtml;
    storyMeta = { card: hint.params.card, person: hint.params.person };
    bonusGate = true;
    if (fromCode) bonusIntro = true;
    else S.view = 'card135';
    S.hpop = false;
  } else if (hint.params.type === 'story') {
    remoteBonusHtml = hint.textHtml;
    storyMeta = { card: hint.params.card, person: hint.params.person };
    S.view = 'card135';
    S.hpop = false;
  } else if (hint.params.story?.html && (fromCode || (fresh && hint.step === 0 && !hint.isAnswer))) {
    // 코드를 넣었을 때(처음이든 다시든): 스토리카드 먼저. 받은 힌트는 두고 「힌트 보기」(storyhint)에서 연다 — 다시 넣으면 보던 단계 그대로.
    hintPages.set(hint.step, hint);
    remoteBonusHtml = hint.params.story.html;
    storyMeta = { card: hint.params.story.card, person: hint.params.story.person };
    storyGate = true;
    S.view = 'card135';
    S.hpop = false;
  } else {
    const wasOpen = S.hpop && (S.view === 'main' || S.view === 'intro');
    hintPages.set(hint.step, hint);
    if (S.view !== 'intro') S.view = 'main'; // 비아 등장 화면도 힌트 창을 그 위에 띄운다(layB)
    S.showHints = true;
    // 팝업이 이미 떠 있으면(다음 힌트·정답) 페이드인 없이 그대로 두고 카드만 붙인다 — 단계마다 화면이 깜박이지 않게(2026-11-13).
    S.hpopNew = !wasOpen;
    hintScrollToNew = wasOpen;
    S.hpop = true;
    markUsed(hint.code);
  }
  render();
}
connect.attach({
  quest: applyQuest,
  clock(ms) {
    // 서버 남은 시간은 Helper가 1초마다 가져온다. 받은 값과 그 시각을 기준으로 잡고 그 사이는 기기 시계로 흘린다 —
    // 폴링 간격이 1초에서 조금씩 어긋나도 초가 건너뛰거나 멈추지 않는다. 같은 값이 다시 오면 일시정지로 보고 멈춘다.
    if (endingFreeze) return paintClock();
    timerFrozen = typeof ms === 'number' && ms === syncMs;
    syncMs = typeof ms === 'number' ? ms : null;
    syncAt = performance.now();
    paintClock();
  },
  connection(connected) {
    S.offline = !connected;
    WIFI = connected ? 3 : 0;
    render();
  },
  hintData(data) {
    hintData = data;
  },
  pace(kind, needMs) {
    // 'hold'(전환부): 판단만 멈추고 늦음 아이콘은 그대로 둔다.
    if (kind === 'hold') { pace = { kind: '', need: 0, due: false }; paceStore('pe.paceKey', 'hold:0'); return; }
    if (kind !== 'p1' && kind !== 'room') return clearPace();
    const key = kind + ':' + needMs;
    let seen = false;
    try { seen = localStorage.getItem('pe.paceKey') === key; } catch {}
    paceStore('pe.paceKey', key);
    // 같은 기준이 다시 오면(재접속 — 서버가 연결 때 다시 보낸다) 'room'은 다시 판단하지 않는다: 방이 바뀐 순간의 판단을 지킨다.
    pace = { kind, need: needMs, due: kind === 'room' && !seen };
    judgePace();
  },
  hint(hint) {
    const fromCode = codeSubmitted;
    codeSubmitted = false;
    showHint(hint, fromCode);
  },
  error(text) {
    busy = false;
    codeSubmitted = false;
    notice = text;
    render();
  },
  bonus(solved, html) {
    busy = false;
    if (S.phase.startsWith('end')) return;
    if (solved) {
      setBonusSolved(html);
      showBonusSolved();
      render();
    } else {
      S.patBad = true;
      render();
      later(() => {
        S.patBad = false;
        S.patPath = [];
        render();
      }, 900);
    }
  },
  chat(text) {
    if (!text || S.phase.startsWith('end')) return;
    S.chat.push({ me: false, t: text });
    // 2026-11-19: 운영자 채팅이 오면 화면을 채팅창으로 강제로 옮긴다(읽음 처리). 연출(fxActive) 중에는 그 연출이 화면을 쥐고 있으니 배지만 올린다.
    if (S.view !== 'chat' && fxActive) S.unread++;
    else if (S.view !== 'chat') { S.view = 'chat'; S.unread = 0; S.kb = S.hpop = false; }
    buzz(); // 운영자 답장이 오면 진동(2026-11-14) — 누를 때까지 주기적으로 다시(2026-11-19)
    // 2026-11-20 운영: 플레이어가 답장한 뒤에도 계속 울렸다 — 터치(touchstart도)·답장 보내기에서 멈춘다. 시간 상한은 없다(2026-11-21 사용자: 확인할 때까지).
    if (!chatNag) {
      chatNag = setInterval(() => (S.phase.startsWith('end') ? stopChatNag() : buzz()), CHAT_NAG_MS);
      document.addEventListener('pointerdown', stopChatNag, true);
      document.addEventListener('touchstart', stopChatNag, true);
    }
    render();
  },
  fx(name, params = {}) {
    if (S.phase.startsWith('end')) return;
    const token = ++transitionToken;
    fxActive = true;
    if (name === 'safemode-detected') {
      S.view = 'safe';
      render();
      later(() => {
        if (token === transitionToken) {
          fxActive = false;
          S.view = 'main';
          applyQuest(lastQuest);
        }
      }, 3700);
    }
    if (name === 'vea-takeover' && typeof params.step === 'number') {
      // 서버가 비아 대사에 맞춰 단계를 준다: 0 주황 V(지지직) → 1 "보호 시스템 로딩 중…"(?) → 2 "안녕! 나는…"(V). 비아 모드 목표가 올 때까지 머문다.
      takeover = 'steps';
      fxActive = true;
      S.view = 'intro';
      S.introStep = params.step;
      if (params.step >= 1) {
        S.phase = 'p2';
        S.veaMv = true;
      }
      render();
      return;
    }
    if (name === 'vea-takeover') {
      takeover = 'timed';
      S.view = 'intro';
      S.introStep = 0;
      render();
      later(() => {
        if (token === transitionToken) {
          S.phase = 'p2';
          S.introStep = 1;
          S.veaMv = true;
          render();
        }
      }, 2800);
      later(() => {
        if (token === transitionToken) {
          S.introStep = 2;
          render();
        }
      }, 5400);
      later(() => {
        if (token === transitionToken) {
          // 비아 모드 목표가 아직 안 왔으면 V 화면에 머문다(보라색 릴리 화면으로 돌아가지 않게).
          if (lastQuest?.mode !== 'vea') {
            takeover = 'steps'; // 비아 모드 목표가 오는 순간 끝낸다(applyQuest)
            return;
          }
          takeover = false;
          fxActive = false;
          S.view = 'main';
          applyQuest(lastQuest);
        }
      }, 8600);
    }
  },
  // 힌트폰에서 대사가 재생되는 동안(자막 슬롯에 줄이 있는 동안) 비아 얼굴 옆 파형. 서버가 재생할 때만 켜진다.
  talk(on, text = '') {
    if (S.veaTalk === on && veaLine === text) return;
    S.veaTalk = on;
    veaLine = text;
    if (S.view === 'intro') return render();
    if (S.view !== 'main' || S.phase !== 'p2' || fxActive) return;
    // 목표 줄(비아 얼굴·파형)만 바꾼다. 화면 전체를 다시 그리면(render) 지도 창·유리 효과가 처음부터 다시 떠서 새로고침처럼 보였다.
    const row = scr.querySelector('.vearow.p2q');
    const tmp = document.createElement('div');
    tmp.innerHTML = vMain();
    const next = tmp.querySelector('.vearow.p2q');
    if (row && next) row.replaceWith(next);
    else render();
  },
  reset() {
    stopChatNag();
    stopPaceNag();
    paceOpen = false;
    clearLater();
    transitionToken++;
    fxActive = false;
    takeover = false;
    remoteHint = null;
    remoteBonusHtml = '';
    storyGate = bonusGate = bonusIntro = false;
    hintPages.clear();
    busy = false;
    notice = '';
    reset();
    S.run = true;
    // 원본 reset()이 시간을 105분으로 되돌린다 — 서버 시간을 다시 가져올 때(최대 1초)까지 1:45:00이 비치지 않게 마지막 기준값으로 바로 잡는다.
    if (timerKnown) paintClock();
    applyQuest(lastQuest);
  },
  fit,
});
S.run = true;
S.time = 0;
render();
