import { roomContent } from '../game/content';

const report = roomContent('ophelia', 'p2-joint')[0].docs.find((d) => d.id === 'report')!;
const memo = (stage: string) => roomContent('noah', stage)[0].docs.find((d) => d.id === 'memo')!;
const record = roomContent('noah', 'p2-open')[0].docs.find((d) => d.id === 'record2')!;

/** UI rehearsal fixtures, never sent to RoomKit. Document text is the production content. */
export const readingScenarios = [
  { id: 'ophelia', name: '오펠리아 공동 연구', theme: 'ophelia' as const, doc: report,
    cues: [
      { id: 'j33-2', label: '33일', page: 'day-33' },
      { id: 'j41-2', label: '41일', page: 'day-41' },
      { id: 'j45-2', label: '45일', page: 'day-45' },
      { id: 'j-moved', label: '복구 실험 — 옮겨짐', page: 'moved' },
    ] },
  ...[ ['memo', '노아 일반 메모', 'open'], ['memo-early', '노아 선입력 메모', 'open-early'] ].map(([id, name, stage]) => {
    const doc = memo(stage);
    return { id, name, theme: 'noah' as const, doc, cues: doc.paragraphs!.map((p, i) => ({ id: p.id, label: `${i + 1}문단`, page: '' })) };
  }),
  { id: 'record', name: '노아 2부 기록', theme: 'noah' as const, doc: record,
    cues: record.paragraphs!.map((p, i) => ({ id: p.id, label: `${i + 1}문단`, page: '' })) },
];
