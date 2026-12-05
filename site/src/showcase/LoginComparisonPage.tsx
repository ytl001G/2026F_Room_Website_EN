import { useRef, useState } from 'react';
import { LoginLilyDemo } from './demos/tablet';
import { ScaledFrame } from './ScaledFrame';
import './login-comparison.css';

const variants = [
  { id: 'original', label: '1. 이전 배경' },
  { id: 'black-background', label: '3. 적용 디자인' },
];

type Variant = (typeof variants)[number];

export function LoginComparisonPage() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState<Variant | null>(null);

  function openPreview(variant: Variant) {
    setExpanded(variant);
    dialog.current?.showModal();
  }

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-6 text-neutral-900 sm:px-6">
      <div className="mx-auto max-w-[1280px]">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold">릴리 로그인 화면 비교</h1>
          <a className="text-sm font-medium underline underline-offset-4" href="#/screens?id=t-login-lily">
            릴리 화면으로 돌아가기
          </a>
        </header>
        <div className="grid gap-6">
          {variants.map((variant) => (
            <section key={variant.id} className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{variant.label}</h2>
                <button
                  type="button"
                  className="rounded border border-neutral-300 bg-white px-2 py-1 text-sm hover:bg-neutral-200"
                  aria-label={variant.label + ' 전체화면'}
                  onClick={() => openPreview(variant)}
                >
                  전체화면
                </button>
              </div>
              <LoginPreview variant={variant} />
            </section>
          ))}
        </div>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="login-preview-title"
        onClose={() => setExpanded(null)}
        className="login-comparison-dialog bg-neutral-950 text-white"
      >
        <header className="flex items-center justify-between gap-3">
          <h2 id="login-preview-title" className="text-sm font-semibold">{expanded?.label}</h2>
          <form method="dialog">
            <button type="submit" className="rounded border border-neutral-600 px-3 py-1 text-sm hover:bg-neutral-800">
              닫기
            </button>
          </form>
        </header>
        <div className="login-comparison-dialog__preview">
          {expanded && <LoginPreview variant={expanded} />}
        </div>
      </dialog>
    </main>
  );
}

function LoginPreview({ variant }: { variant: Variant }) {
  return (
    <div inert data-login-variant={variant.id} className="w-full">
      <ScaledFrame frame="landscape">
        <LoginLilyDemo />
      </ScaledFrame>
    </div>
  );
}
