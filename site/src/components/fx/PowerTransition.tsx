import { Component, createRef, type CSSProperties, type ReactNode } from 'react';
import { useTimeout } from './Glitch';
import { FX_MS } from './timing';

export type PowerTransitionTo = 'logo' | 'off';

/** 앞 화면 사본에서 테스트·접근성 식별자를 뗀다(같은 id·testid가 두 번 보이지 않게). */
const stripIds = (html: string) => html.replace(/\s(?:data-testid|data-screen|id)="[^"]*"/g, '');

/**
 * 대기·꺼짐 전환 겹침: 앞 화면의 사본(`html`)을 위에 겹쳐 사라지게 한다.
 * logo(로고 대기 — 『행성·탈출』 실행 뒤 다른 컴퓨터): 열린 창이 작아지며 닫히고 화면이 어두워지며 아래의 로고 대기가 드러난다.
 * off(꺼짐 — 레버 중단·비아 등장 때): CRT처럼 세로로 접혀 한 줄 → 점 → 검정. 켜질 때는 부팅 화면(BootScreen)이 맡는다.
 * 끝나면 `onDone`. 사본은 정적인 HTML이라 눌러도 아무 일도 없다(겹침이 입력을 막는다).
 */
export function PowerTransition({ to, html, onDone }: { to: PowerTransitionTo; html: string; onDone?: () => void }) {
  const ms = to === 'logo' ? FX_MS.idleLogo : FX_MS.idleOff;
  useTimeout(onDone, ms, [html]);
  return (
    <div className="fx-power" data-testid="power-transition" data-to={to} style={{ '--fx-dur': `${ms}ms` } as CSSProperties} aria-hidden="true">
      <div className="fx-power__ghost" dangerouslySetInnerHTML={{ __html: stripIds(html) }} />
      {to === 'off' && <span className="fx-power__dot" />}
    </div>
  );
}

interface ScreenGhostProps {
  /** 지금 그리는 화면의 종류(바뀔 때만 전환을 본다). */
  kind: string;
  /** 이번 화면으로 바뀔 때 할 전환. null이면 전환 없음. */
  to: PowerTransitionTo | null;
  children: ReactNode;
}

/**
 * 화면 전환 유령: 감싼 화면이 `kind`를 바꾸며 `to`(로고 대기·꺼짐)가 주어지면, 바뀌기 직전의 DOM을 복사해(getSnapshotBeforeUpdate)
 * PowerTransition으로 겹쳐 사라지게 한다. 감싸는 상자는 `display: contents`라 배치에 끼어들지 않는다.
 */
export class ScreenGhost extends Component<ScreenGhostProps, { ghost: { html: string; to: PowerTransitionTo; key: number } | null }> {
  state = { ghost: null as { html: string; to: PowerTransitionTo; key: number } | null };
  private box = createRef<HTMLDivElement>();
  private seq = 0;
  getSnapshotBeforeUpdate(prev: ScreenGhostProps) {
    if (prev.kind === this.props.kind || !this.props.to) return null;
    return this.box.current?.innerHTML || null;
  }
  componentDidUpdate(_prev: ScreenGhostProps, _state: unknown, html: string | null) {
    if (html && this.props.to) this.setState({ ghost: { html, to: this.props.to, key: ++this.seq } });
  }
  /** 전환을 지금 걷는다(ui.reset·window.pe.clearFx). */
  clear() {
    if (this.state.ghost) this.setState({ ghost: null });
  }
  render() {
    const { ghost } = this.state;
    return (
      <>
        <div ref={this.box} style={{ display: 'contents' }}>
          {this.props.children}
        </div>
        {ghost && <PowerTransition key={ghost.key} to={ghost.to} html={ghost.html} onDone={() => this.setState((s) => (s.ghost?.key === ghost.key ? { ghost: null } : s))} />}
      </>
    );
  }
}
