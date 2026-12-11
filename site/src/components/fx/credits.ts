/**
 * 엔딩 크레딧(2026-11-16 — 사용자가 준 명단 그대로). 행성 엔딩(진엔딩)이 끝나면 끝 카드 앞에 올라간다(EndCard `credits`).
 * 순서·이름은 받은 그대로 둔다. 녹음은 [맡은 인물, 이름, 인물색] — 인물색은 tokens.css의 인물 대표색(정부는 자막 sp-gov 회색).
 */
export interface CreditSection {
  role: string;
  /** 이름 줄(여럿이면 가운데 정렬로 줄바꿈). */
  names?: string[];
  /** 녹음: 맡은 인물 — 이름. */
  cast?: [part: string, name: string, color: string][];
  /** 이 묶음 하나가 화면 한 장을 통째로 차지한다(위아래 묶음이 같이 보이지 않는다 — fx.css data-page). */
  page?: boolean;
  /** 묶음 뒤에 흐리게 까는 그림(page 묶음에서만) — 'lever': 링이 끼워진 최종 제어 레버(LeverRig). */
  art?: 'lever';
}

export const CREDITS: CreditSection[] = [
  { role: 'Project Lead', names: ['홍은기'] },
  { role: 'Direction', names: ['홍은기', '이윤태'] },
  { role: 'Design', names: ['박재은', '홍은기', '김서현', '김두현', '이효주', '이윤태', '윤예준', '김서연', '고하준', '서민준', '최유주', '김민재'] },
  {
    role: 'Voice Cast',
    cast: [
      ['Government', '홍은기', '#8d9295'],
      ['Alex', '김두현', 'var(--c-alex)'],
      ['Ophelia', '김채현', 'var(--c-ophelia)'],
      ['Noah', '정은후', 'var(--c-noah)'],
      ['Eva', '이효주', 'var(--c-eva)'],
      ['Lily', '김서현', 'var(--c-lily)'],
      ['Vea', '조예린', 'var(--c-vea)'],
    ],
  },
  { role: 'Development', names: ['박찬혁', '홍은기', '이윤태', '이현민', '김호현', '김현준', '이서준', '김주원'] },
  { role: 'Story', names: ['홍은기'] },
  { role: 'Puzzle Design', names: ['PUPLE members'] },
  { role: 'Booklet', names: ['홍은기', '박재은', '서민준'] },
  {
    role: 'NPC Lead',
    names: ['홍은기', '고하준', '김주원', '박재은', '박찬혁', '송종혁', '오유찬', '이명재', '이승민', '이웅진', '이윤태', '이현민', '임재민', '정노아', '정민호', '조휘원', '한건우'],
  },
  {
    role: 'NPC',
    names: [
      '강민규', '고하준', '김광현', '김기양', '김단우', '김두현', '김민재', '김서연', '김주원', '김호현', '박재원', '박재은',
      '박찬혁', '서민준', '서인혁', '송종혁', '안윤후', '오유찬', '윤예준', '이명재', '이서준', '이승민', '이웅진', '이윤태',
      '이정엽', '이현민', '이효주', '임재민', '정노아', '정민호', '정석현', '조휘원', '최유주', '김태규', '한건우', '김현준',
    ],
  },
  { role: 'Lever', names: ['윤예준'], page: true, art: 'lever' }, // 2026-11-18: 화면 한 장 전체, 뒤에 레버 그림
  { role: 'Lever', names: ['윤예준'], page: true, art: 'lever' }, // 2026-11-18: 같은 장을 한 번 더 — 윤예준이 두 번 나온다
];
