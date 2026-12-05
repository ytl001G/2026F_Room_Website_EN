import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const media = new URL('../../media/dialogue/system/', import.meta.url);
const omegaMedia = new URL('../../media/dialogue/omega/', import.meta.url);

// The checked-in map has one CSV record per line, with standard doubled quotes.
function csvFields(line) {
  const field = /(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/gy;
  const values = [];
  let end = 0;
  for (const match of line.matchAll(field)) {
    values.push(match[1]?.replace(/""/g, '"') ?? match[2]);
    end = match.index + match[0].length;
    if (match[3] === '') break;
  }
  if (end !== line.length) throw new Error('Invalid row in system audio line map');
  return values;
}

const words = (text) => text.normalize('NFC').replace(/[\p{P}\s]/gu, '');
const caption = (html) => words(html.replace(/<[^>]*>/g, ''));

function checkLine(asset, binding) {
  const line = asset?.data?.lines?.find(({ id }) => id === binding.lineId);
  if (asset?.kind !== 'dialogue' || asset.key !== binding.assetKey ||
      typeof line?.subtitleHtml !== 'string' || !line.subtitleHtml.includes(binding.speakerClass ?? 'sp-sys') ||
      caption(line.subtitleHtml) !== words(binding.text)) {
    throw new Error(`Dialogue audio ${binding.filename}: missing or changed subtitle in ${binding.assetKey} (${binding.lineId})`);
  }
  return line;
}

export function loadSystemAudio(assets) {
  const table = readFileSync(new URL('line-map.csv', media), 'utf8').trimEnd().split(/\r?\n/);
  const headers = csvFields(table.shift());
  const dialogues = new Map(assets.filter(({ kind }) => kind === 'dialogue').map((a) => [a.key, a]));
  const seen = new Set();
  const bindings = [];
  for (const record of table) {
    const values = csvFields(record);
    if (values.length !== headers.length) throw new Error('Unexpected column count in system audio line map');
    const row = Object.fromEntries(headers.map((header, i) => [header, values[i]]));
    if (row['연결 상태'] !== '기존 재생 줄 후보') continue;
    const filename = row.WAV;
    const [assetKey, lineId, extra] = (row['애셋 키와 줄 ID'] ?? '').split(' ');
    const durationMs = Math.round(Number(row['파일 길이(초)']) * 1000);
    if (!/^SYS_\d+-\d+b?\.wav$/.test(filename) || !assetKey || !lineId || extra ||
        !row['대사'] || !Number.isSafeInteger(durationMs) || durationMs <= 0 || seen.has(lineId)) {
      throw new Error(`Invalid system audio binding: ${filename}`);
    }
    const path = fileURLToPath(new URL(filename, media));
    const sha = createHash('sha256').update(readFileSync(path)).digest('hex');
    if (sha !== row['SHA-256']) throw new Error(`System audio checksum mismatch: ${filename}`);
    const binding = { filename, path, assetKey, lineId, durationMs, sha, text: row['대사'] };
    checkLine(dialogues.get(assetKey), binding);
    seen.add(lineId);
    bindings.push(binding);
  }
  if (!bindings.length) throw new Error('No system audio bindings found');
  return bindings;
}

function omegaDuration(wav, filename) {
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`Invalid WAV: ${filename}`);
  }
  let pcm = false;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const tag = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > wav.length) break;
    if (tag === 'fmt ' && size >= 16) {
      pcm = wav.readUInt16LE(start) === 1 && wav.readUInt16LE(start + 2) === 1 &&
        wav.readUInt32LE(start + 4) === 24000 && wav.readUInt16LE(start + 14) === 16;
    }
    if (tag === 'data' && pcm && size > 0 && size % 2 === 0) return Math.round(size / 48);
    offset = start + size + (size % 2);
  }
  throw new Error(`Expected 24 kHz mono 16-bit PCM WAV: ${filename}`);
}

export function loadOmegaAudio(assets, scripts) {
  const textByNumber = new Map(readFileSync(new URL('오메가_대사.txt', omegaMedia), 'utf8')
    .trim().split(/\r?\n/).map((row) => row.split('\t')));
  const bindings = [];
  for (const assetKey of ['dlg.alex-comm1', 'dlg.alex-comm2']) {
    const asset = assets.find((a) => a.kind === 'dialogue' && a.key === assetKey);
    for (const [index, { omegaNumber }] of scripts[assetKey].entries()) {
      if (!omegaNumber) continue;
      const text = textByNumber.get(omegaNumber);
      if (!text || !/^\d+-\d+$/.test(omegaNumber)) throw new Error(`Invalid or duplicate Omega script number: ${omegaNumber}`);
      const filename = `OMG_${omegaNumber}.wav`;
      const path = fileURLToPath(new URL(filename, omegaMedia));
      const wav = readFileSync(path);
      const binding = {
        filename, path, text, assetKey, lineId: asset.data.lines[index].id, speakerClass: 'sp-gov',
        durationMs: omegaDuration(wav, filename), sha: createHash('sha256').update(wav).digest('hex'),
      };
      checkLine(asset, binding);
      textByNumber.delete(omegaNumber);
      bindings.push(binding);
    }
  }
  if (!bindings.length || textByNumber.size) throw new Error(`Unbound Omega script rows: ${[...textByNumber.keys()].join(', ')}`);
  return bindings;
}

// Voice WAVs can be uploaded as mono MP3 (ffmpeg). Line durations stay those of the checked WAV.
function toMp3(path, dir) {
  const out = join(dir, basename(path).replace(/\.wav$/, '.mp3'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path, '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', out]);
  return out;
}

/** replace: 이미 음원이 붙은 줄도 새 파일로 바꾼다(재녹음). 기본은 음원이 없는 줄에만 붙인다. */
export function linkDialogueAudio(rk, bindings, log = console.log, { mp3 = false, replace = false } = {}) {
  const encoded = mp3 ? mkdtempSync(join(tmpdir(), 'rk-dialogue-audio-')) : null;
  try {
    return linkAudio(rk, bindings, log, encoded, replace);
  } finally {
    if (encoded) rmSync(encoded, { recursive: true, force: true });
  }
}

function linkAudio(rk, bindings, log, encoded, replace) {
  const groups = new Map();
  for (const binding of bindings) {
    if (!groups.has(binding.assetKey)) groups.set(binding.assetKey, []);
    groups.get(binding.assetKey).push(binding);
  }
  // Check every target on the selected theme before the first upload.
  const plan = Array.from(groups, ([key, entries]) => {
    const asset = rk(['asset', 'get', key]);
    const pending = entries.filter((binding) => replace || !checkLine(asset, binding).fileKey);
    return { key, asset, pending };
  });
  const uploaded = new Map();
  let linked = 0;
  for (const { key, asset, pending } of plan) {
    if (!pending.length) continue;
    const attachments = new Map();
    for (const binding of pending) {
      let fileKey = uploaded.get(binding.sha);
      if (!fileKey) {
        // 이미 mp3인 녹음(cast-audio.mjs, contentType audio/mpeg)은 그대로 올린다. WAV는 --mp3면 변환해서 올린다.
        fileKey = rk(binding.contentType === 'audio/mpeg' ? ['upload', binding.path, '--content-type', 'audio/mpeg']
          : encoded ? ['upload', toMp3(binding.path, encoded), '--content-type', 'audio/mpeg']
            : ['upload', binding.path, '--content-type', 'audio/wav'])?.key;
        if (!fileKey) throw new Error(`No RoomKit file key returned for ${binding.filename}`);
        uploaded.set(binding.sha, fileKey);
      }
      attachments.set(binding.lineId, { fileKey, durationMs: binding.durationMs });
    }
    const current = rk(['asset', 'get', key]);
    if (current?.id !== asset.id || JSON.stringify(current.data) !== JSON.stringify(asset.data)) {
      throw new Error(`RoomKit dialogue changed during upload: ${key}. Rerun after reviewing the asset.`);
    }
    rk(['asset', 'update', asset.id, '--data', '-'], {
      ...current.data,
      lines: current.data.lines.map((line) => attachments.has(line.id) ? { ...line, ...attachments.get(line.id) } : line),
    });
    const saved = rk(['asset', 'get', key]);
    for (const binding of pending) {
      if (checkLine(saved, binding).fileKey !== attachments.get(binding.lineId).fileKey) {
        throw new Error(`RoomKit did not save the expected audio for ${binding.filename}`);
      }
    }
    linked += pending.length;
    log(`linked ${key}: ${pending.map(({ filename }) => filename).join(', ')}`);
  }
  log(`Dialogue audio: ${linked} ${replace ? 'replaced/linked' : 'linked'}; ${bindings.length - linked} ${replace ? 'unchanged' : 'already had audio'}`);
}

export function preserveDialogueAudio(next, current, key, { dropChanged = false, keepChanged = false, log = console.log } = {}) {
  if (!Array.isArray(current?.lines)) throw new Error(`Missing existing dialogue data: ${key}`);
  const lines = [...next.lines];
  for (const old of current.lines) {
    if (!old.fileKey) continue;
    const index = lines.findIndex(({ id }) => id === old.id);
    if (index < 0 || lines[index].subtitleHtml !== old.subtitleHtml) {
      // 자막을 녹음에 맞춰 고친 줄(--keep-changed-audio): 음원은 그대로 두고 새 자막·길이만 쓴다. 줄이 사라진 경우는 해당 없음.
      if (keepChanged && index >= 0) { lines[index] = { ...lines[index], fileKey: old.fileKey, durationMs: old.durationMs ?? lines[index].durationMs }; log(`kept audio ${key} (${old.id}) — 자막만 변경`); continue; }
      // Reviewed re-recordings: the old audio no longer matches the line, so it is left off for a later link run.
      if (dropChanged) { log(`dropped audio ${key} (${old.id}): ${old.fileKey.split('/').pop()}`); continue; }
      throw new Error(`Dialogue ${key} has audio on a changed line (${old.id}); review it, then rerun with --drop-changed-audio.`);
    }
    lines[index] = { ...lines[index], fileKey: old.fileKey, durationMs: old.durationMs ?? lines[index].durationMs };
  }
  return { ...next, lines };
}
