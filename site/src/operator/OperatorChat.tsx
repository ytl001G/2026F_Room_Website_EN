import { useEffect, useRef, useState, type FormEvent } from 'react';
import { RoomKitClient } from '@roomkit/client';
import { RoomKitProvider, useRoomKit, useRoomKitMessage } from '@roomkit/helper-react';

interface Line { from: 'player' | 'op'; text: string; at: number }

const parseLog = (raw: unknown): Line[] | null => {
  if (typeof raw !== 'string') return null;
  try { return JSON.parse(raw); } catch { return null; } // 깨진 기록은 무시 — 다음 갱신이 바로잡는다
};

/**
 * 운영자 채팅 창: 힌트폰 채팅만 주고받는다. 대화 기록은 서버(vars.chatLog)가 쥐고 op.chat으로 통째로 보낸다 — 창을 새로 열어도 이어진다.
 * - 브라우저(`?op=1`): Player 없이 기기 코드 OPER로 지금 세션에 직접 붙는다(테스트 세션은 `&code=<rk-…>`, 다른 서버는 `&server=<origin>`).
 * - Player(`?op=player` — 운영자 채팅 기기의 시작 웹사이트): Player가 이미 그 기기라 Helper로 주고받는다(두 번째 연결을 열지 않는다).
 */
export function OperatorChat() {
  return new URLSearchParams(window.location.search).get('op') === 'player' ? (
    <RoomKitProvider options={{ lockdown: false, messages: ['op.chat'], timerPollMs: false }}>
      <HelperChat />
    </RoomKitProvider>
  ) : (
    <ClientChat />
  );
}

function HelperChat() {
  const rk = useRoomKit();
  const [log, setLog] = useState<Line[]>([]);
  useRoomKitMessage('op.chat', (p) => {
    const next = parseLog(p.log);
    if (next) setLog(next);
  });
  useEffect(() => {
    rk.trigger('op:sync'); // 반환값을 effect 정리 함수로 돌려주면 React가 호출하다 죽는다(검은 화면)
  }, [rk]);
  return <ChatView log={log} online statusText="연결됨" onSend={(text) => rk.trigger('op:reply', { text })} />;
}

function ClientChat() {
  const [log, setLog] = useState<Line[]>([]);
  const [status, setStatus] = useState('connecting');
  const [running, setRunning] = useState(false);
  const client = useRef<RoomKitClient | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = new RoomKitClient({
      serverUrl: q.get('server') ?? window.location.origin,
      deviceCode: q.get('code') ?? 'OPER',
      deviceName: 'operator',
      persistTestCode: false,
      // 창은 늘 켜 둔다: 세션이 없거나 끝나도(코드가 아직 없음·세션 종료는 치명 오류) 3초마다 다시 붙어 다음 세션으로 이어진다.
      retryOnFatalError: true,
      fatalRetryDelayMs: 3000,
    });
    client.current = c;
    c.on('status', (s) => setStatus(s));
    c.on('welcome', () => c.trigger('op:sync'));
    // 시작 전(대기)에 붙었으면 시작되는 순간 다시 받는다. 화면의 대화는 끊겨도 지우지 않는다 — 새 세션에 붙으면 그 세션 기록으로 바뀐다.
    c.on('sessionState', (st) => {
      const on = st.state === 'running' || st.state === 'paused';
      setRunning(on);
      if (on) c.trigger('op:sync');
    });
    c.on('message', (payload, cmd) => {
      const next = cmd.messageName === 'op.chat' ? parseLog(payload.log) : null;
      if (next) setLog(next);
    });
    c.on('play', (_cmd, done) => done());
    c.on('navigate', (_url, _cmd, done) => done());
    c.connect();
    return () => c.disconnect();
  }, []);

  const online = status === 'connected';
  return (
    <ChatView
      log={log}
      online={online}
      statusText={!online ? '세션을 기다리는 중…' : running ? '연결됨' : '연결됨 · 세션 시작 전'}
      onSend={(text) => client.current?.trigger('op:reply', { text })}
    />
  );
}

function ChatView({ log, online, statusText, onSend }: { log: Line[]; online: boolean; statusText: string; onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' }); // 새 Chromium은 Promise를 돌려준다 — effect 정리 함수로 돌려주면 안 된다
  }, [log]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || t.length > 1000 || !online) return;
    onSend(t);
    setText('');
  };

  return (
    <main className="op-chat">
      <header className="op-chat__head">
        <span>힌트폰 채팅</span>
        <span className="op-chat__status" data-on={online}>{statusText}</span>
      </header>
      <div className="op-chat__log" role="log" aria-label="힌트폰 채팅">
        {log.map((m, i) => (
          <div key={i} className="op-chat__msg" data-from={m.from}>
            <span>{m.text}</span>
            <time>{new Date(m.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</time>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <form className="op-chat__form" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="힌트폰에 보낼 답장" aria-label="답장" maxLength={1000} autoFocus />
        <button type="submit" disabled={!text.trim() || !online}>보내기</button>
      </form>
    </main>
  );
}
