import {
  RoomKitProvider,
  useRoomKit,
  useRoomKitEvent,
  useRoomKitMessage,
} from '@roomkit/helper-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mountOriginalHintphone } from './originalRuntime';
import type { HintData, PlayerConnect, PlayerRenderer, Quest } from './playerTypes';

let sequence = 0;
const requestId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `phone-${Date.now().toString(36)}-${++sequence}`;
const errors: Record<string, string> = {
  unknown_code: 'That code is not registered.',
  unknown_hint: 'Content not found.',
  invalid_step: 'That step cannot be shown.',
  not_hint_device: 'Please check the hint phone connection.',
  session_not_running: 'The session has not started, or it is paused or over.',
};
// 힌트 단계 그림(tools/roomkit/hint-images/) — 서버 그림 주소는 서명이 만료되므로 같은 파일을 빌드에 넣어 둔다(phone.hints step.image = 파일 이름).
const HINT_IMAGES = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../../tools/roomkit/hint-images/*.png', { eager: true, query: '?url', import: 'default' }),
  ).map(([path, url]) => [path.split('/').pop()!, url]),
);
/** 서버가 보낸 힌트 데이터(phone.hints) 사본 — 새로고침 뒤 서버 응답 전에도 코드가 바로 열리게. */
const HINT_CACHE = 'pe.hintData';
const parseHints = (text: unknown): HintData | null => {
  try {
    const d = JSON.parse(String(text));
    return Array.isArray(d?.hints) && d.codes && typeof d.codes === 'object' ? d : null;
  } catch {
    return null;
  }
};
/** 연결된 동안 힌트 데이터가 이 시간(ms) 안에 오지 않으면 다시 청한다. */
const HINT_DATA_RETRY_MS = 15000;
export function App() {
  return (
    <RoomKitProvider
      options={{
        lockdown: import.meta.env.PROD,
        // 남은 시간은 아래에서 직접 1초마다 묻는다(값이 같아도 매번 받아야 일시정지를 알아챈다).
        timerPollMs: false,
        // 힌트폰에서 재생되는 대사(2부 지도 창을 눌렀을 때의 비아 줄)의 자막을 받아 비아 파형을 켜고 끈다. Player 자막 상자는 그리지 않는다.
        renders: { subtitle: true },
        states: ['phone.quest'],
        messages: [
          'fx',
          'ui.reset',
          'phone.chat',
          'phone.bonus',
          'phone.hints',
          'phone.pace',
        ],
      }}
    >
      <PlayerPhone />
    </RoomKitProvider>
  );
}
function PlayerPhone() {
  const rk = useRoomKit(),
    current = useRef(rk);
  current.current = rk;
  const host = useRef<HTMLDivElement>(null),
    view = useRef<PlayerRenderer | null>(null);
  const hintTimer = useRef<number | undefined>(undefined),
    bonusTimer = useRef<number | undefined>(undefined);
  const bonusRequest = useRef('');
  // 이번 연결에서 힌트 데이터(phone.hints)를 받았는지 — 끊겼다 다시 붙으면 다시 청한다.
  const hintsFresh = useRef(false);
  // 제한 시간 종료(fx time-up): 맨 위 검은 덮개가 2초에 걸쳐 덮고 입력을 막는다. 서버가 이어서 phone.quest off(검은 화면)를 보내 새로고침에도 남는다. ui.reset이 걷는다.
  const [timeUp, setTimeUp] = useState(false);
  const lastStep = useRef('');
  const clearHint = () => window.clearTimeout(hintTimer.current);
  const clearBonus = () => {
    window.clearTimeout(bonusTimer.current);
    bonusRequest.current = '';
  };
  const dropPending = () => {
    clearHint();
    clearBonus();
    current.current.hint.dismiss();
  };
  // 서버 응답이 ms 안에 오지 않으면 오류 문구를 보인다(then: 그 요청의 대기 상태 정리).
  const noReply = (ref: { current: number | undefined }, ms: number, text: string, then?: () => void) => {
    ref.current = window.setTimeout(() => {
      then?.();
      view.current?.error(text);
    }, ms);
  };
  const reset = () => {
    dropPending();
    current.current.hint.resetCounts();
    view.current?.reset();
    setTimeUp(false);
  };
  useLayoutEffect(() => {
    const connect: PlayerConnect = {
      attach(renderer) {
        view.current = renderer;
      },
      // 아래 둘은 힌트 데이터(phone.hints)가 아직 한 번도 오지 않았을 때만 쓰는 옛 서버 경로다. 데이터가 있으면 화면이 기기에서 바로 연다.
      submitHint(code) {
        clearHint();
        current.current.hint.submit(code);
        noReply(hintTimer, 10000, 'No response. Check the connection and try again.');
      },
      hintStep(answer) {
        clearHint();
        if (answer) current.current.hint.showAnswer();
        else current.current.hint.next();
        noReply(hintTimer, 10000, 'No response. Please try again.');
      },
      hintImage: (name) => HINT_IMAGES[name] ?? null,
      // 기기에서 연 힌트도 세션 기록에 남긴다(응답을 기다리지 않는다). 코드는 트리거 이름에 싣는다 — 아래 hintUsed와 같은 이유.
      hintProgress(code, step) {
        current.current.trigger(step === 'answer' ? `phone:hint-answer:${code}` : `phone:hint-step:${code}:${step}`);
      },
      hintWrong(code) {
        current.current.trigger(`phone:hint-wrong:${code.replace(/[\s:]+/g, '').slice(0, 24)}`);
      },
      dismissHint: dropPending,
      submitPattern(pattern) {
        if (bonusRequest.current) return;
        const id = requestId();
        bonusRequest.current = id;
        current.current.trigger('phone:bonus-submit', {
          pattern,
          requestId: id,
        });
        noReply(
          bonusTimer,
          10000,
          'No response. Please try again.',
          clearBonus,
        );
      },
      sendChat(text) {
        current.current.trigger('phone:chat', { text });
      },
      hintUsed(code) {
        // 코드는 트리거 이름에 싣는다(세션 로그에 payload가 남지 않아 ops/tools/report.mjs가 이름으로 센다).
        current.current.trigger(`phone:hint-used:${code}`);
      },
      codeSeen(codes) {
        current.current.trigger('phone:code-seen', { codes });
      },
      questTap(line) {
        current.current.trigger('phone:quest-tap', { line });
      },
    };
    const dispose = mountOriginalHintphone(host.current!, connect);
    view.current?.fit();
    let cached: string | null = null;
    try {
      cached = localStorage.getItem(HINT_CACHE);
    } catch {}
    const data = parseHints(cached);
    if (data) view.current?.hintData(data);
    return () => {
      clearHint();
      clearBonus();
      view.current = null;
      dispose();
    };
  }, []);
  useEffect(() => {
    const q =
      rk.state.name === 'phone.quest'
        ? (rk.state.payload as unknown as Quest)
        : null;
    if (lastStep.current !== (q?.step ?? 'default')) {
      dropPending();
      lastStep.current = q?.step ?? 'default';
    }
    view.current?.quest(q);
    view.current?.fit();
  }, [rk.state]);
  // 서버(Player) 남은 시간을 1초마다 받아 기준으로 넘긴다. 사이 시간은 화면이 기기 시계로 흘린다(player-adapter.js clock).
  // resync 없이 Player 스냅샷만 묻는다: 일시정지는 서버가 스냅샷으로 밀어 줘 값이 멈춘다. 실패하면 reject → 화면이 스스로 계속 흐른다.
  useEffect(() => {
    let alive = true;
    const pull = () =>
      current.current.helper
        ?.getRemainingTime()
        .then((ms) => alive && view.current?.clock(ms))
        .catch(() => {});
    pull();
    const id = window.setInterval(pull, 1000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  useEffect(
    () => view.current?.connection(rk.bridge === 'connected'),
    [rk.bridge],
  );
  // 연결될 때마다 힌트 데이터를 통째로 청한다(phone:hint-data → phone.hints). 연결된 채로 안 오면 HINT_DATA_RETRY_MS마다 다시.
  useEffect(() => {
    hintsFresh.current = false;
    if (rk.bridge !== 'connected') return;
    const ask = () => !hintsFresh.current && current.current.trigger('phone:hint-data');
    ask();
    const id = window.setInterval(ask, HINT_DATA_RETRY_MS);
    return () => window.clearInterval(id);
  }, [rk.bridge]);
  useRoomKitMessage('phone.hints', (payload) => {
    const data = parseHints(payload.data);
    if (!data) return;
    hintsFresh.current = true;
    try {
      localStorage.setItem(HINT_CACHE, String(payload.data));
    } catch {}
    view.current?.hintData(data);
  });
  // 파형은 비아가 말할 때만 움직인다: 자막이 있어도 화자가 비아(sp-vea)가 아니면(노아·알렉스 등 다른 사람의 대사) 움직이지 않는다(2026-11-14).
  // 영어판: 음성은 한국어라 그 줄의 글(HTML의 textContent)을 파형 옆 자막으로 넘긴다.
  useEffect(() => {
    const html = rk.subtitle?.html ?? '';
    const on = /\bsp-vea\b/.test(html);
    view.current?.talk(on, on ? (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').trim() : '');
  }, [rk.subtitle]);
  useRoomKitEvent('hint', (hint) => {
    clearHint();
    view.current?.hint(hint);
  });
  useRoomKitEvent('hintError', (error) => {
    clearHint();
    view.current?.error(errors[error.reason] ?? 'The request could not be processed.');
  });
  useRoomKitMessage('fx', (payload) => {
    const name = String(payload.name);
    if (name === 'time-up') setTimeUp(true);
    else view.current?.fx(name, (payload.params ?? {}) as Record<string, unknown>);
  });
  useRoomKitMessage('ui.reset', reset);
  useRoomKitMessage('phone.chat', (payload) => {
    if (typeof payload.text === 'string') view.current?.chat(payload.text);
  });
  // 진행 속도 경고 기준(서버 phone.pace) — 늦었는지는 화면이 남은 시간과 비교해 정한다(player-adapter.js pace).
  useRoomKitMessage('phone.pace', (payload) => {
    view.current?.pace(String(payload.kind ?? ''), Number(payload.needMs) || 0);
  });
  useRoomKitMessage('phone.bonus', (payload) => {
    if (!bonusRequest.current || payload.requestId !== bonusRequest.current)
      return;
    clearBonus();
    view.current?.bonus(
      payload.solved === true,
      typeof payload.html === 'string' ? payload.html : '',
    );
  });
  return (
    <>
      <div ref={host} data-hintphone-root="player" />
      {timeUp && <div className="phone-timeup" data-time-up aria-hidden="true" />}
    </>
  );
}
