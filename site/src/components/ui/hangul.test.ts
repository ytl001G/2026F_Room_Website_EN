import { describe, expect, it } from 'vitest';
import { DUBEOL, eraseJamo, typeJamo } from './hangul';

/** 두벌식 키 순서(영문)로 친 결과. */
const typed = (keys: string, start = '') => [...keys].reduce((s, k) => typeJamo(s, DUBEOL[k] ?? k), start);

describe('한글 조합(두벌식 화면 키보드)', () => {
  it('받침이 다음 글자로 넘어간다: 릴리·에바', () => {
    expect(typed('flfl')).toBe('리리'); // OS 입력기와 같다: ㄹ받침이 다음 모음으로 넘어간다
    expect(typed('flffl')).toBe('릴리');
    expect(typed('dpqk')).toBe('에바');
  });
  it('정답 단어: 끝없는탐구·최적해 (쌍자음은 Shift, 겹받침 ㅄ)', () => {
    expect(typed('Rmxdjqtsms')).toBe('끝없는');
    expect(typed('Rmxdjqtsmsxkarn')).toBe('끝없는탐구');
    expect(typed('chlwjrgo')).toBe('최적해');
  });
  it('겹모음·겹받침이 다음 모음에서 갈라진다', () => {
    expect(typed('dhk')).toBe('와');
    expect(typed('dml')).toBe('의');
    expect(typed('dlfr')).toBe('읽');
    expect(typed('dlfrj')).toBe('일거');
    expect(typed('rkqt')).toBe('값');
    expect(typed('rkqtdl')).toBe('값이');
  });
  it('자음만·모음만도 들어간다(ㄱㄱ은 ㄲ이 아니다)', () => {
    expect(typed('rr')).toBe('ㄱㄱ');
    expect(typed('k')).toBe('ㅏ');
    expect(typed('hk')).toBe('ㅘ');
  });
  it('지우기는 끝 글자를 자모 단위로 줄인다', () => {
    let s = '값없';
    s = eraseJamo(s);
    expect(s).toBe('값업');
    s = eraseJamo(s);
    expect(s).toBe('값어');
    s = eraseJamo(s);
    expect(s).toBe('값ㅇ');
    s = eraseJamo(s);
    expect(s).toBe('값');
    expect(eraseJamo('와')).toBe('오');
    expect(eraseJamo('ㅘ')).toBe('ㅗ');
    expect(eraseJamo('HEAL')).toBe('HEA');
    expect(eraseJamo('')).toBe('');
  });
  it('한글이 아닌 글자는 그대로 붙는다(영문 섞기)', () => {
    expect(typeJamo('끝', 'A')).toBe('끝A');
    expect(typeJamo('A', 'ㅏ')).toBe('Aㅏ');
  });
});
