import { describe, expect, it } from 'vitest';
import { cutIndex, revealMarked, revealRuns, splitMarked, voicePart } from './voiceReveal';

describe('voiceReveal — 낭독 문서 한 줄씩', () => {
  const cut = { doc: 'comm', current: 'c2-2', upto: '알파 팀의 에바라고 합니다.' };
  it('같은 묶음: 앞 문단은 다, 지금 문단은 읽은 데까지, 뒤(숫자가 아닌 꼬리 포함)는 숨김. 다른 묶음·낭독 없음은 다', () => {
    expect(voicePart(cut, 'c2-1')).toEqual({ mode: 'full' });
    expect(voicePart(cut, 'c2-2')).toEqual({ mode: 'cut', upto: cut.upto });
    expect(voicePart(cut, 'c2-10')).toEqual({ mode: 'hidden' });
    expect(voicePart(cut, 'c2-sign')).toEqual({ mode: 'hidden' });
    expect(voicePart(cut, 'c1-9')).toEqual({ mode: 'full' });
    expect(voicePart(null, 'c2-9')).toEqual({ mode: 'full' });
  });
  it('공백을 무시하고 줄 끝을 찾는다(못 찾으면 -1)', () => {
    const text = '안녕하세요? 알파 팀의 에바라고 합니다. 제온에 대한';
    expect(text.slice(0, cutIndex(text, '안녕하세요?'))).toBe('안녕하세요?');
    expect(text.slice(0, cutIndex(text, '알파 팀의  에바라고 합니다.'))).toBe('안녕하세요? 알파 팀의 에바라고 합니다.');
    expect(cutIndex(text, '없는 줄')).toBe(-1);
  });
  it('**굵게** 표기를 나눠도 양쪽이 표기를 유지한다', () => {
    expect(splitMarked('앞 **우리는 여기서** 끝', 5)).toEqual(['앞 **우리는**', '** 여기서** 끝']);
    expect(revealMarked('그렇지만 이젠 다 끝났다. **우리는 여기서 비참하게 죽겠지.**', { mode: 'cut', upto: '그렇지만 이젠 다 끝났다.' })).toEqual(['그렇지만 이젠 다 끝났다.', ' **우리는 여기서 비참하게 죽겠지.**']);
    expect(revealMarked('글', { mode: 'cut', upto: '다른 글' })).toEqual(['글', '']); // 못 찾으면 문단 전체
    expect(revealMarked('글', { mode: 'hidden' })).toBeNull();
  });
  it('조각(runs)도 자리에서 나눈다', () => {
    const r = revealRuns([{ text: '첫 줄. ' }, { text: '둘째 줄.', bold: true }], { mode: 'cut', upto: '첫 줄. 둘' });
    expect(r?.map((x) => [x.shown, x.rest])).toEqual([['첫 줄. ', ''], ['둘', '째 줄.']]);
  });
});
