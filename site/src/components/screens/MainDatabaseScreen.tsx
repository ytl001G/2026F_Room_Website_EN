import type { ReactNode } from 'react';
import type { FileIconKind } from '../ui/DeskArt';
import { HomeScreen, type FileItem } from './HomeScreen';
import { NoSoftKeyboard } from '../ui/SoftKeyboard';

/** 메인 데이터베이스 바탕화면 항목. 홈화면의 FileItem과 같은 모양(GameApp이 같은 목록을 넘긴다). */
export interface MainDbItem {
  id: string;
  name: string;
  kind: 'folder' | 'file';
  /** 'exec'·'실행'이면 실행 파일 그림. */
  tag?: string;
  /** 잠긴 항목: 자물쇠 그림. 눌러도 onOpen은 호출된다(암호창은 GameApp이 띄운다). */
  locked?: boolean;
  /** 아이콘 모양. 없으면 id·잠김·종류로 정한다(project → 로고, 잠김 → 자물쇠, 폴더, 그 밖은 문서). */
  icon?: FileIconKind;
  accent?: string;
  /** 2부 새 항목 NEW 배지. */
  badge?: 'new';
  /** 아직 열 수 없는 항목(흐리게). 눌러도 onOpen은 호출된다. */
  dimmed?: boolean;
  /** 안 읽은 필독 항목: "확인 필요" 배지. */
  unread?: boolean;
}

export interface MainDatabaseScreenProps {
  items: MainDbItem[];
  selectedId?: string | null;
  /** 항목을 열었을 때. 잠긴 항목도 호출된다(안내창·암호창은 GameApp이 판단). */
  onOpen?: (item: MainDbItem) => void;
  /** 항목을 선택(포커스)했을 때. */
  onSelect?: (item: MainDbItem) => void;
  /** 2부: 좌상단 비아 상징(VeaBadge). */
  vea?: boolean;
  /** 비아가 말하는 중(2부 ui.lock): V 재생 펄스. */
  veaSpeaking?: boolean;
  /** fx attention {target}: 이 id의 항목(`[data-doc-id]`)에 맥동하는 테두리(`is-attention`). */
  attentionId?: string | null;
  /** 화면 위에 겹쳐 그릴 요소(다이얼로그 등). */
  children?: ReactNode;
}

/** 아이콘이 따로 없으면 id·잠김·종류로 고른다. */
const iconOf = (item: MainDbItem): FileIconKind =>
  item.icon ?? (item.id === 'project' ? 'project' : item.locked ? 'lock' : item.kind === 'folder' ? 'folder' : 'document');

/**
 * 메인 컴퓨터 홈 = 메인 데이터베이스. 다른 바탕화면(인물 바탕화면)과 같은 틀 — 검정 바탕, 큰 영문 이름(MAIN), 바탕 장식, 타일 아이콘 —
 * 이고 인물색 없이 흰색이다(HomeScreen `person="main"`). 『행성·탈출』 실행 파일 = 로고(planet 위·escape 아래), 잠긴 보안 파일 = 자물쇠.
 * 타일 속성은 홈화면과 같다: `data-doc`·`data-doc-id`, 선택(`data-selected`), 흐림(`data-disabled`), 확인 필요, NEW, `is-attention`.
 * 2부에는 좌상단 비아 상징.
 */
export function MainDatabaseScreen({ items, selectedId = null, onOpen, onSelect, vea = false, veaSpeaking = false, attentionId = null, children }: MainDatabaseScreenProps) {
  const files: FileItem[] = items.map((item) => ({ ...item, icon: iconOf(item) }));
  return (
    <HomeScreen
      person="main"
      screenId="main-db"
      items={files}
      selectedId={selectedId}
      // 콜백에는 받은 항목 그대로(아이콘을 덧붙이기 전 것)를 돌려준다.
      onOpen={onOpen && ((f) => onOpen(items.find((i) => i.id === f.id) ?? (f as MainDbItem)))}
      onSelect={onSelect && ((f) => onSelect(items.find((i) => i.id === f.id) ?? (f as MainDbItem)))}
      vea={vea}
      veaSpeaking={veaSpeaking}
      attentionId={attentionId}
    >
      {/* 메인 컴퓨터는 실물 키보드만(보안 파일 암호창도 화면 키보드 없음). 게임은 App이 호스트를 빼고, 쇼케이스는 여기서 막는다. */}
      <NoSoftKeyboard>{children}</NoSoftKeyboard>
    </HomeScreen>
  );
}
