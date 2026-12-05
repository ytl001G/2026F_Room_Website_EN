import { useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { HintCodeSlot } from '../ui/HintCode';

/** 창 닫기 X(가는 두 획). */
function CloseGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M4 4 20 20M20 4 4 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

/** 문서 창 크기: memo 짧은 메모 / note 한두 문단 / doc 긴 기록 / wide 통신 기록. */
export type PaperSize = 'memo' | 'note' | 'doc' | 'wide';

export interface MinimalDialogProps {
  title: string;
  kind?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  /** 닫기 버튼 비활성(필독 문서를 읽기 전 등). */
  closeDisabled?: boolean;
  closeHint?: string;
  theme?: 'ophelia' | 'noah';
  /**
   * 생김새. 없으면 기존 최소 디자인(검정 외곽선·흰 바탕 — 뇌파 전송·큐브·보고서 등 PDF 밖 화면).
   * paper: 태블릿 문서 창(밝은 회색 판·왼쪽 세로선·우상단 X, 제목은 화면에 쓰지 않는다 — 접근성 이름만).
   * code: 암호 입력창(로그인 화면과 같은 남색 판·흰 글자).
   */
  variant?: 'paper' | 'code';
  /** paper 크기. */
  size?: PaperSize;
  /** paper: 창을 화면 가운데에서 이만큼 옮긴다(PDF처럼 창이 비껴 떠 있게). */
  offset?: { x: number; y: number };
  /** code: 제목 앞 점·윗선 색(그 인물색). paper: 본문 글자색 기본값. */
  accent?: string;
  /** paper: 본문 글씨(손글씨 등). data-face로 CSS가 고른다. */
  face?: string;
  /** paper: 제목 대신 창 위쪽에 겹쳐 그릴 것(음성 재생 표시 등). */
  corner?: ReactNode;
  /** code: 제목 띠를 화면에 쓰지 않는다(접근성 이름 aria-label만 남는다). */
  hideTitle?: boolean;
  /** 제목 띠를 창 가운데에 둔다(기본은 왼쪽). */
  centerTitle?: boolean;
  /**
   * code: 화면 키보드를 아래가 아니라 오른쪽에 놓는다(노아 큐브처럼) — 입력칸에 포커스가 들어오면 창이 왼쪽으로 비켜나고 키보드가 오른쪽에 뜬다.
   * 키보드가 창을 가리지 않으므로 화면을 위로 올리지도 않는다(data-skb-nolift).
   */
  sideKeyboard?: boolean;
  /** code: 힌트 코드 배지를 창 안이 아니라 화면(오버레이) 우하단에 그린다. */
  hintOutside?: boolean;
  /** hintOutside 배지 색(창 밖이라 놓인 화면의 테마색을 못 물려받는다). 없으면 흰색(메인 데이터베이스). */
  hintTint?: string;
  /** 기본 생김새: 닫기 버튼을 글자 대신 X로(접근성 이름은 closeLabel 그대로). */
  closeIcon?: boolean;
}

/**
 * 다이얼로그 뼈대. 화면 컴포넌트 안에 자식으로 넣으면 그 화면 위에만 겹친다.
 * 닫기 버튼은 생김새와 상관없이 접근성 이름이 `closeLabel`(기본 '닫기')이고, paper·code에서는 창의 첫 번째 버튼이다.
 * 본문은 늘 `.mn-dialog__body` 안에 있다(낭독 자동 스크롤 useReadingScroll이 이 상자를 스크롤한다).
 */
export function MinimalDialog({
  title,
  kind,
  children,
  footer,
  onClose,
  closeLabel = 'Close',
  closeDisabled = false,
  closeHint,
  theme,
  variant,
  size = 'note',
  offset,
  accent,
  face,
  corner,
  hideTitle = false,
  centerTitle = false,
  hintOutside = false,
  hintTint,
  sideKeyboard = false,
  closeIcon = false,
}: MinimalDialogProps) {
  // 힌트를 화면 밖(스테이지 우하단)에 그릴 때: 화면 키보드(.skb-host) 위에 얹으려고 호스트에 직접 붙인다. 호스트가 없으면 오버레이 안에 그린다.
  const [host, setHost] = useState<Element | null>(null);
  if (variant === 'paper' || variant === 'code') {
    const paper = variant === 'paper';
    const style = {
      ...(offset ? { '--paper-dx': `${offset.x}px`, '--paper-dy': `${offset.y}px` } : {}),
      ...(accent ? { '--paper-accent': accent } : {}),
    } as CSSProperties;
    return (
      <div className={`mn-overlay ${paper ? 'paper-overlay' : 'code-overlay'}`} data-testid="mn-overlay" ref={(el) => { const h = el?.closest('.skb-host') ?? null; if (h !== host) setHost(h); }}>
        <div
          className={paper ? 'paper' : 'code-dialog'}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          data-kind={kind}
          data-theme={theme}
          data-size={paper ? size : undefined}
          data-face={face}
          data-notitle={!paper && hideTitle ? '' : undefined}
          data-side-kb={!paper && sideKeyboard ? '' : undefined}
          data-skb-nolift={!paper && sideKeyboard ? '' : undefined}
          style={style}
        >
          {onClose && (
            <button type="button" className={paper ? 'paper__close' : 'code-dialog__close'} aria-label={closeLabel} onClick={onClose} disabled={closeDisabled}>
              <CloseGlyph />
            </button>
          )}
          {paper ? (
            corner && <div className="paper__corner">{corner}</div>
          ) : (
            !hideTitle && (
              <header className="code-dialog__head" data-center={centerTitle ? '' : undefined}>
                <h2 className="code-dialog__title">{title}</h2>
              </header>
            )
          )}
          <div className={paper ? 'paper__body mn-dialog__body' : 'code-dialog__body mn-dialog__body'}>
            {children}
            {closeDisabled && closeHint && (
              // 창 안의 시스템 안내 줄(검정 굵은 SUITE).
              <p className="paper__sys" data-testid="dialog-sys">
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <rect x="3" y="7" width="10" height="8" rx="1.5" fill="currentColor" />
                  <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
                {closeHint}
              </p>
            )}
          </div>
          {footer && <footer className={paper ? 'paper__foot' : 'code-dialog__foot'}>{footer}</footer>}
          {kind && !(hintOutside && !paper) && <HintCodeSlot name={`dlg-${kind}`} />}
        </div>
        {kind && hintOutside && !paper && (host ? createPortal(<HintCodeSlot name={`dlg-${kind}`} className="hint-slot--outside" tint={hintTint} />, host) : <HintCodeSlot name={`dlg-${kind}`} className="hint-slot--outside" tint={hintTint} />)}
      </div>
    );
  }
  return (
    <div className="mn-overlay" data-testid="mn-overlay">
      <div className={`mn-dialog${theme ? ' tablet-dialog' : ''}`} role="dialog" aria-modal="true" aria-label={title} data-kind={kind} data-theme={theme}>
        <header className="mn-dialog__head">
          <h2 className="mn-dialog__title">{title}</h2>
          {closeDisabled && closeHint && <span className="mn-text" style={{ fontSize: 14 }}>{closeHint}</span>}
          {onClose && (
            closeIcon ? (
              <button type="button" className="mn-btn mn-close-x" aria-label={closeLabel} onClick={onClose} disabled={closeDisabled}>
                <CloseGlyph />
              </button>
            ) : (
              <button type="button" className="mn-btn" onClick={onClose} disabled={closeDisabled}>
                {closeLabel}
              </button>
            )
          )}
        </header>
        <div className="mn-dialog__body">{children}</div>
        {footer && <footer className="mn-dialog__foot">{footer}</footer>}
        {kind && <HintCodeSlot name={`dlg-${kind}`} />}
      </div>
    </div>
  );
}
