/**
 * 배우 녹음(media/dialogue/cast — 비아·노아·릴리·알렉스·에바·오펠리아) 연결. 2026-11-11 재녹음(알렉스·에바·오펠리아 추가, 글은 docs/lines.md).
 *
 * author.mjs의 배우 대사 줄마다 녹음 대본(대본.tsv)에서 같은 화자·같은 글(문장부호·공백 무시)인 번호를 찾아 `<화자>/<번호>.mp3`를 붙인다.
 * 글이 한 번호와 같지 않으면 대본 순서상 이어지는 번호 2~4개를 이은 글과 비교한다(노아 2부 기록 낭독처럼 여러 녹음이 한 줄인 경우) —
 * 그때는 녹음을 이어 붙여(사이 GAP_S초) 한 파일로 올린다. 줄에 rec(번호 또는 번호 배열)를 직접 달면 자동 대조 대신 그 번호를 쓴다.
 * 녹음은 이미 mp3라 다시 인코딩하지 않는다. 녹음이 없는 줄은 재생 시간만 지정된 채 남는다(경고로 알린다).
 *   node tools/roomkit/author.mjs --plan-cast-audio                 # 로컬 대조만(서버를 건드리지 않음)
 *   node tools/roomkit/author.mjs --link-cast-audio --theme <테마> [--replace]  # 녹음이 없는 줄에만(--replace면 붙은 줄도 새 녹음으로) 올려 붙인다
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const media = fileURLToPath(new URL('../../media/dialogue/cast/', import.meta.url));
const SPEAKERS = ['vea', 'noah', 'lily', 'alex', 'eva', 'ophelia'];
const GAP_S = 0.35;
const MAX_JOIN = 4;

// system-audio.mjs의 자막 비교와 같은 규칙(문장부호·공백 무시).
const words = (text) => text.normalize('NFC').replace(/[\p{P}\s]/gu, '');
const caption = (html) => words(html.replace(/<[^>]*>/g, ''));
const sha256 = (...buffers) => buffers.reduce((h, b) => h.update(b), createHash('sha256')).digest('hex');
const durationMs = (path) => Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], { encoding: 'utf8' }).trim()) * 1000);

/** 대본.tsv → 대본 순서의 행 목록. 비고가 '힌트폰'인 행은 힌트폰 전용 녹음(대사 정의에 없을 수 있다). */
function readScript() {
  const [header, ...rows] = readFileSync(join(media, '대본.tsv'), 'utf8').trimEnd().split(/\r?\n/);
  if (!header.startsWith('번호\t화자\t대사')) throw new Error('Unexpected header in cast 대본.tsv');
  return rows.map((row) => {
    const [code, who, text, note] = row.split('\t');
    return { code: code.normalize('NFC'), who, text, w: words(text), hintphone: note === '힌트폰' };
  });
}

// 여러 녹음 → 한 파일(사이 무음). 같은 입력이면 다시 만들지 않는다.
function joined(paths, cacheDir) {
  const out = join(cacheDir, `${sha256(...paths.map((p) => readFileSync(p)), Buffer.from(String(GAP_S))).slice(0, 16)}.mp3`);
  if (!existsSync(out)) {
    const pads = paths.map((_, i) => (i < paths.length - 1 ? `[${i}:a]apad=pad_dur=${GAP_S}[a${i}]` : `[${i}:a]anull[a${i}]`));
    const filter = `${pads.join(';')};${paths.map((_, i) => `[a${i}]`).join('')}concat=n=${paths.length}:v=0:a=1[out]`;
    execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...paths.flatMap((p) => ['-i', p]), '-filter_complex', filter, '-map', '[out]', '-c:a', 'libmp3lame', '-q:a', '2', out], { stdio: ['ignore', 'ignore', 'pipe'] });
  }
  return out;
}

// 리버브(줄에 reverb: true — 행성 엔딩의 에바 메모 목소리, 2026-11-14): 짧은 반사 여러 개 + 고음을 깎은 꼬리. 꼬리가 울리도록 끝에 REVERB_TAIL_S초를 덧붙인다.
export const REVERB_TAIL_S = 1.2;
export const REVERB_FILTER = `apad=pad_dur=${REVERB_TAIL_S},asplit=2[dry][w];[w]aecho=0.9:0.9:37|61|89|127|173|229|307|401:0.42|0.36|0.31|0.26|0.21|0.17|0.13|0.09,lowpass=f=4200,highpass=f=180[wet];[dry][wet]amix=inputs=2:weights=1 0.55:normalize=0,alimiter=limit=0.95`;
export function reverbed(path, cacheDir) {
  const out = join(cacheDir, `rev-${sha256(readFileSync(path), Buffer.from(REVERB_FILTER)).slice(0, 16)}.mp3`);
  if (!existsSync(out)) {
    execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', '-i', path, '-filter_complex', `[0:a]${REVERB_FILTER}[out]`, '-map', '[out]', '-c:a', 'libmp3lame', '-q:a', '2', out], { stdio: ['ignore', 'ignore', 'pipe'] });
  }
  return out;
}

/** 줄의 글과 같은 녹음 번호를 찾는다: 한 번호(아직 안 쓴 번호를 먼저) → 대본 순서로 이어지는 2~MAX_JOIN개. 없으면 null. */
function matchCodes(script, who, text, used) {
  const single = script.filter((row) => row.who === who && row.w === text);
  if (single.length) return [(single.find((row) => !used.has(row.code)) ?? single[0]).code];
  for (let i = 0; i < script.length; i++) {
    if (script[i].who !== who || !text.startsWith(script[i].w)) continue;
    let acc = '';
    for (let n = 0; n < MAX_JOIN && i + n < script.length && script[i + n].who === who; n++) {
      acc += script[i + n].w;
      if (acc === text && n > 0) return script.slice(i, i + n + 1).map((row) => row.code);
      if (!text.startsWith(acc)) break;
    }
  }
  return null;
}

/**
 * 대사 정의(DIALOGUES)의 비아·노아·릴리 줄을 녹음에 묶는다. 번호·파일·화자·자막이 어긋나면 모두 모아 멈춘다.
 * 녹음을 찾지 못한 줄과 어느 줄에도 붙지 않은 녹음(힌트폰 전용 제외)은 log로 알린다.
 */
export function loadCastAudio(assets, dialogues, { cacheDir = join(tmpdir(), 'roomkit-cast'), log = console.log } = {}) {
  mkdirSync(cacheDir, { recursive: true });
  const script = readScript();
  const byCode = new Map(script.map((row) => [row.code, row]));
  const files = new Set(SPEAKERS.flatMap((who) => readdirSync(join(media, who)).filter((f) => f.endsWith('.mp3')).map((f) => `${who}/${f.normalize('NFC').slice(0, -4)}`)));
  const assetByKey = new Map(assets.filter(({ kind }) => kind === 'dialogue').map((a) => [a.key, a]));
  const errors = [];
  const missing = [];
  const used = new Set();
  const bindings = [];
  for (const [assetKey, lines] of Object.entries(dialogues)) {
    lines.forEach((line, index) => {
      const who = line.html?.match(/\bsp-(\w+)/)?.[1];
      if (!SPEAKERS.includes(who)) return;
      const text = caption(line.html);
      if (!text) return;
      const codes = line.rec ? [line.rec].flat().map((c) => c.normalize('NFC')) : matchCodes(script, who, text, used);
      const where = `${assetKey}#${index}`;
      if (!codes) return missing.push(`${where} ${who}: ${line.html.replace(/<[^>]*>/g, '')}`);
      const rows = codes.map((code) => byCode.get(code));
      if (rows.some((row) => !row)) return errors.push(`${where} (${codes.join('+')}): 녹음 대본에 없는 번호`);
      if (rows.some((row) => row.who !== who)) return errors.push(`${where} (${codes.join('+')}): 화자가 다름 — 대사 ${who}, 녹음 ${rows.map((r) => r.who).join('+')}`);
      const scriptText = rows.map((row) => row.text).join(' ');
      if (text !== words(scriptText)) return errors.push(`${where} (${codes.join('+')}): 자막이 녹음 대본과 다름\n    대사: ${line.html.replace(/<[^>]*>/g, '')}\n    대본: ${scriptText}`);
      const absent = codes.filter((code) => !files.has(`${who}/${code}`));
      if (absent.length) return errors.push(`${where}: 녹음 파일 없음 ${absent.map((c) => `${who}/${c}.mp3`).join(', ')}`);
      codes.forEach((code) => used.add(code));
      const lineId = assetByKey.get(assetKey)?.data?.lines?.[index]?.id;
      if (!lineId) return errors.push(`${where}: 대사 애셋 줄을 찾지 못함`);
      const paths = codes.map((code) => join(media, who, `${code}.mp3`));
      const plain = paths.length === 1 ? paths[0] : joined(paths, cacheDir);
      const path = line.reverb ? reverbed(plain, cacheDir) : plain;
      bindings.push({
        filename: `${who}/${codes.join('+')}.mp3`, path, assetKey, lineId, speakerClass: `sp-${who}`, text: scriptText,
        durationMs: durationMs(path), sha: sha256(readFileSync(path)), contentType: 'audio/mpeg',
      });
    });
  }
  if (errors.length) throw new Error(`Cast audio check failed (${errors.length}):\n  ${errors.join('\n  ')}`);
  if (missing.length) log(`녹음을 찾지 못한 줄 ${missing.length}개(재생 시간만 지정된 채 남는다):\n  ${missing.join('\n  ')}`);
  const unused = script.filter((row) => !used.has(row.code) && !row.hintphone);
  if (unused.length) log(`어느 줄에도 붙지 않은 녹음 ${unused.length}개: ${unused.map((row) => `${row.who}/${row.code}`).join(', ')}`);
  const hintphoneOnly = script.filter((row) => row.hintphone && !used.has(row.code)).length;
  if (hintphoneOnly) log(`힌트폰 전용 녹음 ${hintphoneOnly}개는 대사 정의에 없어 건너뛴다.`);
  return bindings;
}
