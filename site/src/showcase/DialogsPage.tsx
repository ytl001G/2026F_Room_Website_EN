import { DIALOGS, GROUPS } from './registry';
import { ScaledFrame } from './ScaledFrame';
import { HintCodeProvider } from '../components/ui/HintCode';
import { HINT_CODE_PREVIEW } from './hintCodePreview';
import { VoiceRevealProvider } from '../game/voiceReveal';
import { voicePreview } from './ScreensPage';

export function DialogsPage({ openId, onOpen }: { openId: string | null; onOpen: (id: string | null) => void }) {
  const setOpenId = onOpen;
  const current = DIALOGS.find((d) => d.id === openId) ?? null;
  const Demo = current?.demo;

  return (
    <div className="space-y-6">
      {GROUPS.filter((g) => DIALOGS.some((d) => d.group === g)).map((g) => (
        <section key={g}>
          <h2 className="mb-2 text-sm font-semibold text-neutral-600">{g}</h2>
          <ul className="divide-y divide-neutral-200 rounded border border-neutral-200 bg-white">
            {DIALOGS.filter((d) => d.group === g).map((d) => (
              <li key={d.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>
                  {d.title}
                  {!d.demo && <span className="ml-2 text-xs text-neutral-400">(미구현)</span>}
                </span>
                <button
                  type="button"
                  className="rounded border border-neutral-300 px-2 py-0.5 text-xs disabled:opacity-40"
                  disabled={!d.demo}
                  aria-pressed={openId === d.id}
                  onClick={() => setOpenId(openId === d.id ? null : d.id)}
                >
                  {openId === d.id ? '닫기' : '열기'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {Demo && current && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-neutral-600">미리보기 — {current.title}</h2>
          <ScaledFrame frame="landscape">
            <HintCodeProvider value={HINT_CODE_PREVIEW[current.id] ?? null}>
              <VoiceRevealProvider value={voicePreview()}><Demo key={current.id} /></VoiceRevealProvider>
            </HintCodeProvider>
          </ScaledFrame>
        </section>
      )}
    </div>
  );
}
