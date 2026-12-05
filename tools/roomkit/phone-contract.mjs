import { readFileSync } from 'node:fs';
const original = readFileSync(
  new URL('../../힌트폰/힌트폰_논리도.html', import.meta.url),
  'utf8',
);
const data = JSON.parse(original.match(/const D = ([\s\S]*?), SH = /)[1]);
// 원본(해시 고정)의 data.pattern [0,6,5]는 시험용이다 — 실제 정답은 보너스 문제 담당에게 받은 것(2026-11-15). 칸: 0 가운데, 1 위, 2 오른쪽 위, 3 오른쪽 아래, 4 아래, 5 왼쪽 아래, 6 왼쪽 위.
export const BONUS_PATTERN = [0, 6, 5, 4, 1, 2, 3];
const escape = (value) =>
  String(value).replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  );
export const BONUS_HTML = `<b style="font-size:16px">${escape(data.card135.title)}</b><div class="by" style="text-align:left;margin:0 0 8px">${escape(data.card135.by)}</div>${data.card135.lines.map(escape).join('<br>')}`;
/** Serialized into RoomKit eval; no module closure dependencies. */
export function validatePhonePattern(ctx, expected, html) {
  const p = ctx.payload;
  if (
    !p ||
    typeof p.requestId !== 'string' ||
    !/^[a-zA-Z0-9-]{1,80}$/.test(p.requestId)
  )
    return false;
  const path = p.pattern;
  const valid =
    Array.isArray(path) &&
    path.length > 0 &&
    path.length <= 7 &&
    path.every((n) => Number.isInteger(n) && n >= 0 && n <= 6) &&
    new Set(path).size === path.length;
  // 판정은 매번 이번 패턴으로만 한다(2026-11-16): 한 번 맞힌 뒤에도 틀린 패턴은 틀린다. phoneBonusSolved는 기록·첫 성공 알림용.
  const solved = valid && JSON.stringify(path) === JSON.stringify(expected);
  if (solved && !ctx.vars.phoneBonusSolved) {
    ctx.vars.phoneBonusSolved = true;
    ctx.notify('보너스 성공 — 제온 추진 연료 전환 실험 카드 열람');
  }
  ctx.vars.phoneBonusResult = {
    requestId: p.requestId,
    solved,
    html: solved ? html : '',
  };
  return true;
}
