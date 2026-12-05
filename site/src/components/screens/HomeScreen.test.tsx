import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { docIcon, HomeScreen, spreadTiles, type FileItem } from './HomeScreen';

const items: FileItem[] = [
  { id: 'alex', name: '알렉스', kind: 'folder', locked: true },
  { id: 'ophelia', name: '오펠리아', kind: 'folder' },
  { id: 'memo', name: '오래된 기억.txt', kind: 'file' },
];

describe('HomeScreen', () => {
  it('항목을 모두 그리고 잠긴 항목은 잠김으로 표시한다', () => {
    render(<HomeScreen items={items} />);
    expect(screen.getByRole('button', { name: '알렉스 (locked)' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: '오펠리아' })).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('button', { name: '오래된 기억.txt' })).toBeInTheDocument();
  });

  it('잠긴 항목도 onOpen으로 알린다(안내·암호창은 GameApp이 판단)', async () => {
    const onOpen = vi.fn();
    render(<HomeScreen items={items} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: '오펠리아' }));
    expect(onOpen).toHaveBeenCalledWith(items[1]);
    await userEvent.click(screen.getByRole('button', { name: '알렉스 (locked)' }));
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onOpen).toHaveBeenLastCalledWith(items[0]);
  });

  it('선택된 항목을 표시하고 경로·키 안내를 보여 준다', () => {
    render(
      <HomeScreen items={items} selectedId="ophelia" path="/ 릴리 / 홈" keys={[{ key: 'A', label: '열기' }]} />,
    );
    expect(screen.getByRole('button', { name: '오펠리아' })).toHaveAttribute('data-selected', 'true');
    expect(screen.getByText('/ 릴리 / 홈')).toBeInTheDocument();
    expect(screen.getByText('열기')).toBeInTheDocument();
  });

  it('account를 주면 계정 헤더에 이름을 크게 표시하고 상징색을 넘긴다', () => {
    const { container } = render(<HomeScreen items={items} account={{ name: '릴리', color: '#8e24aa' }} />);
    expect(screen.getByTestId('account-head')).toHaveTextContent('릴리');
    expect(screen.getByText('Current account')).toBeInTheDocument();
    const section = container.querySelector('[data-screen="home"]') as HTMLElement;
    expect(section).toHaveAttribute('data-has-head', 'true');
    expect(section.style.getPropertyValue('--np-account')).toBe('#8e24aa');
  });

  it('account가 없으면 계정 헤더를 그리지 않는다', () => {
    render(<HomeScreen items={items} />);
    expect(screen.queryByTestId('account-head')).not.toBeInTheDocument();
  });

  it('브랜드(알렉스 NAV/COMM)·NEW 배지·2부 V를 그리고, 우측 패널(aside)은 없다', () => {
    const { container } = render(
      <HomeScreen items={[{ id: 'alex', name: '알렉스', kind: 'folder', badge: 'new' }]} account={{ name: '알렉스', color: '#e53935', label: '항법 / 통신 콘솔' }} brand={{ name: 'NAV/COMM', sub: 'NAVIGATION CONSOLE' }} vea veaSpeaking />,
    );
    expect(screen.getByText('NAV/COMM')).toBeInTheDocument();
    expect(screen.getByText('항법 / 통신 콘솔')).toBeInTheDocument();
    expect(screen.queryByTestId('tile-badge')).toBeNull(); // NEW 배지는 띄우지 않는다
    expect(screen.getByRole('button', { name: '알렉스' })).toBeInTheDocument();
    expect(screen.getByTestId('vea-badge')).toHaveAttribute('data-speaking', 'true');
    expect(container.querySelector('aside')).toBeNull();
  });

  it('파일 타일: data-doc, 안 읽은 필독 항목의 확인 필요 배지, 흐린(아직 열 수 없는) 항목도 onOpen을 부른다', async () => {
    const onOpen = vi.fn();
    const files: FileItem[] = [
      { id: 'private-memo', name: '비공개 메모', kind: 'file', unread: true },
      { id: 'results', name: '복구 실험 결과', kind: 'file', dimmed: true },
    ];
    render(<HomeScreen items={files} onOpen={onOpen} />);
    expect(screen.getAllByTestId('unread')).toHaveLength(1);
    expect(document.querySelector('[data-doc="private-memo"]')).toHaveAttribute('data-unread', 'true');
    expect(document.querySelector('[data-doc="results"]')).toHaveAttribute('data-disabled', 'true');
    await userEvent.click(screen.getByText('복구 실험 결과'));
    expect(onOpen).toHaveBeenCalledWith(files[1]);
  });

  it('인물 바탕화면(person): 헤더·경로 바 없이 큰 영문 이름·인물 장식·타일, 잠김·흐림·안 읽음·NEW·주목·선택을 표시한다', async () => {
    const onOpen = vi.fn();
    const files: FileItem[] = [
      { id: 'memo', name: '메모', kind: 'file', icon: 'memo', unread: true },
      { id: 'cube', name: '큐브 파일', kind: 'file', icon: 'cube', dimmed: true },
      { id: 'record2', name: '노아의 기록', kind: 'file', icon: 'memo', badge: 'new' },
      { id: 'security', name: '보안 파일', kind: 'file', icon: 'lock', locked: true },
    ];
    const { container } = render(<HomeScreen person="noah" items={files} onOpen={onOpen} attentionId="record2" selectedId="memo" vea account={{ name: '무시', color: '#000' }} />);
    const section = container.querySelector('[data-screen="home"]') as HTMLElement;
    expect(section).toHaveAttribute('data-person', 'noah');
    expect(section).toHaveTextContent('Noah');
    expect(screen.queryByTestId('account-head')).toBeNull(); // 인물 바탕화면에는 계정 헤더가 없다
    expect(container.querySelector('.desk-art[data-person="noah"]')).not.toBeNull();
    expect(screen.getAllByTestId('unread')).toHaveLength(1);
    expect(screen.queryByTestId('tile-badge')).toBeNull(); // NEW 배지는 띄우지 않는다
    expect(document.querySelector('[data-doc-id="record2"]')).toHaveClass('is-attention');
    expect(document.querySelector('[data-doc="memo"]')).toHaveAttribute('data-selected', 'true');
    expect(document.querySelector('[data-doc="cube"]')).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByRole('button', { name: '보안 파일 (locked)' })).toHaveAttribute('aria-disabled', 'true');
    expect(document.querySelector('[data-doc="cube"] [data-icon="cube"]')).not.toBeNull();
    expect(screen.queryByTestId('bar-ticker')).toBeNull(); // 비아 안내 띠는 없앴다
    expect(screen.getByTestId('vea-badge')).toBeInTheDocument();
    await userEvent.click(screen.getByText('큐브 파일'));
    await userEvent.click(screen.getByRole('button', { name: '보안 파일 (locked)' }));
    expect(onOpen.mock.calls.map((c) => c[0].id)).toEqual(['cube', 'security']);
  });

  it('알렉스: 바탕화면에 늘 소모량 패널(산소·식량·물, 줄마다 사람 하나)이 있다 — 파일·필독 항목이 아닌 위젯', () => {
    const files: FileItem[] = [{ id: 'comm', name: '통신 기록', kind: 'file', icon: 'document', unread: true }];
    const { rerender } = render(<HomeScreen person="alex" items={files} />);
    const panel = screen.getByTestId('usage-panel');
    expect(panel).toHaveTextContent('Usage');
    expect(panel).toHaveTextContent('Oxygen');
    expect(panel.querySelectorAll('.usage__person')).toHaveLength(3); // 줄마다 사람 하나(1인분)
    expect(panel.tagName).not.toBe('BUTTON'); // 누르는 것이 아니다
    expect(screen.getAllByTestId('unread')).toHaveLength(1); // 통신 기록만
    rerender(<HomeScreen person="alex" items={[]} />);
    expect(screen.getByTestId('usage-panel')).toBeInTheDocument();
    rerender(<HomeScreen person="noah" items={files} />);
    expect(screen.queryByTestId('usage-panel')).toBeNull();
  });

  it('docIcon: 문서 종류·id로 바탕화면 아이콘을 고른다', () => {
    expect(docIcon({ id: 'comm', kind: 'audio', docType: 'comm-log' })).toBe('messenger');
    expect(docIcon({ id: 'report', kind: 'doc', docType: 'journal' })).toBe('document');
    expect(docIcon({ id: 'memo', kind: 'audio', docType: 'letter' })).toBe('memo');
    expect(docIcon({ id: 'cube', kind: 'program' })).toBe('cube');
    expect(docIcon({ id: 'transmit', kind: 'transmit' })).toBe('device');
    expect(docIcon({ id: 'design', kind: 'doc', docType: 'letter' })).toBe('project');
    expect(docIcon({ id: 'security', kind: 'exec', lock: {} })).toBe('lock');
  });

  it('자식 요소(다이얼로그 등)를 화면 위에 겹쳐 그린다', () => {
    render(
      <HomeScreen items={items}>
        <div data-testid="overlay-child" />
      </HomeScreen>,
    );
    expect(screen.getByTestId('overlay-child')).toBeInTheDocument();
  });
});

describe('spreadTiles(좁은 화면 타일 자리)', () => {
  const box = (left: number, top: number) => ({ left, top, w: 114, h: 167 });
  it('겹치지 않으면 그대로 둔다', () => {
    const tiles = [box(300, 200), box(700, 450)];
    expect(spreadTiles(tiles, 1280, 4)).toEqual(tiles);
  });
  it('겹친 타일은 최소 간격만큼 떼고 이름·화면 밖으로 나가지 않는다', () => {
    // 노아 2부, 논리 폭 960: 메모·큐브·노아의 기록이 한데 모인다.
    const out = spreadTiles([box(411, 311), box(461, 394), { ...box(470, 232), w: 160 }], 960, 4);
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      expect(a.left - a.w / 2).toBeGreaterThanOrEqual(19);
      expect(a.left + a.w / 2).toBeLessThanOrEqual(941);
      expect(a.top - a.h / 2).toBeGreaterThanOrEqual(19);
      expect(a.top + a.h / 2 <= 547 || a.left - a.w / 2 >= 419).toBe(true); // NOAH(64~400, 566~) 피함
      for (const b of out.slice(i + 1)) {
        const apart = Math.abs(a.left - b.left) >= (a.w + b.w) / 2 + 19 || Math.abs(a.top - b.top) >= (a.h + b.h) / 2 + 19;
        expect(apart).toBe(true);
      }
    }
  });
});
