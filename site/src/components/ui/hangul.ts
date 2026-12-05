/**
 * 화면 키보드(두벌식)의 한글 조합. 문자열 끝에 자모 하나를 더하거나(typeJamo) 끝에서 자모 하나를 지운다(eraseJamo).
 * OS 입력기처럼 "ㄹ → 리 → 릴 → 릴리"(받침이 다음 글자로 넘어감), 겹받침(ㄳ·ㄺ·ㅄ …), 겹모음(ㅘ·ㅝ·ㅢ …)을 만든다.
 * 지우기는 끝 글자를 자모 단위로 줄인다("없" → "업" → "어" → "ㅇ" → "").
 */
const LEADS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const TAILS = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
/** 겹모음: 앞 모음 + 뒤 모음 → 겹모음. */
const VOWEL_PAIRS: Record<string, string> = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' };
/** 겹받침: 앞 받침 + 뒤 자음 → 겹받침. */
const TAIL_PAIRS: Record<string, string> = { ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };
const split2 = (table: Record<string, string>) => Object.fromEntries(Object.entries(table).map(([ab, c]) => [c, [...ab] as [string, string]]));
const VOWEL_SPLIT = split2(VOWEL_PAIRS);
const TAIL_SPLIT = split2(TAIL_PAIRS);

export const isConsonant = (ch: string) => LEADS.includes(ch) || TAILS.includes(ch) && ch !== '';
export const isVowel = (ch: string) => VOWELS.includes(ch);
export const isJamo = (ch: string) => ch.length === 1 && (isConsonant(ch) || isVowel(ch));

type Syllable = { lead: string; vowel: string; tail: string };
const BASE = 0xac00;
function decompose(ch: string | undefined): Syllable | null {
  if (!ch) return null;
  const code = ch.charCodeAt(0) - BASE;
  if (ch.length !== 1 || code < 0 || code >= 11172) return null;
  return { lead: LEADS[Math.floor(code / 588)], vowel: VOWELS[Math.floor((code % 588) / 28)], tail: TAILS[code % 28] };
}
const compose = ({ lead, vowel, tail }: Syllable) =>
  String.fromCharCode(BASE + LEADS.indexOf(lead) * 588 + VOWELS.indexOf(vowel) * 28 + TAILS.indexOf(tail));

/** 문자열 끝에 자모 하나를 더한다(앞 글자와 조합). 자모가 아니면 그대로 붙인다. */
export function typeJamo(text: string, jamo: string): string {
  if (!isJamo(jamo)) return text + jamo;
  const chars = [...text];
  const last = chars[chars.length - 1];
  const head = chars.slice(0, -1).join('');
  const syl = decompose(last);
  if (isVowel(jamo)) {
    if (syl && !syl.tail && VOWEL_PAIRS[syl.vowel + jamo]) return head + compose({ ...syl, vowel: VOWEL_PAIRS[syl.vowel + jamo] });
    if (syl && syl.tail) {
      // 받침이 다음 글자의 초성으로 넘어간다(겹받침이면 뒤 자음만).
      const pair = TAIL_SPLIT[syl.tail];
      const [keep, move] = pair ?? ['', syl.tail];
      if (LEADS.includes(move)) return head + compose({ ...syl, tail: keep }) + compose({ lead: move, vowel: jamo, tail: '' });
    }
    if (last && LEADS.includes(last) && !syl) return head + compose({ lead: last, vowel: jamo, tail: '' });
    if (last && isVowel(last) && VOWEL_PAIRS[last + jamo]) return head + VOWEL_PAIRS[last + jamo];
    return text + jamo;
  }
  // 자음
  if (syl && !syl.tail && TAILS.includes(jamo)) return head + compose({ ...syl, tail: jamo });
  if (syl && syl.tail && TAIL_PAIRS[syl.tail + jamo]) return head + compose({ ...syl, tail: TAIL_PAIRS[syl.tail + jamo] });
  return text + jamo;
}

/** 문자열 끝에서 자모 하나(한글 밖의 글자면 글자 하나)를 지운다. */
export function eraseJamo(text: string): string {
  const chars = [...text];
  const last = chars[chars.length - 1];
  if (last === undefined) return text;
  const head = chars.slice(0, -1).join('');
  const syl = decompose(last);
  if (syl) {
    if (syl.tail) return head + compose({ ...syl, tail: TAIL_SPLIT[syl.tail]?.[0] ?? '' });
    if (VOWEL_SPLIT[syl.vowel]) return head + compose({ ...syl, vowel: VOWEL_SPLIT[syl.vowel][0] });
    return head + syl.lead;
  }
  if (VOWEL_SPLIT[last]) return head + VOWEL_SPLIT[last][0];
  return head;
}

/** 두벌식 자판(영문 키 → 자모). 대문자는 Shift(쌍자음·ㅒ·ㅖ). */
export const DUBEOL: Record<string, string> = {
  q: 'ㅂ', w: 'ㅈ', e: 'ㄷ', r: 'ㄱ', t: 'ㅅ', y: 'ㅛ', u: 'ㅕ', i: 'ㅑ', o: 'ㅐ', p: 'ㅔ',
  a: 'ㅁ', s: 'ㄴ', d: 'ㅇ', f: 'ㄹ', g: 'ㅎ', h: 'ㅗ', j: 'ㅓ', k: 'ㅏ', l: 'ㅣ',
  z: 'ㅋ', x: 'ㅌ', c: 'ㅊ', v: 'ㅍ', b: 'ㅠ', n: 'ㅜ', m: 'ㅡ',
  Q: 'ㅃ', W: 'ㅉ', E: 'ㄸ', R: 'ㄲ', T: 'ㅆ', O: 'ㅒ', P: 'ㅖ',
};

/** 화면 키보드 키 하나를 텍스트에 반영한다: 글자는 자모면 앞 글자와 조합해 붙이고, 지우기는 자모 단위로 줄인다. */
export const softText = (text: string, k: { type: 'char'; ch: string } | { type: 'back' }) =>
  k.type === 'char' ? (isJamo(k.ch) ? typeJamo(text, k.ch) : text + k.ch) : eraseJamo(text);

/**
 * 두벌식 자판 위치 → 영문 키. 태블릿 키보드가 한글 상태여도(ㄴㅅㅁㄱ) 영문 코드(STAR)로 받기 위해서다.
 * 홑자모·겹자모(ㄳ·ㅘ 등)를 모두 키 순서대로 푼다.
 */
const JAMO_KEYS: Record<string, string> = {
  ㄱ: 'r', ㄲ: 'R', ㄴ: 's', ㄷ: 'e', ㄸ: 'E', ㄹ: 'f', ㅁ: 'a', ㅂ: 'q', ㅃ: 'Q', ㅅ: 't', ㅆ: 'T', ㅇ: 'd', ㅈ: 'w', ㅉ: 'W', ㅊ: 'c', ㅋ: 'z', ㅌ: 'x', ㅍ: 'v', ㅎ: 'g',
  ㄳ: 'rt', ㄵ: 'sw', ㄶ: 'sg', ㄺ: 'fr', ㄻ: 'fa', ㄼ: 'fq', ㄽ: 'ft', ㄾ: 'fx', ㄿ: 'fv', ㅀ: 'fg', ㅄ: 'qt',
  ㅏ: 'k', ㅐ: 'o', ㅑ: 'i', ㅒ: 'O', ㅓ: 'j', ㅔ: 'p', ㅕ: 'u', ㅖ: 'P', ㅗ: 'h', ㅘ: 'hk', ㅙ: 'ho', ㅚ: 'hl', ㅛ: 'y',
  ㅜ: 'n', ㅝ: 'nj', ㅞ: 'np', ㅟ: 'nl', ㅠ: 'b', ㅡ: 'm', ㅢ: 'ml', ㅣ: 'l',
};

/** 한글 글자(완성형 음절·자모)를 두벌식 키 순서의 영문으로 바꾼다. 그 밖의 글자는 그대로. */
export function hangulToKeys(s: string): string {
  let out = '';
  for (const ch of s) {
    const syl = decompose(ch);
    out += syl ? JAMO_KEYS[syl.lead] + JAMO_KEYS[syl.vowel] + (JAMO_KEYS[syl.tail] ?? '') : JAMO_KEYS[ch] ?? ch;
  }
  return out;
}

/**
 * 영문 전용 입력: 한글 자판으로 친 글자는 같은 자리의 영문으로 바꾸고(ㅁ→A), 영문 대문자·숫자 밖의 글자는 버린다.
 * 정답이 영문인 입력칸(ALONE·본인 확인·영문 암호)이 한글을 받지 않게 한다.
 */
export const toLatin = (raw: string) => hangulToKeys(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');

/** 칸에 넣을 수 있는 글자만 남긴다: 숫자 칸은 숫자만, 글자 칸은 영문 대문자·숫자(한글 자판 입력은 영문으로 바꾼다). */
export const toCode = (raw: string, length: number, numeric = false) => (numeric ? raw.replace(/\D/g, '') : toLatin(raw)).slice(0, length);
