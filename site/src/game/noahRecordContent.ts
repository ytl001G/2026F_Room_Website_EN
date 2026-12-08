import type { Paragraph } from './content';

/** 노아의 기록(2부, 음성 문서): docs/final_scenario.md의 다섯 문단 = n2-1…n2-5(lines.md 12-13…12-23을 문단으로 묶은 것). 2026-11-10 대조. */
export const noahRecordParagraphs: Paragraph[] = [
  {
    id: 'n2-1',
    text: "There was a time I looked up at that sky and thought about going back. I wanted to see a blue sky again, just once. But it's all over now. We will die miserably here.",
    runs: [
      { text: "There was a time I looked up at that sky and thought about going back. I wanted to see a blue sky again, just once. But it's all over now. " },
      { text: 'We will die miserably here.', bold: true },
    ],
  },
  { id: 'n2-2', text: 'There is only one possibility left.' },
  {
    id: 'n2-3',
    text: 'What I will give you is a blessing. The blessing of escaping endless pain. Better to choose certain peace than to lean on an uncertain future and collapse in the end.',
    runs: [
      { text: 'What I will give you is a blessing', bold: true }, { text: '. ' },
      { text: 'The blessing of escaping endless pain', bold: true }, { text: '. ' },
      { text: 'Better to choose certain peace than to lean on an uncertain future and collapse in the end.', bold: true },
    ],
  },
  {
    id: 'n2-4',
    text: "So first I dumped all the fuel in Eva's stupid device. As long as there's hope to cling to, people suffer to the very end.",
    runs: [
      { text: 'So first I ' }, { text: 'dumped all', bold: true },
      { text: " the fuel in Eva's stupid device. As long as there's hope to cling to, people suffer to the very end." },
    ],
  },
  { id: 'n2-5', text: 'Now, when the device is activated, something interesting will happen.' },
];
