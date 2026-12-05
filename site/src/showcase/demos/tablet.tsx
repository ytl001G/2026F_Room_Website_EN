import { useState, type CSSProperties, type ReactNode } from 'react';
import { DocumentDialog, HomeScreen, LoginScreen, MainDatabaseScreen, PasswordDialog, SystemMessageDialog, VeaTurnNotice, type FileItem, type PasswordResult } from '../../components';
import { docIcon } from '../../components/screens/HomeScreen';
import { isPart2, roomContent, SECURITY_LOCK } from '../../game/content';
import type { Room } from '../../game/types';
import { useVoicePreview } from '../useVoicePreview';
import { HintCodeProvider } from '../../components/ui/HintCode';
import { HINT_CODE_STEPS } from '../hintCodePreview';

/**
 * 태블릿 공통 디자인(tablet.pdf) 미리보기: 로그인 ×5·바탕화면 ×5·문서 창·암호 입력창. 서버에 트리거를 보내지 않는다.
 * 폭 미리보기: 주소 끝에 `&w=960`(4:3)~`&w=1560`(19.5:9)을 붙이면 그 논리 폭으로 그린다(기본 1280).
 */

type PersonRoom = Exclude<Room, 'main'>;

/** 해시의 `w`(논리 폭). */
function probeWidth() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const w = Number(q.get('w'));
  return w >= 960 && w <= 1560 ? Math.round(w) : 1280;
}

/** 논리 폭을 바꿔 그린다(StageFrame처럼 --np-screen-w만 바꾼다). 1280보다 넓으면 미리보기 틀에 맞춰 줄인다. */
function WidthProbe({ children }: { children: ReactNode }) {
  const w = probeWidth();
  if (w === 1280) return <>{children}</>;
  const scale = Math.min(1, 1280 / w);
  return (
    <div style={{ width: 1280, height: 720, background: '#2b2b2b', overflow: 'hidden' }} data-probe-w={w}>
      <div style={{ width: w, height: 720, transform: `scale(${scale})`, transformOrigin: 'top left', '--np-screen-w': `${w}px`, '--np-screen-wn': String(w) } as CSSProperties}>{children}</div>
    </div>
  );
}

/** GameApp renderHome과 같은 규칙으로 바탕화면 항목을 만든다(읽음은 이 미리보기 안에서만). */
function deskItems(room: PersonRoom, stage: string, read: string[]): FileItem[] {
  return roomContent(room, stage)
    .filter((f) => !f.item.locked)
    .flatMap((f) =>
      f.docs.map((d) => ({
        id: d.id,
        name: d.desktopName ?? d.title,
        kind: 'file' as const,
        icon: docIcon(d),
        locked: Boolean(d.lock || d.locked) && d.kind !== 'transmit',
        dimmed: (d.disabledUntil === 'part2' ? !isPart2(stage) : d.disabledUntil === 'stage') && !d.disabledText,
        unread: [d.id, `code:${d.id}`].some((r) => f.required.includes(r) && !read.includes(r)),
        badge: d.badge ?? f.item.badge,
      })),
    );
}

/** 바탕화면 + 문서 창(파일을 누르면 열리고 닫으면 읽음). */
function DeskPreview({ room, stage: defaultStage, open = null, part2 = false, scrollTo }: { room: PersonRoom; stage: string; open?: string | null; part2?: boolean; scrollTo?: string }) {
  // 주소 끝 `&stage=p2-open` 등으로 다른 단계의 바탕화면(항목 수·자리)을 볼 수 있다.
  const stage = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('stage') ?? defaultStage;
  const [docId, setDocId] = useState<string | null>(open);
  const [read, setRead] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const docs = roomContent(room, stage).flatMap((f) => f.docs);
  const doc = docs.find((d) => d.id === docId) ?? null;
  const markRead = (id: string) => setRead((r) => (r.includes(id) ? r : [...r, id]));
  // 음성 문서: 열면 녹음이 나오고 낭독 문단이 강조된다(게임은 서버가 처음 한 번만 — 미리보기는 열 때마다).
  const voice = useVoicePreview(doc?.playTrigger, Boolean(doc));
  // 잠금 줄(알렉스 2부 통신 기록)을 누르면 게임처럼 암호 입력창을 띄운다. 정답이면 결과만 알린다(서버 없음).
  const [pw, setPw] = useState(false);
  const restoreLock = doc?.restoreLock;
  // 힌트 배지: 게임처럼 지금 단계의 자리 하나에만(문서 안 말소 줄 옆 → 암호창).
  const steps = HINT_CODE_STEPS[`${room}:${stage}`];
  const hint = steps ? (pw ? steps.password : doc && restoreLock ? steps.doc : steps.desk) : undefined;
  const body = (
      <HomeScreen
        person={room}
        items={deskItems(room, stage, read)}
        vea={part2}
        onOpen={(item) => {
          const d = docs.find((x) => x.id === item.id);
          if (!d) return;
          if (d.lock || d.locked || d.kind === 'exec' || d.kind === 'transmit') setNotice(`'${item.name}' — 실제 게임에서는 암호 입력창·전용 화면이 열립니다.`);
          else setDocId(d.id);
        }}
      >
        {doc && (
          <DocumentDialog
            open
            doc={doc}
            theme={room === 'noah' || room === 'ophelia' ? room : undefined}
            revealParagraph={scrollTo ? { id: scrollTo, nonce: 1 } : null}
            playing={voice.playing}
            highlightId={voice.highlightId}
            cube={{ canSolve: false, solved: false }}
            onRestoreLock={restoreLock ? () => setPw(true) : undefined}
            onClose={() => {
              markRead(doc.id);
              setDocId(null);
            }}
          />
        )}
        {restoreLock && (
          <PasswordDialog
            open={pw}
            title={restoreLock.title ?? doc?.title}
            theme={restoreLock.lock.theme}
            part={restoreLock.lock.part}
            layout={restoreLock.lock.layout}
            image={restoreLock.lock.image}
            maxLength={restoreLock.lock.maxLength}
            numeric={restoreLock.lock.numeric}
            answer={restoreLock.lock.answer}
            onResult={(r) => { if (r !== 'wrong') { setPw(false); setNotice('정답 — 실제 게임에서는 말소된 기록이 복구됩니다.'); } }}
            onClose={() => setPw(false)}
          />
        )}
        {notice && <SystemMessageDialog open title="미리보기" message={notice} onConfirm={() => setNotice(null)} />}
      </HomeScreen>
  );
  // 단계별 힌트가 있는 장면은 화면 탭의 배지 대신 그 단계의 배지를 쓴다.
  return <WidthProbe>{hint !== undefined ? <HintCodeProvider value={hint}>{body}</HintCodeProvider> : body}</WidthProbe>;
}

/** 로그인 화면 미리보기. password 모드는 칸에 직접 입력(정답이면 칸이 열림 색으로 바뀐 뒤 전송 대기). */
function LoginPreview({ room, mode = 'password', part = 1 }: { room: PersonRoom; mode?: 'password' | 'not-turn' | 'extra-locked' | 'direct' | 'disabled'; part?: 1 | 2 }) {
  const lock = roomContent(room, 'locked')[0]?.lock;
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [veaTurn, setVeaTurn] = useState<number | null>(null);
  const [n, setN] = useState(0);
  const onResult = (r: PasswordResult) => {
    if (r !== 'wrong') setPending(true);
  };
  return (
    <WidthProbe>
      <LoginScreen
        key={n}
        room={room}
        mode={mode}
        part={part}
        vea={part === 2}
        code={lock ? { answer: lock.answer, layout: lock.layout, maxLength: lock.maxLength, numeric: lock.numeric, onResult } : undefined}
        pending={pending}
        // 쇼케이스: 원판 손짓을 오래 기다리지 않게 3초(게임은 WHEEL_HINT_MS).
        wheelHintMs={3000}
        onLogin={() => setNotice(mode === 'direct' ? '로그인 → 바탕화면' : mode === 'not-turn' ? '아직 승인 순서가 아닙니다.' : '노아 님이 추가 잠금을 설정했습니다.')}
        onDisabledTouch={() => { if (veaTurn === null) setVeaTurn((c) => (c ?? 0) + 1); }}
      >
        {pending && (
          <button type="button" className="mn-btn" style={{ position: 'absolute', left: 24, bottom: 20, zIndex: 30 }} onClick={() => { setPending(false); setN((x) => x + 1); }}>
            (미리보기) 다시
          </button>
        )}
        {notice && <SystemMessageDialog open title="로그인" message={notice} onConfirm={() => setNotice(null)} />}
        {/* 2부 차례 아님: 알림창 대신 비아가 가운데로 날아와 말한다(게임과 같은 VeaTurnNotice — 말은 서버가 낸다). */}
        {veaTurn !== null && <VeaTurnNotice count={veaTurn} onDone={() => setVeaTurn(null)} />}
      </LoginScreen>
    </WidthProbe>
  );
}

export const LoginAlexDemo = () => <LoginPreview room="alex" />;
export const LoginOpheliaDemo = () => <LoginPreview room="ophelia" />;
export const LoginNoahDemo = () => <LoginPreview room="noah" />;
export const LoginEvaDemo = () => <LoginPreview room="eva" />;
export const LoginLilyDemo = () => <LoginPreview room="lily" />;

/** 로그인 화면의 다른 모드: 차례 아님·추가 잠금·승인된 방·2부 차례 아님. 주소 끝 `&mode=extra-locked&room=alex`로 바로 연다. */
export function LoginStatesDemo() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const [mode, setMode] = useState(() => (q.get('mode') ?? 'not-turn') as 'not-turn' | 'extra-locked' | 'direct' | 'disabled');
  // 추가 잠금 로그인 화면은 에바·릴리에만 뜬다(알렉스는 바탕화면 전체 사슬 — device_scenario 2.4) — 기본 에바.
  const room = (q.get('room') as PersonRoom | null) ?? (mode === 'disabled' ? 'noah' : mode === 'extra-locked' ? 'eva' : 'ophelia');
  return (
    <div style={{ position: 'relative' }}>
      <LoginPreview key={mode + room} room={room} mode={mode} part={mode === 'disabled' ? 2 : 1} />
      <label style={{ position: 'absolute', left: 24, top: 16, zIndex: 40, color: '#ccc', fontSize: 13 }}>
        모드{' '}
        <select aria-label="로그인 모드" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          <option value="not-turn">차례 아님</option>
          <option value="extra-locked">추가 잠금</option>
          <option value="direct">승인된 방(로그인 버튼)</option>
          <option value="disabled">2부 차례 아님</option>
        </select>
      </label>
    </div>
  );
}

export const DeskAlexDemo = () => <DeskPreview room="alex" stage="open" />;
export const DeskOpheliaDemo = () => <DeskPreview room="ophelia" stage="public" />;
export const DeskNoahDemo = () => <DeskPreview room="noah" stage="extra-cleared" />;
export const DeskEvaDemo = () => <DeskPreview room="eva" stage="open" />;
export const DeskLilyDemo = () => <DeskPreview room="lily" stage="open" />;
/** 2부: NEW 배지·V. */
export const DeskPart2Demo = () => <DeskPreview room="alex" stage="p2-locked" part2 />;

// ── 문서 창(paper) ──
export const PaperNoahMemoDemo = () => <DeskPreview room="noah" stage="extra-cleared" open="memo" />;
export const PaperEvaMemoDemo = () => <DeskPreview room="eva" stage="open" open="memo" />;
export const PaperEvaMemo2Demo = () => <DeskPreview room="eva" stage="open" open="memo2" />;
export const PaperEvaDesignDemo = () => <DeskPreview room="eva" stage="open" open="design" />;
export const PaperLilyMemoryDemo = () => <DeskPreview room="lily" stage="open" open="memory" />;
export const PaperLilyLastDemo = () => <DeskPreview room="lily" stage="open" open="last-record" />;
export const PaperCommDemo = () => <DeskPreview room="alex" stage="p2-locked" open="comm" part2 />;
/** 복구 뒤(p2-open): 말소 줄 자리에 제26행성일 기록. */
export const PaperComm2Demo = () => <DeskPreview room="alex" stage="p2-open" open="comm" part2 scrollTo="c2-3" />;

/** 암호 입력창(어두운 판): 알렉스 잠금 줄(칸 하나)·메인 보안 파일 ‘진짜진짜 기밀정보’(보안 절차 단계 그림 + 숫자 4칸). */
export function PasswordDarkDemo() {
  // 주소 `&kind=security`로 메인 보안 파일부터 볼 수 있다(스크린샷용).
  const [kind, setKind] = useState<'restore' | 'security'>(() => (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('kind') === 'security' ? 'security' : 'restore'));
  const [result, setResult] = useState<string | null>(null);
  const restore = roomContent('alex', 'p2-locked')[0].docs.find((d) => d.id === 'comm')!.restoreLock!;
  const lock = kind === 'restore' ? restore.lock : SECURITY_LOCK;
  const dialog = (
        <PasswordDialog
          key={kind}
          open
          title={kind === 'restore' ? restore.title : '진짜진짜 기밀정보'}
          centerTitle={kind === 'restore'}
          theme={lock.theme}
          part={lock.part}
          layout={lock.layout}
          image={lock.image}
          maxLength={lock.maxLength}
          numeric={lock.numeric}
          answer={lock.answer}
          onResult={(r) => r !== 'wrong' && setResult(r)}
          onClose={() => setResult('닫기')}
        />
  );
  const controls = (
    <>
      <label style={{ position: 'absolute', left: 24, top: 16, zIndex: 40, fontSize: 13, color: kind === 'security' ? '#fff' : undefined }}>
        잠금{' '}
        <select aria-label="암호 입력창 종류" value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setResult(null); }}>
          <option value="restore">알렉스 2부 잠금 줄</option>
          <option value="security">메인 보안 파일</option>
        </select>
      </label>
      {result && <SystemMessageDialog open message={`결과: ${result}`} onConfirm={() => setResult(null)} />}
    </>
  );
  return (
    <WidthProbe>
      {kind === 'restore' ? (
        <HomeScreen person="alex" items={deskItems('alex', 'p2-locked', [])} vea>
          {dialog}
          {controls}
        </HomeScreen>
      ) : (
        <MainDatabaseScreen items={roomContent('main', 'p2-security-ready')[0].docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file', tag: '실행', locked: Boolean(d.lock) }))} vea>
          {dialog}
          {controls}
        </MainDatabaseScreen>
      )}
    </WidthProbe>
  );
}

