import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { playSfx } from '../ui/sfx';

/**
 * 오펠리아 보고서·에바 ‘뇌파 장치’ 파일이 함께 쓰는 바인더 조각(디자인 PDF tablet.pdf 11–14쪽).
 * 모양은 design/report.css(.report-binder …)가 그린다. 여기는 선 아이콘과 공통 버튼만 둔다.
 */

/** 바인더 닫기 버튼. 접근 이름은 다른 창과 같이 '닫기'. */
export function BinderClose({ onClose, disabled }: { onClose?: () => void; disabled?: boolean }) {
  if (!onClose) return null;
  return (
    <button type="button" className="report-binder__close" aria-label="Close" disabled={disabled} onClick={onClose}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4 20 20M20 4 4 20" /></svg>
    </button>
  );
}

/** 장 아래 가는 선 화살표(← →). */
export function BinderArrow({ dir, className = '', onClick, ...props }: { dir: 'previous' | 'next' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`report-arrow report-arrow--${dir} ${className}`.trim()} aria-label={dir === 'next' ? 'Next page' : 'Previous page'} {...props}
      onClick={(e) => { playSfx('page'); onClick?.(e); }}>
      <svg viewBox="0 0 34 18" aria-hidden="true">
        {dir === 'next' ? <path d="M2 9h29M23 2l8 7-8 7" /> : <path d="M32 9H3M11 2 3 9l8 7" />}
      </svg>
    </button>
  );
}

/** 잠금 장의 자물쇠(가는 선). open이면 고리가 들린다. */
export function Padlock({ open = false }: { open?: boolean }) {
  return (
    <svg className="report-padlock" viewBox="0 0 30 36" data-open={open || undefined} aria-hidden="true">
      <path className="report-padlock__shackle" d={open ? 'M8.5 15V8.5a6.5 6.5 0 0 1 12.6-2.2' : 'M8.5 15V9.5a6.5 6.5 0 0 1 13 0V15'} />
      <rect x="4" y="15" width="22" height="18" rx="1.6" />
    </svg>
  );
}

/** 비공개 표시: 눈동자 위에 빗금(보이지 않음). */
export function HiddenEye() {
  return (
    <svg className="report-hidden-eye" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 20 20 4" />
    </svg>
  );
}

/** "연결된 잠금" 띠의 사슬 고리. */
export function ChainLink() {
  return (
    <svg className="report-chain" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 14a4.2 4.2 0 0 0 6 0l3.2-3.2a4.2 4.2 0 0 0-6-6L12 6" />
      <path d="M14 10a4.2 4.2 0 0 0-6 0l-3.2 3.2a4.2 4.2 0 0 0 6 6L12 18" />
    </svg>
  );
}

/** 바인더 오른쪽 손잡이(색인 탭)와 그 위 스티커 자리. */
export function BinderTab({ children, closeButton }: { children?: ReactNode; closeButton?: ReactNode }) {
  return (
    <div className="report-binder__tab">
      {closeButton}
      <div className="report-binder__stickers">{children}</div>
    </div>
  );
}
