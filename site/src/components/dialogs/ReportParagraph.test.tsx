import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { privateReportPages, publicReportPages, noahHiddenParagraphs } from '../../game/reportContent';
import { ReportParagraph } from './ReportParagraph';

describe('보고서 원문·선택 단서', () => {
  it('일반 본문은 단서와 같은 스타일이며, 단서 글자를 선택했을 때만 드러나고 선택 해제 시 숨긴다', () => {
    const p = publicReportPages[0].paragraphs[0];
    render(<ReportParagraph paragraph={p} />);
    const clue = document.querySelector('[data-clue-color="yellow"]')!;
    expect(clue).toHaveTextContent('end');
    expect(clue).toHaveAttribute('data-selected', 'false');
    expect(clue.closest('strong')).toBeNull();
    expect(document.querySelector('[data-paragraph]')?.textContent).toBe(p.text);
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.selectNodeContents(clue);
    selection.removeAllRanges(); selection.addRange(range);
    fireEvent(document, new Event('selectionchange'));
    expect(clue).toHaveAttribute('data-selected', 'true');
    selection.removeAllRanges();
    fireEvent(document, new Event('selectionchange'));
    expect(clue).toHaveAttribute('data-selected', 'false');
    range.selectNodeContents(document.querySelector('[data-paragraph]')!.firstChild!);
    selection.addRange(range);
    fireEvent(document, new Event('selectionchange'));
    expect(clue).toHaveAttribute('data-selected', 'false');
    selection.removeAllRanges();
  });

  it('48행성일은 작성자 이름 없이 공통 노아 글꼴을 사용하고 해 글자만 선택 단서이다', () => {
    render(<>{privateReportPages[2].paragraphs.map((p) => <ReportParagraph key={p.id} paragraph={p} />)}</>);
    expect(document.querySelectorAll('.record-noah-font[data-variant="intrusion"]')).toHaveLength(3);
    expect(document.querySelector('[data-clue-color="green"]')).toHaveTextContent('tion');
    expect(screen.queryByText(/Noah/)).toBeNull();
  });

  it('숨겨진 기록은 같은 공통 글꼴을 사용하며 마지막 문장을 굵게 표시한다', () => {
    render(<>{noahHiddenParagraphs.map((p) => <ReportParagraph key={p.id} paragraph={p} />)}</>);
    expect(document.querySelectorAll('.record-noah-font[data-variant="noah"]')).toHaveLength(9);
    expect(screen.getByText("I'll have to make the first move.").tagName).toBe('STRONG');
  });
});
