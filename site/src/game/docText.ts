/**
 * 문서 본문. 원문 우선순위: docs/lines.md > docs/final_scenario.md > 디자인 PDF(tablet.pdf). content.ts의 문서는 메타 정보만 가지므로,
 * 연출이 필요한 문서(에바 문서·릴리 문서·‘뇌파 장치’ 파일·이름 치환 몽타주)의 실제 문장을 여기 둔다. 문서 뷰어는 이 본문이 있으면 이것을 그린다.
 *
 * 표기: `**굵게**`, `__흥미로운 단어__`(다섯 색 밑줄 — 굵게와 겹쳐 쓸 수 없다). 인물 이름은 자동으로 찾아 색을 입히고 이름 치환을 적용한다(rename.ts).
 * 문단 안의 줄바꿈(`\n`)은 `.mn-text`(white-space: pre-line)에서 그대로 줄이 바뀐다.
 *
 * 문단 id(서버 read-highlight의 id와 같아야 한다):
 * - 에바의 메모 `em-1…em-9` — final_scenario의 9문단(= lines.md 6-02…6-17을 문단으로 묶은 것). 8번째가 굵은 핵심 문장, 9번째가 "근데 만약 이게 실패하면?".
 * - 『탈출』 프로젝트 설계 `ds-1…ds-3`, 흥미로운 생각 `m2-1…m2-2`, 오래된 기억 `mem-1…mem-4` + `mem-sign`.
 * - 마지막 기록 `lr-1…lr-5` + `lr-sign` — final_scenario 본문에서 빈 줄로 나뉜 문단 순서(서명 제외). 문단 안의 문장은 줄바꿈으로 나뉜다.
 * - ‘뇌파 장치’ 파일(에바 2부, BrainDeviceFile): 복구 실험 결과 `er-1…er-3`(제46행성일의 세 문장 줄), 비공개 메모 `pm-1…pm-3`.
 *   content.ts가 이 id들을 `transmit` 문서의 문단으로 싣는다(서버 read-highlight 대조).
 */
import type { DocItem } from './content';

export interface TextPara {
  id: string;
  text: string;
  /** 문단 앞 소제목(제46행성일 등). */
  heading?: string;
  /** 서명 줄(오른쪽 정렬). */
  sign?: boolean;
}

export interface DocText {
  paragraphs: TextPara[];
  /** 본문 글자색(인물색 등). */
  color?: string;
  /** 본문에 나오는 인물 이름을 늘 인물색으로 칠한다(마지막 기록). 아니면 이름 치환 뒤에만 칠한다. */
  colorNames?: boolean;
  /** 첨부 그림. */
  art?: 'lever-ring';
  /** 레버에 링이 끼워진 뒤(뇌파 전송 뒤)에만 본문 끝에 한 줄 띄고 붙는 문단. */
  fittedNote?: TextPara;
  /** 엔딩 설계도(DocItem.ark)에서만 그림 아래 오른쪽 끝에 붙는 문단 — 맨 위 「프로젝트 『탈출』」의 짝(2026-11-16). */
  endNote?: TextPara;
  /** 머리말(제목·작성 등). */
  meta?: { label: string; value: string }[];
}

const P = (prefix: string, lines: string[]): TextPara[] => lines.map((text, i) => ({ id: `${prefix}-${i + 1}`, text }));

/** 에바의 메모 제목 — 같은 id('memo')인 노아 메모와 구별하는 열쇠(docTextOf)라 content.ts와 한 상수를 쓴다. */
export const EVA_MEMO_TITLE = "Eva's Memo";

/** 에바의 메모(1부, 음성 9문단). */
export const EVA_MEMO_TEXT: DocText = {
  color: 'var(--c-eva-memo)',
  paragraphs: P('em', [
    "A few days ago, I snuck into the captain's study. I was going to sneak up behind him and scare him…",
    'When I tiptoed up to him, the captain was doing something with a grim look on his face. This is Alpha, this is Alpha… He kept typing the same message, one that was never going to get a reply.',
    'After the captain told me the whole story, I thought,',
    "we can't just stay like this.",
    "Ever since, all I've thought about is how to get out of here, and I finally found a way.",
    "**There's enough fuel left to send exactly one person back to Earth. I'm going to use it to get back to Earth first and help the others come home too. I named the project ESCAPE.**",
    "Hmm… better keep quiet for now, right? Nobody knows about this yet… I'll tell them once it's finished.",
    "**I'm going to put Project ESCAPE on the main computer.** So that anyone can use it, even if something happens to me.",
    'But what if this fails? I should make one more plan just in case. Ugh, so busy…',
  ]),
};

const DESIGN: DocText = {
  paragraphs: P('ds', ['**Project ESCAPE**', 'Transfer the remaining fuel to the escape pod.', '**Insert the lever into the mount beside the main computer and pull it down**, and the escape pod ignites and separates from the ship.']),
  art: 'lever-ring',
  fittedNote: { id: 'ds-4', text: 'And...' },
  endNote: { id: 'ds-5', text: '**Project PLANET**' },
};

const MEMO2: DocText = {
  color: 'var(--c-eva-memo)',
  paragraphs: P('m2', ["I realized that if you combine the team members' names just right, you get an __interesting word__. Curious.", 'Hmm, but what would I use it for?']),
};

/** 알렉스의 메모(1부 추가 설명 — 통신 기록을 읽은 뒤 열린다). 문단 am-1…am-4. */
export const ALEX_MEMO_TEXT: DocText = {
  paragraphs: P('am', [
    'No supply ship has come since comms went down. The government must have abandoned us.',
    "Discarded once we'd served our purpose. Is this how the lab mice in Ophelia's report felt? It's a miserable feeling.",
    "After much thought, I decided not to tell the team. It's enough that I carry this alone.",
    "When the supplies run out, I'll have to tell them the truth…",
  ]),
};

export const MEMORY_TEXT: DocText = {
  paragraphs: [
    ...P('mem', ['Eva keeps bringing up her childhood lately.', "She says she can't quite remember, then asks the same thing again a few days later.", '**...I remember, though.**', "These days I don't know how much I should tell her."]),
    { id: 'mem-sign', text: '— Lily', sign: true },
  ],
};

/**
 * 마지막 기록(릴리의 컴퓨터, 에바의 음성). 오펠리아·릴리·노아 이름은 늘 인물색.
 * 다섯 문단(lr-1…lr-5): final_scenario 본문의 빈 줄 구분 그대로. 문단 안의 문장은 줄바꿈으로 나뉜다(lines.md 7-03…7-24와 같은 문장).
 */
export const LAST_RECORD_TEXT: DocText = {
  colorNames: true,
  paragraphs: [
    ...P('lr', [
      [
        'Oh, this is bad.',
        "I barely got away, and I'm writing this on Lily's computer.",
        'On the day I was supposed to do research with Ophelia, I went to the lab and found her collapsed on the floor.',
        'Before the shock could even sink in, someone hiding behind me hit me over the head.',
        'When I came to, Lily and I were both tied up in the lab.',
      ].join('\n'),
      [
        'Noah was furious, saying he\'d "caught the traitor who tried to run away alone". He seems to have completely misread my plan.',
        "Then he kept repeating the same thing like a madman. “You won't make it back with that plan.”",
        "I don't know how long it was before Noah said a purge was needed and started injecting us with a near-lethal dose of Xeon.",
      ].join('\n'),
      [
        'My head went hazy, and just before I passed out, Lily whispered to me.',
        'There was a lab scalpel on the floor right next to my hand.',
        'While Noah was busy ranting to himself, I cut the rope with the scalpel, but I got caught trying to free Lily too.',
        "Noah lunged at me, but I shook him off and ran, and I ended up here, in Lily's room.",
      ].join('\n'),
      [
        "Strangely, Noah didn't chase me any further. But I keep hearing his voice. As if he's talking right next to me.",
        "“You won't make it back with that plan.”",
        'Hah… what does that mean?',
      ].join('\n'),
      [
        "I can feel the Xeon spreading through my veins. My body won't listen. I can't take a single step.",
        "Hmm… I might just die like this. If I'm lucky, maybe I'll only lose my memory.",
        "Well, I guess I'll wish myself luck.",
      ].join('\n'),
    ]),
    { id: 'lr-sign', text: '— Eva', sign: true },
  ],
};

/** 2부 ‘뇌파 장치’ 파일 — 복구 실험 결과(왼쪽 장 위). 비아가 er-1·er-2를 짚은 뒤 "사람한테는 아직 안 해 봤다네"(er-3). */
export const RESULTS_TEXT: DocText = {
  meta: [
    { label: 'Title', value: 'Recovery Experiment on Xeon-Induced Brain-Dead Neural Networks — Results' },
    { label: 'Author', value: 'Ophelia Green, Eva Pelonor' },
  ],
  paragraphs: [
    { id: 'er-1', heading: 'Planet Day 46', text: 'Brainwave stimulation was applied to mice whose brain activity had been stopped by Xeon, reawakening the neural structures that remained.' },
    { id: 'er-2', text: 'In the multiple-personality mouse too, the mind of the stopped personality returned, and the other personality stayed intact.' },
    { id: 'er-3', text: 'It has not yet been tested on humans. Still, we are building a Brainwave Device first, in case of emergency.' },
  ],
};

/** 2부 ‘뇌파 장치’ 파일 — 에바의 비공개 메모 「나는 누구지?」(왼쪽 장 아래, 파랑). 비아가 짚는 문장 "혹시 우리가 정말 한 사람인 걸까?"는 pm-3. */
export const PRIVATE_MEMO_TEXT: DocText = {
  color: 'var(--c-eva)',
  paragraphs: P('pm', [
    'I can\'t stop thinking about that mouse with multiple personalities... Different memories, all inside one mouse.',
    'It reminds me of what the government told me. Only one person was sent. I thought it was a lie at first, but when I looked into it, a lot of things were off. Food and water have been logged as single portions from the very start, and all five spacesuits are the same size.',
    'Could we really be one person? Alex, Lily, Ophelia, Noah… and me.',
  ]),
};

/**
 * 이름 치환 몽타주(fx rename-all-records)에 스쳐 가는 기록 발췌(모두 각 기록의 원문 문장).
 * 순서: 오래된 기억 → 보고서 → 노아의 기록 → 에바의 메모. (통신 기록은 화자 이름을 쓰지 않아 넣지 않는다)
 */
/** tint: 창 테두리·제목선 색(기록을 쓴 사람). slow: 이름을 하나씩 FX_MS.montageSlowName씩 걸려 바꾼다(마지막 장). */
export const MONTAGE_CARDS: { title: string; tint: string; color?: string; lines: string[]; slow?: boolean }[] = [
  { title: 'Old Memories', tint: 'var(--c-lily)', lines: ['Eva keeps bringing up her childhood lately.', '...I remember, though.', '— Lily'] },
  { title: 'Xeon Research Report', tint: 'var(--c-ophelia)', lines: ['I passed the results on to Alex.', 'I thought it was an outside intrusion, but Lily checked and found no trace of outside access.', 'Author: Ophelia Green, Eva Pelonor'] },
  { title: "Noah's Record", tint: 'var(--c-noah)', color: 'var(--c-noah)', lines: ['Alex and Eva were hiding something.', "So first I dumped all the fuel in Eva's stupid device."] },
  { title: EVA_MEMO_TITLE, tint: 'var(--c-eva)', color: 'var(--c-eva)', slow: true, lines: ["I'm going to put Project ESCAPE on the main computer.", 'Could we really be one person? Alex, Lily, Ophelia, Noah… and me.'] },
];

/** 문서에 맞는 본문. 같은 id('memo')가 노아·에바에 다 있으므로 제목으로 구분한다. */
export function docTextOf(doc: Pick<DocItem, 'id' | 'title'>): DocText | null {
  switch (doc.id) {
    case 'memo':
      return doc.title === EVA_MEMO_TITLE ? EVA_MEMO_TEXT : null;
    case 'design':
      return DESIGN;
    case 'memo2':
      return MEMO2;
    case 'memory':
      return MEMORY_TEXT;
    case 'alex-memo':
      return ALEX_MEMO_TEXT;
    case 'last-record':
      return LAST_RECORD_TEXT;
    default:
      return null;
  }
}
