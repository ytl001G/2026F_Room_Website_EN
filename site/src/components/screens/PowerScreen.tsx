import { useEffect, type ReactNode } from 'react';
import { Logo } from '../ui/Logo';
import { LoginUserCard } from './LoginScreen';
import type { Room } from '../../game/types';
import { playSfx } from '../ui/sfx';
import { HeartbeatPulse } from '../fx/HeartbeatPulse';

export type PowerVariant = 'off' | 'logo' | 'blackout' | 'planet';

/**
 * 전원 화면(§3.1, 서버 `idle{variant}`). off = 꺼진 검은 화면(프롤로그 메인은 전원 표시), logo = 로고 대기(디자인 PDF p1 — 남색 바탕에 흰 로고와 `T E A M  A L P H A`.
 * 1부 끝 『행성·탈출』 실행 뒤 다른 컴퓨터 — 로고가 천천히 밝아졌다 어두워진다), blackout = 탈출 엔딩 암전(꺼진 것처럼 검지만 자막 영역은 살아 있다 — 자막은 Player가 그린다).
 * planet = 엔딩 레버 대기·행성 엔딩의 알렉스·오펠리아·노아·릴리 화면(2026-11-16): 잠금 화면 USER 틀 안의 것(액자·계기판·3D 행성 로고·이름)만 화면 가운데에(LoginUserCard). `room`이 그 방.
 * `heartbeat`(blackout, 메인): 심장박동 펄스. 'slow'면 느려지다가 멈춘다(fx heartbeat-slow).
 * `onWake`가 있으면(프롤로그 메인) 키·포인터 입력 한 번에 부른다 → GameApp이 `main:wake`를 보내고 부팅한다.
 */
export function PowerScreen({
  variant = 'logo',
  note,
  onWake,
  heartbeat = 'off',
  room,
  pulse = false,
  children,
}: {
  variant?: PowerVariant;
  /** planet: 어느 방의 USER 카드인지(이름·색). */
  room?: Room;
  /** planet: 레버 최종 선택 대기 — 지구 로고가 하얗게 느리게 점멸한다. */
  pulse?: boolean;
  note?: string;
  onWake?: () => void;
  heartbeat?: 'off' | 'beat' | 'slow';
  children?: ReactNode;
}) {
  useEffect(() => {
    if (!onWake) return;
    let woke = false;
    const wake = () => {
      if (woke) return;
      woke = true;
      if (variant === 'off') playSfx('boot');
      onWake();
    };
    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, [onWake, variant]);

  if (variant === 'planet' && room) return <LoginUserCard room={room} pulse={pulse}>{children}</LoginUserCard>;
  if (variant === 'blackout' || variant === 'off') {
    return (
      <section className="mn-screen mn-screen--black" data-screen="power" data-variant={variant} data-wake={onWake ? 'true' : undefined} aria-label={variant === 'blackout' ? 'Blackout' : onWake ? 'Waiting for power on' : 'Power off'}>
        {variant === 'off' && onWake && <span className="mn-standby-indicator" aria-hidden="true" />}
        {variant === 'blackout' && heartbeat !== 'off' && <HeartbeatPulse slowing={heartbeat === 'slow'} color="rgba(120, 10, 20, 0.5)" />}
        {note && <p className="mn-text" style={{ color: '#444' }}>{note}</p>}
        {children}
      </section>
    );
  }
  return (
    <section className="mm-screen" data-screen="power" data-variant="logo" aria-label="Standby">
      <div className="mm-hero mm-hero--breathe">
        <Logo size={245} />
        <p className="mm-spaced">TEAM&nbsp;ALPHA</p>
      </div>
      {children}
    </section>
  );
}
