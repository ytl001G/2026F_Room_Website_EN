import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { roomContent } from '../../game/content';
import { noahRecordParagraphs } from '../../game/noahRecordContent';
import { DocumentDialog } from './DocumentDialog';

describe('Noah part two original record', () => {
  it('exposes no document before the server unlock, and renders five exact paragraphs with specified bold spans', () => {
    for (const stage of ['open', 'extra-cleared', 'early-done', 'p2-locked']) {
      expect(roomContent('noah', stage)[0].docs.find((d) => d.id === 'record2')).toBeUndefined();
    }
    const record = roomContent('noah', 'p2-open')[0].docs.find((d) => d.id === 'record2')!;
    const close = vi.fn();
    const { unmount } = render(<DocumentDialog open doc={record} onClose={close} />);
    const paragraphs = Array.from(document.querySelectorAll('[data-paragraph]'));
    expect(paragraphs.map((p) => p.getAttribute('data-paragraph'))).toEqual(['n2-1', 'n2-2', 'n2-3', 'n2-4', 'n2-5']);
    expect(paragraphs.map((p) => p.textContent)).toEqual(noahRecordParagraphs.map((p) => p.text));
    expect(Array.from(document.querySelectorAll('.noah-record__paragraphs strong')).map((p) => p.textContent)).toEqual([
      'We will die miserably here.', 'What I will give you is a blessing', 'The blessing of escaping endless pain',
      'Better to choose certain peace than to lean on an uncertain future and collapse in the end.', 'dumped all',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledOnce();
    unmount();
    render(<DocumentDialog open doc={roomContent('noah', 'p2-done')[0].docs.find((d) => d.id === 'record2')!} />);
    expect(screen.getByText('There is only one possibility left.')).toBeInTheDocument();
  });
});
