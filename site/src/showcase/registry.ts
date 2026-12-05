import type { ComponentType } from 'react';
import {
  AloneDemo,
  BlackoutDemo,
  BootDemo,
  BootFirstDemo,
  IdentityBlurDemo,
  IdentityCheckDemo,
  LeverDemo,
  LeverFxDemo,
  LoveDemo,
  LoveLogoDemo,
  LoveSpeakDemo,
  MainDbDemo,
  MainDbPart2Demo,
  MainStandbyDemo,
  NameEntryDemo,
  NameErrorDemo,
  PowerDemo,
  ProjectIdDemo,
  RingEvaTurnDemo,
  RingIntroDemo,
  RingLockedDemo,
  RingPartialDemo,
  RingReadyDemo,
  SafeModeRingDemo,
  SignalDemo,
  VerifyDemo,
  VerifyFailDemo,
  VerifyLilyDemo,
} from './demos/screens';
import {
  NoahMemoDemo,
  ReadingDemo,
  CubeDemo,
  JournalDemo,
  SystemErrorDemo,
  SystemMessageDemo,
  TransmitDemo,
} from './demos/dialogs';
import { ReportCoverHintDemo } from './demos/reportCoverHint';
import { IconsDemo, OrbitLogoDemo, VeaOrbDemo } from './demos/components';
import {
  DeskAlexDemo,
  DeskEvaDemo,
  DeskLilyDemo,
  DeskNoahDemo,
  DeskOpheliaDemo,
  DeskPart2Demo,
  LoginAlexDemo,
  LoginEvaDemo,
  LoginLilyDemo,
  LoginNoahDemo,
  LoginOpheliaDemo,
  LoginStatesDemo,
  PaperCommDemo,
  PaperComm2Demo,
  PaperEvaDesignDemo,
  PaperEvaMemo2Demo,
  PaperEvaMemoDemo,
  PaperLilyLastDemo,
  PaperLilyMemoryDemo,
  PaperNoahMemoDemo,
  PasswordDarkDemo,
} from './demos/tablet';
import { BrainAfterDemo } from './demos/brainAfter';
import { EvaDesignLeverDemo, EndingPlanetDemo, BrainDeviceDemo, ConfessionFilmDemo, EndCardDemo, EscapeEndingDemo, EvaDocsDemo, FxPlaygroundDemo, LoginFxDemo, RenameDemo, RingFxDemo, TransmitRunDemo } from './demos/fx';
import { AlertDemo, BlurDemo, NamePromptDemo, PowerTransitionDemo, RenameBackdropDemo, SafeModeTransitionDemo, VeaHoldDemo } from './demos/playtest';

export type Group = '공통' | '릴리 (메인 컴퓨터)' | '알렉스' | '연출' | '컴포넌트';
export type Frame = 'landscape' | 'portrait';

export interface ScreenEntry {
  id: string;
  title: string;
  group: Group;
  frame: Frame;
  /** 데모 컴포넌트. 없으면 미구현 플레이스홀더를 표시한다. */
  demo?: ComponentType;
}

export interface DialogEntry {
  id: string;
  title: string;
  group: Group;
  /** 데모 컴포넌트. 열림/닫힘은 데모가 스스로 관리한다. */
  demo?: ComponentType;
}

export interface ComponentEntry {
  id: string;
  title: string;
  group: Group;
  demo: ComponentType;
}

const L: Frame = 'landscape';

export const SCREENS: ScreenEntry[] = [
  // 태블릿 공통(tablet.pdf). 주소 끝에 &w=960 ~ &w=1560을 붙이면 그 논리 폭으로 본다.
  { id: 't-login-alex', title: '태블릿 로그인 — 알렉스', group: '공통', frame: L, demo: LoginAlexDemo },
  { id: 't-login-ophelia', title: '태블릿 로그인 — 오펠리아', group: '공통', frame: L, demo: LoginOpheliaDemo },
  { id: 't-login-noah', title: '태블릿 로그인 — 노아 (두 줄 칸)', group: '공통', frame: L, demo: LoginNoahDemo },
  { id: 't-login-eva', title: '태블릿 로그인 — 에바', group: '공통', frame: L, demo: LoginEvaDemo },
  { id: 't-login-lily', title: '태블릿 로그인 — 릴리의 컴퓨터 (글자판 · LILY 칸 누르면 글자 원판)', group: '공통', frame: L, demo: LoginLilyDemo },
  { id: 't-login-states', title: '태블릿 로그인 — 상태 모음 (차례 아님·추가 잠금·로그인 버튼·2부)', group: '공통', frame: L, demo: LoginStatesDemo },
  { id: 't-desk-alex', title: '바탕화면 — 알렉스 (소모량 패널)', group: '공통', frame: L, demo: DeskAlexDemo },
  { id: 't-desk-ophelia', title: '바탕화면 — 오펠리아', group: '공통', frame: L, demo: DeskOpheliaDemo },
  { id: 't-desk-noah', title: '바탕화면 — 노아', group: '공통', frame: L, demo: DeskNoahDemo },
  { id: 't-desk-eva', title: '바탕화면 — 에바', group: '공통', frame: L, demo: DeskEvaDemo },
  { id: 't-desk-lily', title: '바탕화면 — 릴리의 컴퓨터', group: '공통', frame: L, demo: DeskLilyDemo },
  { id: 't-desk-p2', title: '바탕화면 — 2부 (NEW·V)', group: '공통', frame: L, demo: DeskPart2Demo },
  { id: 'boot-first', title: '부팅 — 첫 부팅', group: '공통', frame: L, demo: BootFirstDemo },
  { id: 'boot', title: '부팅 — 2부 재부팅', group: '공통', frame: L, demo: BootDemo },
  { id: 'idle', title: '전원 화면 — 로고 대기', group: '공통', frame: L, demo: PowerDemo },
  { id: 'blackout', title: '전원 화면 — 암전', group: '공통', frame: L, demo: BlackoutDemo },
  { id: 'main-standby', title: '메인 컴퓨터 전원 대기', group: '릴리 (메인 컴퓨터)', frame: L, demo: MainStandbyDemo },
  { id: 'main-ring', title: '안전 모드 링 — 노아 추가 잠금', group: '릴리 (메인 컴퓨터)', frame: L, demo: SafeModeRingDemo },
  { id: 'main-ring-locked', title: '안전 모드 링 — 모두 묶임', group: '릴리 (메인 컴퓨터)', frame: L, demo: RingLockedDemo },
  { id: 'main-ring-intro', title: '안전 모드 링 — 진입 연출 (누르면 다시)', group: '릴리 (메인 컴퓨터)', frame: L, demo: RingIntroDemo },
  { id: 'main-ring-partial', title: '안전 모드 링 — 알렉스 승인 · 오펠리아 기록 확인 중', group: '릴리 (메인 컴퓨터)', frame: L, demo: RingPartialDemo },
  { id: 'main-ring-eva', title: '안전 모드 링 — 세 명 승인 · 에바 차례', group: '릴리 (메인 컴퓨터)', frame: L, demo: RingEvaTurnDemo },
  { id: 'main-ring-ready', title: '안전 모드 링 — 모두 승인 (db-ready)', group: '릴리 (메인 컴퓨터)', frame: L, demo: RingReadyDemo },
  { id: 'main-db', title: '메인 데이터베이스', group: '릴리 (메인 컴퓨터)', frame: L, demo: MainDbDemo },
  { id: 'main-db-p2', title: '메인 데이터베이스 — 2부 (NEW·주목·안내 띠·V)', group: '릴리 (메인 컴퓨터)', frame: L, demo: MainDbPart2Demo },
  { id: 'lily-name', title: '이름 입력', group: '릴리 (메인 컴퓨터)', frame: L, demo: NameEntryDemo },
  { id: 'lily-name-error', title: '이름 입력 — 등록되지 않은 이름', group: '릴리 (메인 컴퓨터)', frame: L, demo: NameErrorDemo },
  { id: 'lily-verify-lily', title: '본인 확인 — 릴리', group: '릴리 (메인 컴퓨터)', frame: L, demo: VerifyLilyDemo },
  { id: 'lily-verify-failed', title: '본인 확인 — 실패 (2초 뒤)', group: '릴리 (메인 컴퓨터)', frame: L, demo: VerifyFailDemo },
  { id: 'lily-verify', title: '본인 확인 — 에바 (다섯 색 칸)', group: '릴리 (메인 컴퓨터)', frame: L, demo: VerifyDemo },
  { id: 'lily-project-id', title: '행성·탈출 신원 확인', group: '릴리 (메인 컴퓨터)', frame: L, demo: ProjectIdDemo },
  { id: 'lily-identity-check', title: '신원 확인 — 다른 이름 (알렉스: 저절로 X)', group: '릴리 (메인 컴퓨터)', frame: L, demo: IdentityCheckDemo },
  { id: 'lily-identity-blur', title: '신원 확인 — 다른 이름 (오펠리아: 흐려짐)', group: '릴리 (메인 컴퓨터)', frame: L, demo: IdentityBlurDemo },
  { id: 'lily-alone', title: 'ALONE 입력', group: '릴리 (메인 컴퓨터)', frame: L, demo: AloneDemo },
  { id: 'lily-love', title: 'ALONE 입력 — LOVE 모드 (클라이맥스)', group: '릴리 (메인 컴퓨터)', frame: L, demo: LoveDemo },
  { id: 'lily-love-logo', title: 'ALONE 입력 — LOVE 모드: 비아 로고 V (임시 미리보기)', group: '릴리 (메인 컴퓨터)', frame: L, demo: LoveLogoDemo },
  { id: 'lily-love-speak', title: 'ALONE 입력 — 대사 치는 인물의 글자 흔들림 (임시 미리보기)', group: '릴리 (메인 컴퓨터)', frame: L, demo: LoveSpeakDemo },
  { id: 'lily-lever', title: '레버 안내 (수동활성 = 끌어 움직이는 레버)', group: '릴리 (메인 컴퓨터)', frame: L, demo: LeverDemo },
  { id: 'lily-lever-fx', title: '레버 대기 연출 (freeze·주황 V·메모·도면·심장박동)', group: '릴리 (메인 컴퓨터)', frame: L, demo: LeverFxDemo },
  { id: 'lily-signal', title: '행성 엔딩 — 구조 신호 송출', group: '릴리 (메인 컴퓨터)', frame: L, demo: SignalDemo },
  { id: 'fx-playground', title: '공통 연출 — 모음 (글리치·멈춤·주황 V·플래시·페이드·암전·심장박동)', group: '연출', frame: L, demo: FxPlaygroundDemo },
  { id: 'fx-vea-orb', title: '비아 상징 — 말할 때 햇살 파형 (좌상단)', group: '연출', frame: L, demo: VeaOrbDemo },
  { id: 'fx-vea-hold', title: '비아 등장 — 대사 내내 남는 V', group: '연출', frame: L, demo: VeaHoldDemo },
  { id: 'fx-power', title: '전원 — 대기·꺼짐 전환', group: '연출', frame: L, demo: PowerTransitionDemo },
  { id: 'fx-blur', title: '문서 창 — 뒤 화면 흐림', group: '연출', frame: L, demo: BlurDemo },
  { id: 'fx-name-prompt', title: '이름 입력 — 안내 음성 뒤 칸 등장', group: '연출', frame: L, demo: NamePromptDemo },
  { id: 'fx-login', title: '로그인 — 잠금 해제·WELCOME BACK·차례 아님', group: '연출', frame: L, demo: LoginFxDemo },
  { id: 'fx-alert', title: '본인 확인 — 실패 경고 (ACCESS DENIED)', group: '연출', frame: L, demo: AlertDemo },
  { id: 'fx-safemode', title: '본인 확인 — 경고 뒤 안전 모드 전환', group: '연출', frame: L, demo: SafeModeTransitionDemo },
  { id: 'fx-ring', title: '안전 모드 링 — 진입·승인·추가 잠금·사슬 해제·2부', group: '연출', frame: L, demo: RingFxDemo },
  { id: 'fx-eva-docs', title: '에바 문서 — 1부 (메모·설계·흥미로운 생각)', group: '연출', frame: L, demo: EvaDocsDemo },
  { id: 'fx-brain-device', title: '에바 문서 — 2부 뇌파 장치 (바인더)', group: '연출', frame: L, demo: BrainDeviceDemo },
  { id: 'fx-eva-design-lever', title: '에바 『탈출』 설계 — 레버 그림·링·엔딩 설계도', group: '연출', frame: L, demo: EvaDesignLeverDemo },
  { id: 'fx-ending-planet', title: '엔딩 레버 대기 — 네 방의 USER 카드(액자·3D 행성·이름)', group: '연출', frame: L, demo: EndingPlanetDemo },
  { id: 'fx-brain-after', title: '에바 뇌파 장치 — 전송 뒤 다시 열기', group: '연출', frame: L, demo: BrainAfterDemo },
  { id: 'fx-transmit', title: '뇌파 전송 — 에바 (문제 13)', group: '연출', frame: L, demo: TransmitRunDemo },
  { id: 'fx-rename', title: '이름 치환 — 릴리 (문제 14)', group: '연출', frame: L, demo: RenameDemo },
  { id: 'fx-confession-film', title: '릴리의 고백 영상 — 옛 필름 슬라이드', group: '연출', frame: L, demo: ConfessionFilmDemo },
  { id: 'fx-rename-bg', title: '이름 치환 — 몽타주 바탕', group: '연출', frame: L, demo: RenameBackdropDemo },
  { id: 'fx-escape', title: '엔딩 — 탈출 (셧다운·암전·심장박동)', group: '연출', frame: L, demo: EscapeEndingDemo },
  { id: 'fx-end-card', title: '엔딩 — 끝 카드·다시 시도·기록 화면 (임시 미리보기)', group: '연출', frame: L, demo: EndCardDemo },
];

export const DIALOGS: DialogEntry[] = [
  { id: 'transmit', title: '뇌파 전송 — 에바', group: '공통', demo: TransmitDemo },
  { id: 'noah-memo', title: '노아 태블릿 — 메모·추가 잠금', group: '공통', demo: NoahMemoDemo },
  { id: 'noah-cube', title: '노아 태블릿 — 큐브 프로그램', group: '공통', demo: CubeDemo },
  { id: 'reading-sync', title: '낭독 — 오펠리아·노아 (이동·강조)', group: '공통', demo: ReadingDemo },
  { id: 'system-info', title: '시스템 메시지 — 일반', group: '공통', demo: SystemMessageDemo },
  { id: 'system-error', title: '시스템 메시지 — 오류', group: '공통', demo: SystemErrorDemo },
  { id: 'doc-journal', title: '보고서 바인더 — 오펠리아 (표지·펼침·잠금 장·화면 폭)', group: '공통', demo: JournalDemo },
  { id: 'doc-journal-cover-hint', title: '보고서 바인더 — 표지 드래그 유도 (임시 미리보기)', group: '공통', demo: ReportCoverHintDemo },
  { id: 't-pop-noah-memo', title: '태블릿 문서 창 — 노아 메모', group: '공통', demo: PaperNoahMemoDemo },
  { id: 't-pop-eva-memo', title: '태블릿 문서 창 — 에바의 메모', group: '공통', demo: PaperEvaMemoDemo },
  { id: 't-pop-eva-memo2', title: '태블릿 문서 창 — 흥미로운 생각', group: '공통', demo: PaperEvaMemo2Demo },
  { id: 't-pop-eva-design', title: '태블릿 문서 창 — 『탈출』 프로젝트 설계', group: '공통', demo: PaperEvaDesignDemo },
  { id: 't-pop-lily-memory', title: '태블릿 문서 창 — 오래된 기억', group: '공통', demo: PaperLilyMemoryDemo },
  { id: 't-pop-lily-last', title: '태블릿 문서 창 — 마지막 기록', group: '공통', demo: PaperLilyLastDemo },
  { id: 't-pop-comm', title: '태블릿 문서 창 — 통신 기록 (2부 잠금 줄)', group: '공통', demo: PaperCommDemo },
  { id: 't-pop-comm2', title: '태블릿 문서 창 — 통신 기록 (복구 뒤 · 제26행성일)', group: '공통', demo: PaperComm2Demo },
  { id: 't-password', title: '암호 입력 — 어두운 판 (잠금 줄·보안 파일)', group: '공통', demo: PasswordDarkDemo },
];

export const COMPONENTS: ComponentEntry[] = [
  { id: 'orbit-logo', title: '로고 — 원본 · 3D로 도는 판 (turn / swing)', group: '컴포넌트', demo: OrbitLogoDemo },
  { id: 'icons', title: '아이콘 (잠김, 비공개, 파일 등)', group: '컴포넌트', demo: IconsDemo },
];

export const GROUPS: Group[] = ['공통', '릴리 (메인 컴퓨터)', '알렉스', '연출', '컴포넌트'];
