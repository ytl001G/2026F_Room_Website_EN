import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { roomContent, type DocSection } from '../../game/content';
import { DocumentDialog } from './DocumentDialog';
import { REPORT_GLITCH_MS, ReportBookViewer } from './ReportBookViewer';

const report = (stage: string) => roomContent('ophelia', stage)[0].docs[0];
const plain = (p: { id: string; text: string }) => <p key={p.id} data-paragraph={p.id}>{p.text}</p>;
const left = () => document.querySelector('article[data-slot="left"]');
const right = () => document.querySelector('article[data-slot="right"]');
const next = () => screen.getByRole('button', { name: 'Next page' });
const previous = () => screen.getByRole('button', { name: 'Previous page' });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('보고서 바인더: 표지와 펼침', () => {
  it('표지(제목·서명 라벨)에서 시작해 → 로 첫 두 장을 펴고, 첫 장의 ← 로 표지에 돌아간다', async () => {
    const visible = vi.fn();
    render(<DocumentDialog open doc={report('public')} onSectionVisible={visible} />);
    expect(screen.getByRole('heading', { name: 'Xeon Research Report' })).toBeInTheDocument();
    expect(screen.getByText('Ophelia')).toBeInTheDocument();
    expect(document.querySelector('.report-book')).toHaveAttribute('data-view', 'cover');
    expect(visible).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('button', { name: 'Previous page' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Planet Day 12' })).toBeNull();
    const firstSheet = left();
    const secondSheet = right();
    expect(firstSheet?.closest('.report-cover__back')).toBeInTheDocument();
    expect(secondSheet?.closest('.report-board--right')).toBeInTheDocument();
    await userEvent.click(next());
    expect(document.querySelector('.report-book')).toHaveAttribute('data-view', 'spread');
    expect(left()).toBe(firstSheet);
    expect(right()).toBe(secondSheet);
    expect(left()).toHaveAttribute('data-section', 'public');
    expect(screen.getByRole('heading', { name: 'Planet Day 12' })).toBeInTheDocument();
    expect(visible).toHaveBeenLastCalledWith('public');
    await userEvent.click(previous());
    expect(document.querySelector('.report-book')).toHaveAttribute('data-view', 'cover');
  });

  it('선택 가능한 펼침에서는 책 어디서든 사각형을 그려 단서를 고르고, 왼쪽 쪽에서 오른쪽 쪽까지 이어진다', () => {
    render(<DocumentDialog open doc={report('public')} initialSection="public" />);
    const page = left()!;
    const binder = page.closest<HTMLElement>('.report-binder')!;
    const flow = page.querySelector('.report-sheet__flow')!;
    const surface = flow.querySelector('.report-sheet__selectable')!;
    const clue = surface.querySelector('.report-clue')!;
    const rightFlow = right()!.querySelector('.report-sheet__flow')!;
    const rightClue = rightFlow.querySelector('.report-clue')!;
    const paragraph = clue.closest('.report-paragraph')!;
    vi.spyOn(binder, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 300));
    vi.spyOn(page, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 300));
    vi.spyOn(right()!, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 0, 300, 300));
    vi.spyOn(flow, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 300));
    vi.spyOn(rightFlow, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 0, 300, 300));
    vi.spyOn(clue, 'getBoundingClientRect').mockReturnValue(new DOMRect(80, 40, 10, 16));
    vi.spyOn(rightClue, 'getBoundingClientRect').mockReturnValue(new DOMRect(400, 40, 10, 16));
    const touch = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
    // 이벤트 시각(jsdom timeStamp = Date.now()): 천천히 끌면 선택, 빠르게 튕기면 장 넘김.
    let now = 1000;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);

    // 글 영역 안에서 시작: 상자는 책(binder)에 그려진다.
    fireEvent.pointerDown(surface, { ...touch, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(surface, { ...touch, clientX: 180, clientY: 150 });
    expect(binder.querySelector('.report-selection-box')).toHaveStyle({ transform: 'translate(20px, 20px)', width: '160px', height: '130px' });
    expect(clue).toHaveAttribute('data-area-selected');
    expect(rightClue).not.toHaveAttribute('data-area-selected');
    fireEvent.pointerMove(surface, { ...touch, clientX: 60, clientY: 150 });
    expect(clue).not.toHaveAttribute('data-area-selected');
    now += 1000;
    fireEvent.pointerUp(surface, { ...touch, clientX: 180, clientY: 150 });
    expect(binder.querySelector('.report-selection-box')).toBeNull(); // 손을 떼면 상자도 사라진다
    expect(clue).not.toHaveAttribute('data-area-selected'); // 손을 떼면 단서가 다시 숨는다
    expect(window.getSelection()?.toString()).toBe('');
    expect(fireEvent.contextMenu(paragraph)).toBe(false);

    // 여백(글 영역 밖)에서 시작해 오른쪽 쪽까지: 두 쪽의 단서가 함께 골라지고, 장은 넘어가지 않는다.
    fireEvent.pointerDown(page, { ...touch, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(page, { ...touch, clientX: 450, clientY: 150 });
    expect(binder.querySelector('.report-selection-box')).toHaveStyle({ transform: 'translate(10px, 10px)', width: '440px', height: '140px' });
    expect(clue).toHaveAttribute('data-area-selected');
    expect(rightClue).toHaveAttribute('data-area-selected');
    now += 1000;
    fireEvent.pointerUp(page, { ...touch, clientX: 450, clientY: 150 });
    expect(left()).toBe(page);
    expect(left()).toHaveAttribute('data-page', 'day-12');

    // 쪽 밖(책 아래·오른쪽 바깥)까지 끌어도 상자는 두 쪽 영역 안에서 멈춘다.
    fireEvent.pointerDown(page, { ...touch, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(page, { ...touch, clientX: 900, clientY: 500 });
    expect(binder.querySelector('.report-selection-box')).toHaveStyle({ transform: 'translate(10px, 10px)', width: '590px', height: '290px' });
    now += 1000;
    fireEvent.pointerUp(page, { ...touch, clientX: 900, clientY: 500 });
    expect(binder.querySelector('.report-selection-box')).toBeNull();

    // 빠르게 왼쪽으로 튕기면(ebook처럼) 선택 대신 다음 장으로 넘어가고, 그리던 상자는 지워진다.
    fireEvent.pointerDown(page, { ...touch, clientX: 280, clientY: 150 });
    now += 120;
    fireEvent.pointerMove(page, { ...touch, clientX: 60, clientY: 155 });
    fireEvent.pointerUp(page, { ...touch, clientX: 60, clientY: 155 });
    expect(left()).not.toHaveAttribute('data-page', 'day-12');
    expect(document.querySelector('.report-selection-box')).toBeNull();
    clock.mockRestore();
  });

  it('선택할 글이 없는 펼침에서는 가로로 밀어 장을 넘긴다', () => {
    const sections: DocSection[] = [{ id: 'joint', title: 'record', description: '', pages: [
      { id: 'a', title: 'A', paragraphs: [] }, { id: 'b', title: 'B', paragraphs: [] },
      { id: 'c', title: 'C', paragraphs: [] }, { id: 'd', title: 'D', paragraphs: [] },
    ] }];
    render(<ReportBookViewer sections={sections} showCover={false} renderParagraph={plain} />);
    const touch = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
    fireEvent.pointerDown(left()!, { ...touch, clientX: 250, clientY: 270 });
    fireEvent.pointerUp(left()!, { ...touch, clientX: 40, clientY: 270 });
    expect(left()).toHaveAttribute('data-page', 'c');
    fireEvent.pointerDown(left()!, { ...touch, clientX: 40, clientY: 270 });
    fireEvent.pointerUp(left()!, { ...touch, clientX: 250, clientY: 270 });
    expect(left()).toHaveAttribute('data-page', 'a');
  });

  it('긴 본문도 날짜마다 한 장을 쓰고 마지막 장을 펼칠 때만 읽음을 알린다', async () => {
    const read = vi.fn();
    const longText = '한 날짜의 긴 본문. '.repeat(100);
    const sections: DocSection[] = [{ id: 'public', title: 'record', description: '', pages: [
      { id: 'day-1', title: '첫날', paragraphs: [{ id: 'long', text: longText }] },
      { id: 'day-2', title: '둘째 날', paragraphs: [{ id: 'short', text: '짧은 본문' }] },
      { id: 'day-3', title: '셋째 날', paragraphs: [] },
    ] }];
    render(<ReportBookViewer sections={sections} showCover={false} onSectionRead={read} renderParagraph={plain} />);
    expect(left()).toHaveAttribute('data-page', 'day-1');
    expect(left()!.querySelector('[data-paragraph="long"]')?.textContent).toBe(longText);
    expect(left()!.querySelectorAll('h3')).toHaveLength(1);
    expect(right()).toHaveAttribute('data-page', 'day-2');
    expect(read).not.toHaveBeenCalled();
    await userEvent.click(next());
    expect(left()).toHaveAttribute('data-page', 'day-3');
    expect(read).toHaveBeenCalledWith('public');
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('공개 기록 뒤에 잠금 장(자물쇠 + 입력칸)이 오고, 다음은 열린 마지막 장에서 멈추며 해금 뒤에만 늘어난다', async () => {
    const { rerender } = render(<DocumentDialog open doc={report('public')} />);
    await userEvent.click(next());
    expect(left()).toHaveAttribute('data-page', 'day-12');
    expect(right()).toHaveAttribute('data-page', 'day-17');
    await userEvent.click(next());
    expect(left()).toHaveAttribute('data-page', 'day-25');
    expect(right()).toHaveAttribute('data-page', 'day-27');
    await userEvent.click(next());
    expect(left()).toHaveAttribute('data-section', 'public');
    expect(right()).toHaveAttribute('data-section', 'input');
    expect(right()).toContainElement(screen.getByTestId('report-input'));
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
    expect(right()).toContainElement(screen.getByRole('img', { name: 'Hint code OPHE' }));
    expect(screen.getByRole('heading', { name: 'Planet Day 30' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
    rerender(<DocumentDialog open doc={report('private')} />);
    // 서버가 연 구역으로 넘긴다.
    expect(left()).toHaveAttribute('data-section', 'private');
    expect(screen.getByRole('heading', { name: 'Planet Day 31' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Hint code HIDE' })).toBeNull();
    await userEvent.click(next());
    expect(screen.getByRole('heading', { name: 'Planet Day 48' })).toHaveAttribute('data-hand', 'noah');
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
    await userEvent.click(previous());
    await userEvent.click(previous());
    expect(right()).toHaveAttribute('data-section', 'input');
  });

  it("initialSection 'input'은 잠금 장을 펴고 그 장을 마지막으로 알린다(doc-reveal {section:'input'})", () => {
    const visible = vi.fn();
    const { rerender } = render(<DocumentDialog open doc={report('private')} initialSection="public" onSectionVisible={visible} />);
    expect(visible).toHaveBeenLastCalledWith('public');
    rerender(<DocumentDialog open doc={report('private')} initialSection="input" onSectionVisible={visible} />);
    expect(document.querySelector('article[data-section="input"]')).not.toHaveClass('report-sheet--offstage');
    expect(visible).toHaveBeenLastCalledWith('input');
    expect(visible).toHaveBeenCalledWith('public'); // 같은 펼침의 왼쪽 장
  });

  it('잠긴 구역을 지정해도 공통 암호 장만 보이고 해금 뒤에만 구역 이름과 본문이 나타난다', () => {
    const secret: DocSection = { id: 'private', title: '비공개', side: 'back', description: '비밀 설명', locked: true,
      pages: [{ id: 'day-48', title: '제48행성일', paragraphs: [{ id: 'secret', text: '비밀 원문' }] }] };
    const view = (locked: boolean) => <ReportBookViewer sections={[{ ...secret, locked }]} initialSection="private"
      input={<input aria-label="암호" />} renderParagraph={plain} />;
    const { rerender } = render(view(true));
    expect(left()).toHaveAttribute('data-section', 'input');
    expect(document.querySelector('[data-section="private"]')).toBeNull();
    expect(screen.queryByText('비공개')).toBeNull();
    expect(screen.queryByText('비밀 원문')).toBeNull();
    expect(screen.queryByText('제48행성일')).toBeNull();
    rerender(view(false));
    expect(screen.getByRole('button', { name: '비공개' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: '제48행성일' })).toBeInTheDocument();
    expect(document.querySelector('[data-paragraph="secret"]')).toHaveTextContent('비밀 원문');
  });

  it('색인은 열린 구역만 표시하고 선택하면 그 구역으로 넘긴다', async () => {
    render(<DocumentDialog open doc={report('private')} />);
    expect(document.querySelector('[data-section="joint"]')).toBeNull();
    expect(document.querySelector('[data-section="noah-hidden"]')).toBeNull();
    expect(document.querySelector('button[data-section="public"]')).toHaveAttribute('data-reveal-on-select', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Private Research Record' }));
    expect(left()).toHaveAttribute('data-section', 'private');
    expect(screen.getByRole('button', { name: 'Private Research Record' })).toHaveAttribute('aria-current', 'page');
  });

  it('공동 연구 기록 첫 장에 머리말(공동 연구·열람 등급)을 쓰고 끝의 옮겨짐은 도장으로 표시한다', async () => {
    render(<DocumentDialog open doc={report('p2-joint')} initialSection="joint" />);
    expect(document.querySelector('article[data-section="joint"] [data-meta="Joint research"]')).toHaveTextContent('Ophelia Green, Eva Pelonor');
    expect(document.querySelector('[data-paragraph="j-moved"]')).toBeNull();
    await userEvent.click(next());
    expect(document.querySelector('[data-paragraph="j-moved"]')).toHaveAttribute('data-variant', 'moved');
  });
});

describe('보고서 낭독·입력', () => {
  it('공동 연구 낭독은 장을 넘기지 않고, 플레이어가 그 문단의 장을 펴면 알린다(같은 장이면 바로)', async () => {
    const ready = vi.fn();
    const view = (id: string | null, stage = 'p2-joint') => <DocumentDialog open doc={report(stage)} initialSection="joint" highlightId={id} onReadingReady={ready} />;
    const { rerender } = render(view(null));
    const expectLit = (id: string, page: string) => {
      const lit = document.querySelector('[data-highlight="true"]')!;
      expect(lit).toHaveAttribute('data-paragraph', id);
      expect(lit.closest('[data-page]')).toHaveAttribute('data-page', page);
      expect(ready).toHaveBeenLastCalledWith(id);
    };
    rerender(view('j33-2'));
    expectLit('j33-2', 'day-33');
    rerender(view('j41-2')); // 같은 장(33·41일)
    expectLit('j41-2', 'day-41');
    rerender(view('j45-2')); // 다음 장 — 저절로 넘기지 않는다
    expect(left()).toHaveAttribute('data-page', 'day-33');
    expect(document.querySelector('[data-paragraph="j45-2"]')).toBeNull();
    expect(ready).toHaveBeenCalledTimes(2);
    expect(next()).toHaveAttribute('data-attention', 'true');
    await userEvent.click(next());
    expectLit('j45-2', 'day-45');
    expect(ready).toHaveBeenCalledTimes(3);
    expect(document.querySelector('[data-attention="true"]')).toBeNull();
    rerender(view('j-moved')); // 같은 장(45일·옮겨짐)
    expectLit('j-moved', 'moved');
    expect(ready).toHaveBeenCalledTimes(4);
    rerender(view(null));
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    rerender(view('j41-2', 'p2-joint-locked'));
    expect(document.querySelector('[data-paragraph="j41-2"]')).toBeNull();
    expect(ready).toHaveBeenCalledTimes(4); // 신호가 잠긴 구역을 열 수는 없다.
  });

  it('노아 기록 음성이 재생 중이면 초록, 비아 낭독은 주황 톤으로 강조한다', () => {
    const { rerender } = render(<DocumentDialog open doc={report('hidden')} highlightId="nh-3" playing />);
    expect(document.querySelector('[data-paragraph="nh-3"]')).toHaveAttribute('data-tone', 'noah');
    rerender(<DocumentDialog open doc={report('hidden')} highlightId="nh-3" />);
    expect(document.querySelector('[data-paragraph="nh-3"]')).toHaveAttribute('data-tone', 'vea');
  });

  it('페이지를 넘겨도 작성 중인 암호를 유지하며(입력칸은 하나) 탐색만으로 제출하지 않는다', async () => {
    const onReportInput = vi.fn();
    render(<DocumentDialog open doc={report('private')} onReportInput={onReportInput} initialSection="input" />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Report password' }), '입력 중');
    await userEvent.click(next());
    expect(document.querySelector('[data-testid="report-input"]')!.closest('article')).toHaveClass('report-sheet--offstage');
    await userEvent.click(screen.getByRole('button', { name: 'Private Research Record' }));
    expect(screen.getByRole('heading', { name: 'Planet Day 31' })).toBeInTheDocument();
    await userEvent.click(previous());
    expect(screen.getByRole('textbox', { name: 'Report password' })).toHaveValue('입력 중');
    expect(screen.getAllByTestId('report-input')).toHaveLength(1);
    expect(onReportInput).not.toHaveBeenCalled();
  });

  it('오답이면 입력칸이 빨갛게 흔들리고("틀렸습니다."는 화면 낭독기에만), 고쳐 입력하기 전에는 다시 내지 않는다', async () => {
    const onReportInput = vi.fn(() => 'wrong' as const);
    render(<DocumentDialog open doc={report('public')} initialSection="input" onReportInput={onReportInput} />);
    const panel = screen.getByTestId('report-input');
    await userEvent.type(screen.getByLabelText('Report password'), 'HEAL{enter}');
    expect(panel).toHaveAttribute('data-status', 'wrong');
    const first = panel.getAttribute('data-shake');
    expect(screen.getByTestId('report-input-result')).toHaveTextContent('Incorrect.');
    expect(screen.getByTestId('report-input-result')).toHaveClass('np-sr-only');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(onReportInput).toHaveBeenCalledTimes(1); // 같은 답을 거듭 내지 않는다(오답음도 한 번)
    await userEvent.type(screen.getByLabelText('Report password'), 'X');
    expect(panel).not.toHaveAttribute('data-status'); // 고치면 빨간 표시가 걷힌다
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(onReportInput).toHaveBeenCalledTimes(2);
    expect(panel.getAttribute('data-shake')).not.toBe(first); // 새 오답은 다시 흔들린다
    await waitFor(() => expect(panel).not.toHaveAttribute('data-status'));
    expect(screen.getByLabelText('Report password')).toHaveValue('');
  });

  it('입력칸이 짚혔는데 잠금 장이 안 보이면 그쪽 화살표가 맥동한다', async () => {
    const { rerender } = render(<DocumentDialog open doc={report('private')} initialSection="private" attentionId="input" />);
    expect(previous()).toHaveAttribute('data-attention', 'true');
    expect(next()).not.toHaveAttribute('data-attention');
    rerender(<DocumentDialog open doc={report('private')} initialSection="input" attentionId="input" />);
    expect(previous()).not.toHaveAttribute('data-attention');
    expect(document.querySelector('.report-password-panel__form')).toHaveClass('is-attention');
  });

  it('2부에 기존 기록이 다시 열려도 1부 해금 글리치를 재생하거나 암호 입력을 막지 않는다', () => {
    const { rerender } = render(<DocumentDialog open doc={report('private')} />);
    rerender(<DocumentDialog open doc={report('p2-joint-locked')} />);
    expect(screen.queryByTestId('report-glitch')).toBeNull();
    expect(screen.getByLabelText('Report password')).not.toBeDisabled();
  });

  it('서버의 해금 확정 뒤 초록 글리치를 끝내고 숨겨진 원문을 표시하며, 다시 열 때 재생하지 않는다', () => {
    vi.useFakeTimers();
    const close = vi.fn();
    const { rerender, unmount } = render(<DocumentDialog open doc={report('public')} onClose={close} />);
    expect(screen.queryByTestId('report-glitch')).toBeNull();
    rerender(<DocumentDialog open doc={report('public-hidden')} onClose={close} />);
    expect(screen.getByTestId('report-glitch')).toHaveTextContent(/^Unlocking$/);
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeNull();
    expect(document.querySelector('[data-section="noah-hidden"]')).toBeNull();
    expect(screen.getByLabelText('Report password')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    act(() => vi.advanceTimersByTime(REPORT_GLITCH_MS - 1));
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByTestId('report-glitch')).toBeNull();
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeInTheDocument();
    expect(screen.getByLabelText('Report password')).not.toBeDisabled();
    expect(left()).toHaveAttribute('data-section', 'noah-hidden');
    unmount();
    render(<DocumentDialog open doc={report('public-hidden')} initialSection="noah-hidden" />);
    expect(screen.queryByTestId('report-glitch')).toBeNull();
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeInTheDocument();
  });

  it('글리치 도중 서버가 다시 잠그면 원문을 공개하지 않는다', () => {
    vi.useFakeTimers();
    const { rerender } = render(<DocumentDialog open doc={report('public')} />);
    rerender(<DocumentDialog open doc={report('public-hidden')} />);
    expect(screen.getByTestId('report-glitch')).toBeInTheDocument();
    rerender(<DocumentDialog open doc={report('public')} />);
    act(() => vi.advanceTimersByTime(REPORT_GLITCH_MS));
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeNull();
    expect(document.querySelector('[data-section="noah-hidden"]')).toBeNull();
  });
});
