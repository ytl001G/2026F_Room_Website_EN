import { useEffect, useRef, type ReactNode } from 'react';

export interface DialogProps {
  open: boolean;
  /** 머리글의 종류 태그(SYSTEM, ERROR 등). */
  kind?: string;
  title: string;
  variant?: 'info' | 'error';
  /** 머리글(종류 태그·제목)을 그리지 않는다. 제목은 접근성 이름(aria-label)으로만 남는다. */
  bare?: boolean;
  /** ESC·바깥 클릭으로 닫을 수 있는지. 기본은 닫히지 않는 모달. */
  dismissible?: boolean;
  onDismiss?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * 공통 다이얼로그 뼈대. 열려 있는 동안 아래 화면과의 상호작용을 막는다.
 * 화면 컴포넌트(.np-screen) 안에 자식으로 넣으면 그 화면 위에만 겹친다.
 */
export function Dialog({
  open,
  kind,
  title,
  variant = 'info',
  bare = false,
  dismissible = false,
  onDismiss,
  children,
  footer,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // 첫 번째 포커스 가능한 요소로 포커스 이동
    const first = panelRef.current?.querySelector<HTMLElement>('button, [href], input, [tabindex]:not([tabindex="-1"])');
    first?.focus();
    if (!dismissible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissible, onDismiss]);

  if (!open) return null;

  return (
    <div
      className="np-overlay"
      data-testid="dialog-overlay"
      onClick={() => {
        if (dismissible) onDismiss?.();
      }}
    >
      <div
        ref={panelRef}
        className="np-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={bare ? undefined : 'np-dialog-title'}
        aria-label={bare ? title : undefined}
        data-variant={variant}
        data-bare={bare || undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {!bare && (
          <header className="np-dialog__head">
            {kind && <span className="np-dialog__kind">{kind}</span>}
            <h2 id="np-dialog-title" className="np-dialog__title">
              {title}
            </h2>
          </header>
        )}
        {/* 본문과 버튼 행을 한 영역으로 묶어 격자 무늬가 끊기지 않게 한다. */}
        <div className="np-dialog__content">
          <div className="np-dialog__body">{children}</div>
          {footer && <footer className="np-dialog__foot">{footer}</footer>}
        </div>
      </div>
    </div>
  );
}
