import { useEffect, type CSSProperties } from 'react';
import type { Room } from '../../game/types';
import { Logo } from '../ui/Logo';
import { BOOT_MS } from '../../game/defaults';
export { BOOT_MS };


/** 부팅 문구: 처음 켜질 때 "booting", 2부 재부팅(안전 모드 해제 뒤)은 "restarting". 화면에서는 자간을 넓히고 점 세 개가 차례로 켜진다. */
export const bootLabel = (reboot: boolean) => (reboot ? 'restarting' : 'booting');

/**
 * 부팅(§3.2, 디자인 PDF p2): 꺼진 화면(idle)에서 홈·메인 화면으로 켜질 때. 남색 바탕에 흰 로고, `b o o t i n g . . .`,
 * 그 아래 둥근 진행 막대가 `durationMs` 동안 차오른 뒤 `onDone`. 모든 기기(메인·태블릿)가 같은 부팅 화면을 쓴다.
 */
export function BootScreen({ room, onDone, durationMs = BOOT_MS, reboot = false }: { room: Room; onDone?: () => void; durationMs?: number; reboot?: boolean }) {
  useEffect(() => {
    const t = window.setTimeout(() => onDone?.(), durationMs);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs]);

  return (
    <section
      className="mm-screen mm-boot"
      data-screen="boot"
      data-room={room}
      data-reboot={reboot || undefined}
      aria-label="Booting"
      style={{ '--mm-boot-ms': `${Math.max(durationMs, 1)}ms` } as CSSProperties}
    >
      <div className="mm-hero">
        <Logo size={245} title="" />
        <p className="mm-spaced" data-testid="boot-label">
          {bootLabel(reboot)}
          <span className="mm-boot__dots" aria-hidden="true">
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        </p>
        <div className="mm-progress" aria-hidden="true">
          <span className="mm-progress__bar" />
        </div>
      </div>
    </section>
  );
}
