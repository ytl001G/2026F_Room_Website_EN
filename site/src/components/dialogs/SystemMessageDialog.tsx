import { PERSON_NAME, type Person } from '../../game/types';
import { Dialog } from './Dialog';

export interface SystemMessageDialogProps {
  open: boolean;
  variant?: 'info' | 'error';
  title?: string;
  /** 본문. 줄바꿈은 그대로 표시된다. */
  message: string;
  confirmLabel?: string;
  onConfirm?: () => void;
  /** 대사 재생 중 등 버튼을 숨겨야 할 때. */
  hideButtons?: boolean;
  /** 안내만 띄운다: 머리글(SYSTEM·제목)과 아이콘 없이 본문과 확인 버튼만. title은 접근성 이름으로 남는다. */
  bare?: boolean;
  /** 글을 가운데 정렬하고 크게(프롤로그 "1차 본인 확인 질문이 있겠습니다." 안내 창). */
  centered?: boolean;
  /** 다음에 갈 방(서버 `sys.message.room`). 본문 아래에 "다음 장소: ○○의 방" 한 줄로 보인다. */
  room?: Person | '' | null;
}

/** 시스템 메시지 다이얼로그. 일반(info)과 오류(error) 두 변형. */
export function SystemMessageDialog({
  open,
  variant = 'info',
  title,
  message,
  confirmLabel = 'OK',
  onConfirm,
  hideButtons = false,
  bare = false,
  centered = false,
  room,
}: SystemMessageDialogProps) {
  const isError = variant === 'error';
  const next = room && room in PERSON_NAME ? room : null;
  return (
    <Dialog
      open={open}
      variant={variant}
      bare={bare}
      kind={isError ? 'ERROR' : 'SYSTEM'}
      title={title ?? (isError ? 'Error' : 'System Message')}
      footer={
        // 대사 중에도 버튼 자리는 남긴다(보이지만 않게) — 확인 버튼이 나타날 때 창 높이가 바뀌지 않는다.
        <button type="button" className="np-btn np-btn--cut" onClick={hideButtons ? undefined : onConfirm}
          disabled={hideButtons} aria-hidden={hideButtons || undefined} tabIndex={hideButtons ? -1 : undefined}
          style={hideButtons ? { visibility: 'hidden' } : undefined}>
          {confirmLabel}
        </button>
      }
    >
      {!bare && <svg className="np-dialog__icon" viewBox="0 0 40 40" aria-hidden="true">
        {isError ? (
          <>
            <path d="M20 4 L38 35 H2 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
            <path d="M20 14v10" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="20" cy="29.5" r="2" fill="currentColor" />
          </>
        ) : (
          <>
            <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M20 17v12" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="20" cy="12" r="2" fill="currentColor" />
          </>
        )}
      </svg>}
      <p className={`np-dialog__message${centered ? ' np-dialog__message--center' : ''}`}>{message}</p>
      {next && (
        <p className="np-dialog__message" data-testid="next-room" data-room={next} style={{ fontSize: 15 }}>
          Next location: {PERSON_NAME[next]}&apos;s room
        </p>
      )}
    </Dialog>
  );
}
