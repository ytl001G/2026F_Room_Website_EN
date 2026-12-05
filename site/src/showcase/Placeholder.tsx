import type { Frame } from './registry';

/** 아직 만들지 않은 화면·다이얼로그 자리. */
export function Placeholder({ title, frame = 'landscape' }: { title: string; frame?: Frame }) {
  return (
    <div
      className="np-screen"
      style={
        frame === 'portrait'
          ? { width: 'var(--np-phone-w)', height: 'var(--np-phone-h)' }
          : undefined
      }
      data-placeholder="true"
    >
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-xs font-bold tracking-[0.3em] text-neutral-500">NOT IMPLEMENTED</div>
          <div className="mt-2 text-2xl font-semibold text-neutral-700">{title}</div>
          <div className="mt-1 text-sm text-neutral-500">디자인 확정 후 제작 예정</div>
        </div>
      </div>
    </div>
  );
}
