import { type CSSProperties } from 'react';
import { VeaBadge } from '../ui/VeaBadge';
import { useTimeout } from './Glitch';
import { FX_MS } from './timing';

/** 가운데에서 말하는 비아의 배율(좌상단 비아 174px 기준). */
const CENTER_SCALE = 1.5;

/**
 * VeaTurnNotice(§7.1): 2부에 조사 차례가 아닌 방의 태블릿을 터치하면 비아가 화면 왼쪽 위 모서리 바깥에서 튀어나와 곡선을 그리며 화면 한가운데로
 * 날아와 커진 채 말하고(파장이 출렁인다) 다시 왼쪽 위 모서리 바깥으로 들어간다(페이드 없음). 이 화면에는 평소 비아가 떠 있지 않다(LoginScreen disabled는 VeaBadge를 그리지 않는다).
 * 알림창·글자는 없다 — 말(공통-1·2·3 "거기 말고. 지금은 다른 데부터 보자." / "내가 힌트폰으로 안내해주잖아!" / "너랑 말 안 해.")은 서버가 낸다
 * (GameApp이 `<room>:not-turn`을 보내면 서버가 2부 전체에서 세어 세 번째까지만 그 방 스피커·자막으로 말한다).
 * 출발·도착점은 화면 크기(--np-screen-w × 720)로만 정한다(재지 않는다): 왼쪽 위 바깥 (−130, −130) ↔ 화면 한가운데. design/fx.css .fx-vea-turn.
 * `count`는 2부 전체에서 센 몇 번째 터치인지(1부터, 표시용). 화면은 `FX_MS.veaTurn` 뒤 `onDone`(GameApp이 걷는다). 떠 있는 동안 화면 조작은 막힌다.
 */
export function VeaTurnNotice({ count, onDone }: { count: number; onDone?: () => void }) {
  useTimeout(onDone, FX_MS.veaTurn, [count]);
  return (
    <div className="fx-vea-turn" data-testid="vea-turn" data-count={count} role="status" aria-label="Vea"
      style={{ '--fx-dur': `${FX_MS.veaTurn}ms`, '--fx-s1': CENTER_SCALE } as CSSProperties}>
      {/* 가로·세로를 서로 다른 빠르기로 옮겨 곡선으로 날아온다(가로 먼저 빨리, 세로는 나중에). */}
      <div className="fx-vea-turn__x">
        <div className="fx-vea-turn__y">
          <div className="fx-vea-turn__s" data-testid="vea-turn-mark">
            <VeaBadge speaking />
          </div>
        </div>
      </div>
    </div>
  );
}
