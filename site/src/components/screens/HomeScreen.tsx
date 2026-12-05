import { useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArkNoahContext, ArkWord, useArkFlicker } from "../ui/ArkWord";
import { playSfx } from '../ui/sfx';
import { PERSON_NAME, type Person } from "../../game/types";
import { DeskArt, FileIcon, PERSON_LATIN, type DeskPerson, type FileIconKind } from "../ui/DeskArt";
import { UsagePanel } from "../ui/UsagePanel";
import { VeaBadge } from "../ui/VeaBadge";
import { HintCodeSlot } from '../ui/HintCode';

/** 홈화면에 표시할 항목. */
export interface FileItem {
  id: string;
  name: string;
  kind: "folder" | "file";
  /** 아이콘 좌상단 태그 글자. 기본값은 폴더 D, 파일 F. (인물 바탕화면에서는 쓰지 않는다.) */
  tag?: string;
  /** 인물 바탕화면의 아이콘 모양(docIcon). 없으면 폴더/문서. */
  icon?: FileIconKind;
  /** 엔딩 설계도(2026-11-16): 이름의 「탈출」이 가끔(노아가 말하는 동안은 내내) 초록 「노아의 방주」로 지직이고, 그동안 아이콘은 지구 없이 초록. */
  ark?: boolean;
  /** 잠긴 항목은 열 수 없고 자물쇠가 표시된다. */
  locked?: boolean;
  /** 암호를 넣으면 열 수 있는 잠금(실행 파일): 자물쇠는 보이지만 아이콘을 흐리게 하지 않는다. */
  openable?: boolean;
  /** 아이콘 아래 강조선 색. 인물 대표색 등. */
  accent?: string;
  /** 2부 새 항목 NEW 배지(C7). */
  badge?: "new";
  /** 아직 열 수 없는 항목(흐리게). 눌러도 onOpen은 호출된다(안내는 GameApp이 띄운다). */
  dimmed?: boolean;
  /** 안 읽은 필독 항목: 이름 강조 + "확인 필요" 배지(인물 바탕화면은 점). */
  unread?: boolean;
}

/** 상단 헤더에 크게 표시할 현재 계정. */
export interface FileBrowserAccount {
  name: string;
  /** 계정 상징색. 헤더의 색 블록·밑줄에 쓰인다. */
  color: string;
  /** 헤더 바탕에 쓸 연한 색. 없으면 상징색을 바탕색과 섞어 만든다. */
  soft?: string;
  /** 이름 위 작은 설명. 기본값 "현재 계정". */
  label?: string;
}

export interface HomeScreenProps {
  /**
   * 인물 바탕화면(tablet.pdf p2·p4·p6·p8·p10): 인물색 파스텔 바탕·인물별 장식·큰 영문 이름·타일 아이콘.
   * 지정하면 계정 헤더·경로 바·브랜드·columns·keys는 쓰지 않는다. 없으면 기존 파일 브라우저(메인 컴퓨터·쇼케이스 배경).
   */
  person?: DeskPerson;
  /** 화면 식별자(`data-screen`). 기본 "home", 메인 데이터베이스는 "main-db". */
  screenId?: string;
  /** 현재 로그인된 계정. 지정하면 상단에 계정 헤더가 표시된다. */
  account?: FileBrowserAccount;
  /** 시스템 이름. 계정 헤더 우측에 작게 표시된다. */
  brand?: { name: string; sub?: string };
  /** 하단 바에 표시할 경로. */
  path?: string;
  items: FileItem[];
  selectedId?: string | null;
  /** 그리드 열 수(2 또는 3). */
  columns?: 2 | 3;
  /** 항목을 열었을 때. 잠긴 항목도 호출된다(안내창·암호창은 GameApp이 판단). */
  onOpen?: (item: FileItem) => void;
  /** 항목을 선택(포커스)했을 때. */
  onSelect?: (item: FileItem) => void;
  /** 하단 바 우측 키 안내. */
  keys?: { key: string; label: string }[];
  /** 화면 위에 겹쳐 그릴 요소(다이얼로그 등). */
  children?: ReactNode;
  /** 2부: 좌상단 비아 상징(VeaBadge). */
  vea?: boolean;
  /** 비아가 말하는 중(2부 ui.lock): V 재생 펄스. */
  veaSpeaking?: boolean;
  /** fx attention {target}: 이 id의 항목(`[data-doc-id]`)에 맥동하는 테두리(`is-attention`)를 건다. */
  attentionId?: string | null;
}

/**
 * 문서 → 바탕화면 아이콘. 구조적 타입만 받는다(content.ts가 이 파일의 FileItem을 쓰므로 순환을 피한다).
 * 통신 기록은 메신저, 보고서·결과(일지형)는 문서, 메모·편지는 메모판, 큐브는 큐브, 뇌파 장치는 장치, 『탈출』 설계·프로젝트는 로고, 잠긴 실행 파일은 자물쇠.
 */
export function docIcon(d: { id: string; kind: string; docType?: string; lock?: unknown; locked?: boolean; icon?: string }): FileIconKind {
  if (d.icon === "planet") return "planet"; // 콘텐츠가 정한 아이콘(에바 뇌파 전송 뒤 설계 파일)
  if (d.id === "cube" || d.kind === "program") return "cube";
  if (d.kind === "transmit") return "device";
  if (d.id === "design" || d.id === "project") return "project";
  if (d.kind === "exec") return d.lock || d.locked ? "lock" : "unlock";
  if (d.docType === "comm-log") return "messenger"; // 알렉스의 통신 기록 = 메신저
  if (d.docType === "journal" || d.docType === "mail") return "document";
  return "memo";
}

/**
 * 바탕화면 타일 자리(tablet.pdf 좌표 1280×1024, 기준 l/c/r — DeskArt와 같은 좌표계). 문서 id별 자리를 먼저 쓰고,
 * 없는 항목은 남는 자리(FREE)를 차례로 쓴다. 큰 이름(왼쪽 아래)과 장식의 꽉 찬 도형을 피한다.
 */
type Slot = [number, number, "l" | "c" | "r"];
const SLOTS: Record<DeskPerson, Record<string, Slot>> = {
  main: { project: [380, 390, "c"], security: [900, 590, "c"] },
  alex: { "alex-memo": [669, 370, "l"], comm: [430, 592, "l"] }, // 2026-11-15: 통신 기록은 조금 왼쪽으로(사용자).  메모가 남는 자리(가운데)에서 장식 대각선에 걸려 조금 아래로(통신 기록의 오른쪽 위 그대로)
  ophelia: { report: [910, 503, "l"] },
  noah: { memo: [585, 442, "l"], cube: [730, 560, "r"], record2: [626, 330, "c"] },
  eva: { memo: [480, 626, "l"], design: [445, 290, "c"], memo2: [858, 707, "c"], transmit: [939, 476, "r"] },
  lily: { memory: [590, 346, "l"], "last-record": [1000, 600, "l"] }, // 2026-11-15: 오른쪽 끝(1213)에 붙어 있었다. 에바 메모는 왼쪽 곡선 장식과 겹쳐 조금 안쪽으로(설계의 왼쪽 아래·흥미로운 생각의 왼쪽 그대로)
};
const FREE: Slot[] = [[640, 330, "c"], [640, 610, "c"], [860, 470, "c"], [440, 330, "c"], [860, 260, "c"], [440, 640, "c"]];
const REF_W = 1280;
const S = 720 / 1024;
const slotX = ([x, , a]: Slot, w: number) => (a === "l" ? x * S : a === "r" ? w - (REF_W - x) * S : w / 2 + (x - REF_W / 2) * S);

/** 바탕화면 아이콘 크기(배). 아이콘 한 칸(아이콘+이름)을 이만큼 키워 그린다. */
const ICON_SCALE = 1.9;

/** 타일 겉모양(아이콘 60 + 간격 + 이름 한 줄, ICON_SCALE 반영)을 이름 글자 수로 어림한다(14px 글자, 이름 칸 최대 150px). */
const tileBox = (name: string) => ({ w: Math.max(60, Math.min(150, name.length * 14)) * ICON_SCALE, h: 88 * ICON_SCALE });
/** 타일끼리·타일과 큰 이름 사이 최소 간격(논리 px). */
const GAP = 20;
type TileBox = { left: number; top: number; w: number; h: number };

/**
 * 좁은 비율(4:3 — 논리 폭 960 근처, 작은 창)에서는 왼쪽·오른쪽 기준 자리가 서로 다가와 타일이 겹친다.
 * 겹치는 쌍만 덜 겹친 축으로 서로 밀어 최소 간격을 지키고, 큰 영문 이름(왼쪽 아래)과 화면 가장자리는 넘지 않게 한다.
 * 겹침이 없으면 PDF 자리 그대로다. 타일 가운데 좌표를 바꿔 돌려준다.
 */
export function spreadTiles(tiles: TileBox[], width: number, nameChars: number): TileBox[] {
  const t = tiles.map((x) => ({ ...x }));
  // .desk__name: left 64, top 566, Orbitron 84px(글자당 약 84px).
  const name = { x0: 64 - GAP, x1: 64 + nameChars * 84 + GAP, y0: 566 - GAP, y1: 650 + GAP };
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < t.length; i++) {
      for (let j = i + 1; j < t.length; j++) {
        const a = t[i], b = t[j];
        const dx = b.left - a.left, dy = b.top - a.top;
        const px = (a.w + b.w) / 2 + GAP - Math.abs(dx), py = (a.h + b.h) / 2 + GAP - Math.abs(dy);
        if (px <= 0.5 || py <= 0.5) continue;
        moved = true;
        if (px < py) { const s = ((dx < 0 ? -1 : 1) * px) / 2; a.left -= s; b.left += s; }
        else { const s = ((dy < 0 ? -1 : 1) * py) / 2; a.top -= s; b.top += s; }
      }
    }
    for (const x of t) {
      // 이름과 겹치면 위로 또는 오른쪽으로(덜 움직이는 쪽)비킨다.
      const up = x.top + x.h / 2 - name.y0, right = name.x1 - (x.left - x.w / 2);
      if (up > 0 && right > 0 && x.left + x.w / 2 > name.x0 && x.top - x.h / 2 < name.y1) {
        if (up < right) x.top -= up; else x.left += right;
      }
      x.left = Math.min(Math.max(x.left, x.w / 2 + GAP), width - x.w / 2 - GAP);
      x.top = Math.min(Math.max(x.top, x.h / 2 + GAP), 720 - x.h / 2 - GAP);
    }
    if (!moved) break;
  }
  return t;
}

/**
 * 타일 이름 나누기(메인 데이터베이스). 『행성·탈출』 파일(planet·escape)만 "planet"은 아이콘 위, "escape"는 아이콘 아래에 쓴다
 * (접근성 이름은 그대로 planet·escape). 나머지는 이름 전체가 아이콘 아래 한 줄. 바탕화면(에바 등)에는 쓰지 않는다.
 */
/** 엔딩 설계도 타일 이름: 「탈출」 자리만 ArkWord(초록 「노아의 방주」로 지직). 읽기 이름은 버튼의 aria-label(원래 이름). */
function arkLabel(name: string, noah: boolean, flash: boolean): ReactNode {
  return name.split(/탈출|ESCAPE/).flatMap((part, i) => (i === 0 ? [part] : [<ArkWord key={i} noah={noah} flash={flash} testId={i === 1 ? "desk-ark" : undefined} />, part]));
}

export function splitTileName(name: string): { top: string | null; bottom: string } {
  if (name === "planet·escape") {
    const [top, bottom] = name.split("·");
    return { top, bottom };
  }
  return { top: null, bottom: name };
}

/** 논리 화면 폭(px). StageFrame이 바꾸는 --np-screen-w를 따라간다(크기를 알 수 없으면 1280). */
function useWidth() {
  const ref = useRef<HTMLElement>(null);
  const [w, setW] = useState(1280);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setW(el.offsetWidth || 1280);
    update();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  return [ref, w] as const;
}

/** 인물 바탕화면. 알렉스는 우상단에 소모량 패널(UsagePanel — 파일이 아닌 위젯)이 늘 있다. */
function PersonDesk({ person, screenId = "home", items, selectedId = null, onOpen, onSelect, children, vea = false, veaSpeaking = false, attentionId = null }: HomeScreenProps & { person: DeskPerson }) {
  const [ref, w] = useWidth();
  let free = 0;
  const slots = items.map((item) => {
    const slot = SLOTS[person][item.id] ?? FREE[free++ % FREE.length];
    return { left: slotX(slot, w), top: slot[1] * S, ...tileBox(item.name) };
  });
  const placed = spreadTiles(slots, w, PERSON_LATIN[person].length).map((p, i) => ({ item: items[i], left: p.left, top: p.top }));
  const style = { "--desk-bg": `var(--desk-${person}-bg)`, "--desk-ink": `var(--desk-${person}-ink)` } as CSSProperties;
  const arkNoah = useContext(ArkNoahContext); // 노아가 말하는 동안은 내내 「노아의 방주」
  const arkFlash = useArkFlicker(items.some((i) => i.ark) && !arkNoah);
  const arkOn = arkNoah || arkFlash;
  return (
    <section ref={ref} className="desk" data-screen={screenId} data-person={person} data-vea={vea ? "true" : undefined} aria-label={person === "main" ? "Main Database" : `${PERSON_NAME[person]}'s desktop`} style={style}>
      <DeskArt person={person} width={w} />
      <p className="desk__name" aria-hidden="true">
        {PERSON_LATIN[person]}
      </p>
      {person === "alex" && <UsagePanel />}
      <HintCodeSlot name="desk" />
      <ul className="desk__files" role="list" aria-label="File list">
        {placed.map(({ item, left, top }) => {
          const disabled = Boolean(item.locked);
          return (
            <li key={item.id} className="desk__slot" style={{ left, top, "--tile-scale": ICON_SCALE } as CSSProperties}>
              <button
                type="button"
                className={`desk-tile${attentionId === item.id ? " is-attention" : ""}`}
                data-doc={item.kind === "file" ? item.id : undefined}
                data-doc-id={item.id}
                data-openable={item.openable || undefined}
                data-selected={item.id === selectedId}
                data-disabled={item.dimmed || undefined}
                data-unread={item.unread || undefined}
                data-ark-on={(item.ark && arkOn) || undefined}
                aria-disabled={disabled}
                aria-label={disabled ? `${item.name} (locked)` : item.name}
                onFocus={() => onSelect?.(item)}
                onClick={() => { playSfx('click'); onOpen?.(item); }}
              >
                {splitTileName(item.name).top && <span className="desk-tile__label desk-tile__label--top">{splitTileName(item.name).top}</span>}
                <span className="desk-tile__icon">
                  <FileIcon kind={item.icon ?? (item.kind === "folder" ? "folder" : "document")} />
                  {disabled && item.icon !== "lock" && (
                    <span className="desk-tile__lock" aria-hidden="true">
                      <svg viewBox="0 0 16 16">
                        <rect x="3" y="7" width="10" height="8" rx="1.5" fill="currentColor" />
                        <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                    </span>
                  )}
                </span>
                <span className="desk-tile__label">{item.ark ? arkLabel(splitTileName(item.name).bottom, arkNoah, arkFlash) : splitTileName(item.name).bottom}</span>
                {/* 2부 새 항목도 NEW 배지는 띄우지 않는다(2026-11-13) — 비아가 짚는 항목은 아이콘·이름의 주황 네온(is-attention)으로 보인다. */}
                {item.unread && (
                  <span className="desk-tile__dot" data-testid="unread">
                    <span className="np-sr-only">New</span>
                  </span>
                )}
              </button>
              <HintCodeSlot name={`tile-${item.id}`} />
            </li>
          );
        })}
      </ul>
      {vea && <VeaBadge speaking={veaSpeaking} bottom={18} />}
      {children}
    </section>
  );
}

/**
 * 홈화면. `person`이 있으면 인물 바탕화면(태블릿·릴리의 컴퓨터), 없으면 기존 파일 브라우저(메인 컴퓨터 — 메인 DB 화면이 생기면 대체된다).
 */
export function HomeScreen(props: HomeScreenProps) {
  if (props.person) return <PersonDesk {...props} person={props.person} />;
  return <FileBrowser {...props} />;
}

/** 기존 파일 브라우저(계정 헤더·타일 격자·하단 경로 바). */
function FileBrowser({
  account,
  brand = { name: "ALPHA", sub: "OPERATING SYSTEM" },
  path = "/",
  items,
  selectedId = null,
  columns = 2,
  onOpen,
  onSelect,
  keys = [],
  children,
  vea = false,
  veaSpeaking = false,
  attentionId = null,
}: HomeScreenProps) {
  const accountStyle = account
    ? ({
        "--np-account": account.color,
        "--np-account-soft":
          account.soft ??
          `color-mix(in srgb, ${account.color} 22%, var(--np-panel-2))`,
      } as CSSProperties)
    : undefined;

  return (
    <section
      className="np-screen"
      data-screen="home"
      data-has-head={account ? "true" : undefined}
      data-vea={vea ? "true" : undefined}
      style={accountStyle}
    >
      <Watermark />

      {account && (
        <header className="np-head" data-testid="account-head">
          <PromptGlyph />
          <div className="np-head__account">
            <span className="np-head__label">{account.label ?? "Current account"}</span>
            <span className="np-head__name">{account.name}</span>
          </div>
          <div className="np-head__brand" aria-hidden="true">
            <span className="np-head__brand-name">{brand.name}</span>
            {brand.sub && <span className="np-head__brand-sub">{brand.sub}</span>}
          </div>
        </header>
      )}

      <ul
        className="np-files"
        data-columns={columns}
        role="list"
        aria-label="File list"
      >
        {items.map((item) => {
          const selected = item.id === selectedId;
          const disabled = Boolean(item.locked);
          return (
            <li key={item.id}>
              <button
                type="button"
                className={`np-tile${attentionId === item.id ? " is-attention" : ""}`}
                data-doc={item.kind === "file" ? item.id : undefined}
                data-doc-id={item.id}
                data-selected={selected}
                data-disabled={item.dimmed || undefined}
                data-unread={item.unread || undefined}
                aria-disabled={disabled}
                aria-label={disabled ? `${item.name} (locked)` : item.name}
                onFocus={() => onSelect?.(item)}
                onClick={() => {
                  onOpen?.(item);
                }}
              >
                <span className="np-tile__icon">
                  <TileIcon kind={item.kind} />
                  <span className="np-tile__tag">
                    {item.tag ?? (item.kind === "folder" ? "D" : "F")}
                  </span>
                  {disabled && <LockIcon />}
                  {item.accent && (
                    <span
                      className="np-tile__accent"
                      style={{ background: item.accent }}
                    />
                  )}
                </span>
                <span className="np-tile__label">
                  {item.name}
                </span>
                {item.unread && (
                  <span className="np-tile__unread" data-testid="unread">New</span>
                )}
              </button>
              <HintCodeSlot name={`tile-${item.id}`} />
            </li>
          );
        })}
      </ul>

      <footer className="np-bar">
        <span className="np-bar__path">{path}</span>
        <span className="np-bar__keys">
          {keys.map((k) => (
            <span key={k.key} className="np-key">
              {k.label} <b>{k.key}</b>
            </span>
          ))}
        </span>
      </footer>

      {vea && <VeaBadge speaking={veaSpeaking} bottom={72} />}

      {children}
    </section>
  );
}

/** 헤더 좌측의 ">/" 프롬프트 기호. 계정 상징색으로 그린다. */
function PromptGlyph() {
  return (
    <span className="np-head__glyph" aria-hidden="true">
      <svg viewBox="0 0 96 96">
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="11"
          strokeLinecap="square"
          strokeLinejoin="miter"
        >
          <path d="M18 28 L40 48 L18 68" />
          <path d="M72 26 L52 70" />
        </g>
      </svg>
    </span>
  );
}

/** 단순한 실루엣 아이콘. 폴더는 탭 달린 서류철, 파일은 귀퉁이가 접힌 낱장. */
function TileIcon({ kind }: { kind: FileItem["kind"] }) {
  return (
    <svg viewBox="0 0 108 70" aria-hidden="true">
      {kind === "folder" ? (
        <path
          d="M0 4a4 4 0 0 1 4-4h22l6 12h72a4 4 0 0 1 4 4v50a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z"
          fill="currentColor"
        />
      ) : (
        <>
          <path
            d="M0 4a4 4 0 0 1 4-4h84l20 20v46a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z"
            fill="currentColor"
          />
          <path d="M88 0v20h20z" fill="#e8eae6" opacity="0.85" />
        </>
      )}
    </svg>
  );
}

function LockIcon() {
  return (
    <svg className="np-tile__lock" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="8" rx="1.5" fill="currentColor" />
      <path
        d="M5 7V5a3 3 0 0 1 6 0v2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

/** 가운데 희미한 시스템 로고: 둥근 사각형 안의 사선 바. */
export function Watermark() {
  return (
    <svg className="np-watermark" viewBox="0 0 360 360" aria-hidden="true">
      <rect
        x="18"
        y="18"
        width="324"
        height="324"
        rx="56"
        fill="none"
        stroke="currentColor"
        strokeWidth="46"
      />
      <path d="M150 262 L240 98 L300 98 L210 262 Z" fill="currentColor" />
      <path d="M108 262 L148 190 L178 190 L138 262 Z" fill="currentColor" />
    </svg>
  );
}
