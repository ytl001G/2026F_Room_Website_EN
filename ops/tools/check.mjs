// 읽기 전용 진단: 상태 두 장(앞·뒤)을 비교해 문제와 고칠 do 명령을 낸다. do.mjs check와 watch.mjs(자동 감시)가 같이 쓴다.
// 항목: { key, text, alert } — key는 같은 문제를 다시 알리지 않으려고, alert:false는 참고(시계 대기·브금 꺼짐 등).
const NAMES = { main: '릴리 방 메인 컴퓨터', alex: '알렉스 방', ophelia: '오펠리아 방', noah: '노아 방', eva: '에바 방', lily: '릴리의 방', hintphone: '힌트폰', lever: '최종 제어 레버' };
const QUIET_RUN = /nag|lever\.auto|idle/; // 오래 도는 게 정상인 이벤트

export function problems(before, after, gapS) {
  const v = after.sess?.vars ?? {};
  const out = [];
  const add = (key, text, alert = true) => out.push({ key, text, alert });
  for (const [k, n] of Object.entries(NAMES)) {
    const d = after.devices.find((x) => x.displayName === n || x.deviceName === n);
    if (!d || !d.online) add(`off:${k}`, k === 'lever' ? '레버 리더 꺼짐 → 3초 안에 저절로 켜진다. 계속 꺼져 있으면 운영자: 메인 PC 바탕화면 「레버 켜기」' : `${n} 오프라인 → 운영자: 그 기기의 Player 앱 확인(꺼졌으면 열기)`);
    else if (d.windows > 1) add(`win:${k}`, `${n} 창 ${d.windows}개 → do reload ${k} (대사 중이 아닐 때)`);
  }
  // 대사는 이름에 dlg/say가 없는 이벤트(엔딩·고백 영상 등)에서도 나간다 — 오래 도는 게 정상인 이벤트(QUIET_RUN) 말고 무엇이든 돌고 있으면 대사 중으로 본다.
  // 그 이벤트가 정말 멈췄으면 아래 run: 항목이 따로 알린다.
  // 앞·뒤 두 번 다 대사 이벤트가 없어야 한다 — 이벤트와 이벤트 사이 몇 초 틈(예: 고백 끝 23:39:11 → ALONE 23:39:19)에 한 번 읽힌 것으로 알리지 않게(2026-11-20 오알림).
  const hasLine = (runs) => (runs ?? []).some((r) => !QUIET_RUN.test(String(r.eventKey ?? '')));
  const lineRun = hasLine(after.runs) || hasLine(before.runs);
  for (const [k, sn] of Object.entries(after.snaps)) {
    if (!sn) continue;
    if (sn.busy && before.snaps[k]?.busy && !lineRun) add(`busy:${k}`, `${NAMES[k]} 「대사 재생 중」이 ${gapS}초 넘게 그대로이고 대사 이벤트가 없다 → do unlock ${k}`);
    if (sn.pending?.length && before.snaps[k]?.pending?.length) add(`fx:${k}`, `${NAMES[k]} 연출 ${sn.pending.length}개가 ${gapS}초 넘게 끝나지 않음 → do ack-fx ${k} (그 뒤 do runs)`);
  }
  for (const r of after.runs) {
    const id = r.runId ?? r.id;
    const b = before.runs.find((x) => (x.runId ?? x.id) === id);
    if (b && b.entryIndex === r.entryIndex && !QUIET_RUN.test(String(r.eventKey ?? '')))
      add(`run:${id}:${r.entryIndex}`, `${r.eventKey ?? r.eventName}@${r.entryIndex} ${gapS}초 동안 그대로 → 대사·영상 중이면 정상. 2분 넘게 그대로면 do skip-run ${id} (운영자 OK)`, gapS >= 120);
  }
  if (v.clockWaiting) add('clock', '시계가 멈춰 있다(방탈출 시작 대기) → 플레이어 입장 뒤 운영자가 Studio 「방탈출 시작」', false);
  if (v.timeUp) add('timeup', '제한 시간 끝 → 운영자 안내. 원하면 do view-escape / do view-planet (운영자 OK)');
  // 2부 동안 레버가 아래로 내려간 채(앞·뒤 두 번 연속 = 감시 간격 넘게): 전환부에서 당긴 뒤 가운데로 안 돌린 것. 운영 AI는 답장 문구를 제안하고 운영자 OK를 받은 뒤 보낸다(ops/CLAUDE.md).
  const phaseName = (c) => (Array.isArray(c.phases) ? c.phases : []).find((x) => x.id === c.sess?.phaseId)?.name ?? '';
  if (/2부/.test(phaseName(after)) && v.leverPos === 'down' && before.sess?.vars?.leverPos === 'down')
    add('lever-down-p2', `레버가 2부 동안 ${gapS}초 넘게 아래로 내려가 있다 → 바로 do reply "AI 도우미입니다. 최종 제어 레버가 아래로 내려가 있습니다. 레버를 가운데로 돌려 주세요." (운영자 OK 받고 보냄)`);
  // 빠진 스토리 코드 미리 알림: 힌트폰은 3~7·11~14번을 앞 카드 코드가 없으면 거절한다. 앞 방 코드는 그 방이 끝나면 화면에서 다시 못 보므로,
  // 다음 방 차례가 됐는데 앞 코드가 codesSeen에 없으면 운영자에게 알린다(보낼지는 운영자 판단). D↔O는 같은 코드로 본다.
  const norm = (c) => String(c).toUpperCase().replace(/D/g, 'O');
  const seenCodes = new Set(String(v.codesSeen ?? '').split(',').filter(Boolean).map(norm));
  const pay = Object.values(after.snaps).find((x) => x?.state?.payload)?.state?.payload ?? {};
  const turn = pay.focus || pay.current || '';
  const ophStage = after.snaps.ophelia?.stage ?? after.snaps.ophelia?.state?.payload?.stage;
  const part2 = Object.values(after.snaps).some((x) => x?.part2);
  const GAPS = part2
    ? [['ophelia', 'MIND', '알렉스', 'SGMT'], ['noah', 'SGMT', '오펠리아', 'CUBE'], ['eva', 'CUBE', '노아', 'BELL'], ['lily', 'BELL', '에바', 'SECU'], ['main', 'BELL', '에바', 'SECU']]
    : [['ophelia', 'ALEX', '알렉스', 'OPHE'], ['noah', 'OPHE', '오펠리아', 'NOAH'], ['hidden', 'NOAH', '노아', 'HIDE'], ['eva', 'HIDE', '오펠리아 숨겨진 기록', 'EVA'], ['lily', 'EVA', '에바', 'LILY']];
  for (const [who, need, from, next] of GAPS) {
    const active = who === 'hidden' ? ophStage === 'hidden-available' : turn === who;
    if (active && !seenCodes.has(norm(need)))
      add(`code-gap:${need}`, `스토리 코드 ${need}(${from})가 힌트폰에 안 들어간 채 다음 차례가 됐다 → 플레이어가 ${next}를 넣으면 「이전 스토리카드」로 거절됨. ${from} 화면에서는 다시 볼 수 없음 → 운영자 판단: 플레이어에게 ${need}를 알려 줄지(do reply)`);
  }
  if (v.leverPos && v.leverAttached === false) add('lever-out', '레버가 거치대에서 빠져 있다 → 운영자: 레버 USB 다시 꽂기', false);
  // 플레이어 채팅: 기기 화면 안에서만 막히는 문제(힌트폰 순서 안내 등)는 서버 상태로 안 보인다 — 새 메시지를 AI에게 넘겨 진단하게 한다.
  const chat = (s) => { try { return JSON.parse(s?.sess?.vars?.chatLogJson || '[]'); } catch { return []; } };
  const seenAt = new Set(chat(before).map((m) => m.at));
  for (const m of chat(after)) if (m.from === 'player' && !seenAt.has(m.at))
    add(`chat:${m.at}`, `플레이어 채팅 「${m.text}」 → 무엇이 막혔는지 진단해 운영자에게 보고(답장 문구 제안 포함)`);
  if (v.bgmNow === 'off') add('bgm-off', '브금 꺼져 있음(bgmNow=off) — 일부러 끈 게 아니면 do bgm <자리>', false);
  return out;
}
