import { useEffect, useRef, useState, type CSSProperties } from 'react';
import scene1 from '../../assets/film/scene-1.webp';
import scene2 from '../../assets/film/scene-2.webp';
import scene2a from '../../assets/film/scene-2-1.webp';
import scene2b from '../../assets/film/scene-2-2.webp';
import scene2c from '../../assets/film/scene-2-3.webp';
import scene2d from '../../assets/film/scene-2-4.webp';
import scene3 from '../../assets/film/scene-3.webp';
import scene3g from '../../assets/film/scene-3-group.webp';
import scene3r from '../../assets/film/scene-3-armr.webp';
import scene3l from '../../assets/film/scene-3-arml.webp';
import DAWN from '../../assets/film/scene-3-spread.json';
import scene3f from '../../assets/film/scene-3-front.webp';
import scene4 from '../../assets/film/scene-4.webp';
import scene4b from '../../assets/film/scene-4-bow.webp';
import scene5 from '../../assets/film/scene-5.webp';

/** 서버 fx film 한 번 = 한 줄의 시작: 장면 번호·정적 어둡게·초록 지지직(burst는 받을 때마다 1씩 오르는 번호). 자막은 여기서 띄우지 않는다(메인의 엔딩 자막이 뜬다). */
export interface FilmCue {
  scene: number;
  dim: boolean;
  burst: number;
  ending: boolean;
  /** 방 그림(2번)에서 벽에 그림자가 하나씩 뜨는 때: [이 줄 시작 뒤 ms, 인물]. 소개되는 차례(릴리·알렉스·오펠리아·노아)로 온다. */
  reveal?: [number, string][];
  /** 새벽 그림(3번): 다섯이 잡았던 손을 놓고 서로에게서 옆으로 멀어지는 데 걸리는 시간(ms). */
  recede?: number;
  /** 새벽 그림(3번): 멀어지기 전에 손을 잡고 가만히 서 있는 시간(ms, 줄 시작부터). */
  hold?: number;
  /** 릴리 그림(4번): 14-26부터 고개를 떨군 판. */
  bow?: boolean;
}

export const FILM_SCENES = 5;
/** 방 그림(2번)의 장면 번호. 벽에 뜬 그림자 수(0~4)마다 그림이 따로 있다(그림자 말고는 같은 그림). */
export const ROOM_SCENE = 2;
/** 새벽 그림: 다섯이 손을 놓고 멀어질 때 쓰는 수치는 scene-3-spread.json(DAWN — film-art.html이 계산하고 build-film-art.mjs가 저장한다, 1280×720 좌표). 끝에서 화면을 덮는 새벽빛의 세기(다섯이 묻히지 않을 만큼). */
const DAWN_HAZE = 0.7;
/** 앞 언덕 층의 자리(build-film-art.mjs가 출력하는 cropBox). */
const DAWN_FRONT = { x: 0, y: 540, w: 1280, h: 180 };
/** 그림자가 하나 느는 crossfade 시간. */
const SHADOW_FADE_MS = 1000;
/** film-end 뒤 필름이 어두워지며 사라지는 시간(이 뒤 onDone). */
export const FILM_END_MS = 1200;
/** 장면 사이 crossfade 시간. */
const FILM_FADE_MS = 1400;

// 그림 5장(서버 FILM_SCENES와 같은 번호, 2번은 벽 그림자 단계 5장이 따로 있어 마지막 그림자까지 11초 넘게 보여 준다): 검은 종이에 파스텔로 그린 듯한 그림.
// scripts/film-art.html이 그리고 scripts/build-film-art.mjs가 webp로 굽는다 — 고칠 때는 거기서 고치고 다시 굽는다.
//  1 (14-13~15) 별밤 언덕에 선 한 사람, 그 위로 다섯 인물색 오로라 — "너는 우리 모두고, 우리 모두가 너야"
//  2 (14-16~22) 등불 켠 방에서 혼자 블록을 쌓는 아이 — 14-16·17은 벽이 비어 있고(혼자 놀았다), 14-18부터 릴리가 소개하는 차례로
//               벽에 그림자가 하나씩 뜬다(릴리 → 알렉스 → 오펠리아 → 14-19 노아). 14-22까지 넷이 남는다 — 친구를 만들었다(인격이 생겨났다)
//  3 (14-23)    동틀 무렵 손을 잡고 선 다섯의 뒷모습(에바도 어른) — 점점 진짜가 됐다. 줄이 흐르는 동안 다섯이 잡았던 손을 놓고 서로에게서 옆으로 멀어진다(크기는 그대로 — cue의 recede)
//  4 (14-24~27) 멀리 등 돌린 넷(에바 포함 모두 어른), 어둠 속에 혼자 앉아 빛이 든 병을 안은 릴리 — 혼자 기억했고, 숨어 있었다. 14-26부터 릴리가 고개를 떨군다(bow)
//  5 (14-28~30) 초록 덧칠 앞을 가로막은 노아
const ROOM = [scene2, scene2a, scene2b, scene2c, scene2d]; // 벽 그림자 0~4개
const ART: Record<number, string> = { 1: scene1, 2: scene2, 3: scene3, 4: scene4, 5: scene5 };
/** 지금 보일 그림: 방은 그림자 수로 고른다. */
const artOf = (scene: number, shadows: number, bow: boolean) => (scene === ROOM_SCENE ? ROOM[Math.min(shadows, ROOM.length - 1)] : scene === 4 && bow ? scene4b : ART[scene] ?? ART[1]);
/** 그림을 미리 받아 둔다(메인이 이름 치환 몽타주를 시작할 때 — 영상 첫 장면이 빈 화면으로 뜨지 않게). */
export function preloadFilmArt() {
  for (const src of new Set([...Object.values(ART), ...ROOM, scene3g, scene3r, scene3l, scene3f, scene4b])) new Image().src = src;
}

/**
 * 릴리의 고백 영상(메인, fx film): 낡은 필름으로 돌려 보는 기억 — 파스텔 그림 슬라이드. 장면은 서버가 줄마다 정한다(녹음과 맞는다).
 * 입자·먼지 점·스크래치·깜박임·가장자리 그늘·화면 흔들림은 CSS(film.css)로만 — iPad에서도 가볍게.
 * 장면이 바뀌면 앞 장면을 밑에 남겨 두고 새 장면이 서서히 떠오른다(crossfade, FILM_FADE_MS).
 */
export function ConfessionFilm({ cue, onDone }: { cue: FilmCue; onDone?: () => void }) {
  // 방 그림의 벽 그림자: 장면이 바뀌면 비운다. reveal 시각마다 타이머로 하나씩 더하고, 새 줄이 오거나 사라지면 타이머를 지운다.
  const [room, setRoom] = useState({ scene: cue.scene, names: [] as string[] });
  if (room.scene !== cue.scene) setRoom({ scene: cue.scene, names: [] });
  const names = room.scene === cue.scene ? room.names : [];
  useEffect(() => {
    const add = (who: string) => setRoom((r) => (r.scene !== cue.scene || r.names.includes(who) ? r : { scene: r.scene, names: [...r.names, who] }));
    const timers = (cue.reveal ?? []).map(([ms, who]) => (ms > 0 ? window.setTimeout(() => add(who), ms) : (add(who), 0)));
    return () => timers.forEach((t) => t && window.clearTimeout(t));
  }, [cue]);
  // 새벽 그림의 멀어지는 시간: 같은 장면의 다음 줄 cue에 없어도 이어 가고(떠나는 장면이 끝 상태로 남게 장면을 벗어나도 둔다), 3번에 새로 들어올 때 cue에 없으면 비운다.
  const recede = useRef({ scene: cue.scene, ms: 0, hold: 0 });
  if (cue.scene === 3) { if (cue.recede) { recede.current.ms = cue.recede; recede.current.hold = cue.hold ?? 0; } else if (recede.current.scene !== 3) recede.current.ms = 0; }
  recede.current.scene = cue.scene;
  const src = artOf(cue.scene, names.length, !!cue.bow);
  const [shown, setShown] = useState({ cur: src, prev: '' });
  if (shown.cur !== src) setShown({ cur: src, prev: shown.cur });
  // 앞 그림은 crossfade가 끝나면 치운다(타이머로 — animationend에 기대지 않는다).
  useEffect(() => {
    if (!shown.prev) return;
    const t = window.setTimeout(() => setShown((s) => ({ ...s, prev: '' })), FILM_FADE_MS);
    return () => window.clearTimeout(t);
  }, [shown.prev, shown.cur]);
  useEffect(() => {
    if (!cue.ending) return;
    const t = window.setTimeout(() => onDone?.(), FILM_END_MS);
    return () => window.clearTimeout(t);
  }, [cue.ending]); // eslint-disable-line react-hooks/exhaustive-deps
  // 같은 방 안에서 그림자만 느는 전환은 조금 짧게(SHADOW_FADE_MS).
  const art = (url: string, entering: boolean) => {
    const cls = entering ? 'film__scene film__scene--in' : 'film__scene';
    if (url === ART[3]) { // 새벽: 배경 + 손잡은 다섯(몸 다섯 띠 + 팔 여덟, 이것들만 움직인다) + 앞 언덕. 떠나는 장면은 끝 상태로 두고 crossfade한다.
      const pct = (v: number, of: number) => `${(v / of) * 100}%`;
      // 한 조각: 그림 한 장(box)에서 세로 띠(clip)만 보이게 잘라 제자리에 둔다. 옮길 거리는 조각 크기의 %로 넘긴다(화면 크기와 무관).
      const part = ([x, y, w, h]: number[], p: { clip: number[]; tx: number; ty: number }) => ({
        left: pct(x, 1280), top: pct(y, 720), width: pct(w, 1280), height: pct(h, 720),
        clipPath: `inset(0 ${pct(x + w - p.clip[1], w)} 0 ${pct(p.clip[0] - x, w)})`, '--tx': pct(p.tx, w), '--ty': pct(p.ty, h),
      }) as CSSProperties;
      const receding = recede.current.ms > 0;
      return (
        <div key={url} className={`${cls} film__stage${receding ? (entering ? ' film__stage--recede' : ' film__stage--recede film__stage--done') : ''}`} data-testid="film-stage"
          style={{ '--recede-ms': `${recede.current.ms}ms`, '--recede-hold': `${recede.current.hold}ms`, '--recede-haze': DAWN_HAZE } as CSSProperties}>
          <img className="film__stage-bg" src={url} alt="" draggable={false} />
          {DAWN.people.map((p) => <img key={p.who} className="film__part" data-part="body" src={scene3g} alt="" draggable={false} style={part(DAWN.box, p)} />)}
          {/* 팔: 제 몸과 같이 옮겨 가며(맞잡았던 손이 떨어진다) 어깨(origin)를 축으로 몸 쪽으로 조금 내려오고 살짝 준다 */}
          {DAWN.arms.map((a) => (
            <img key={a.who + a.side} className="film__part" data-part="arm" src={a.side === 'r' ? scene3r : scene3l} alt="" draggable={false}
              style={{ ...part(DAWN.armBox, a), transformOrigin: `${pct(a.origin[0] - DAWN.armBox[0], DAWN.armBox[2])} ${pct(a.origin[1] - DAWN.armBox[1], DAWN.armBox[3])}`, '--rot': `${a.rot}deg`, '--len': a.len } as CSSProperties} />
          ))}
          <img className="film__front" src={scene3f} alt="" draggable={false}
            style={{ left: pct(DAWN_FRONT.x, 1280), top: pct(DAWN_FRONT.y, 720), width: pct(DAWN_FRONT.w, 1280), height: pct(DAWN_FRONT.h, 720) }} />
          <div className="film__haze" />
        </div>
      );
    }
    return (
      <img key={url} className={cls} src={url} alt="" draggable={false}
        style={entering && ROOM.includes(url) && ROOM.includes(shown.prev) ? { animationDuration: `${SHADOW_FADE_MS}ms` } : undefined} />
    );
  };
  return (
    <div className="film" data-testid="confession-film" data-scene={cue.scene} data-dim={cue.dim || undefined} data-ending={cue.ending || undefined}
      style={{ '--film-end': `${FILM_END_MS}ms`, '--film-fade': `${FILM_FADE_MS}ms` } as CSSProperties} aria-hidden="true">
      <div className="film__frame">
        {shown.prev && art(shown.prev, false)}
        {art(shown.cur, true)}
        <div className="film__grain" />
        <div className="film__dust film__dust--a" />
        <div className="film__dust film__dust--b" />
        <div className="film__dust film__dust--c" />
        <div className="film__scratch"><i /></div>
        <div className="film__flicker" />
        <div className="film__vignette" />
      </div>
      {/* 화면 네 귀의 꺾쇠 — 게임 패널과 같은 계기판 틀 안에서 기록을 재생하는 느낌 */}
      <svg className="film__hud" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
        <path d="M28 72 V28 H72 M1208 28 H1252 V72 M1252 648 V692 H1208 M72 692 H28 V648" />
      </svg>
      {cue.burst > 0 && <div key={`burst${cue.burst}`} className="film__static" data-testid="film-static" />}
    </div>
  );
}
