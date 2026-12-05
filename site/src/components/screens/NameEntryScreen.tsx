import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ANSWERS } from '../../game/triggers';
import { EntryLogo, GoGlyph, useShake } from './mainParts';
import { HintCodeSlot } from '../ui/HintCode';
import { hangulToKeys } from '../ui/CodeBoxes';
import { NAME_MAX } from '../../game/defaults';

/**
 * 이름 입력(프롤로그·신원 확인)은 영문 대문자만 받는다. 자판이 한글 상태여도 같은 키의 영문으로 받고(ㅁ → A, 두벌식 키 위치),
 * 소문자는 대문자로 바꾸며 나머지(숫자·기호·공백)는 버린다.
 */
export const upperLatin = (value: string) => hangulToKeys(value).toUpperCase().replace(/[^A-Z]/g, '').slice(0, NAME_MAX);
/** 전환부 실행자 신원 확인 안내(lines.md 8-01). */
export const PROJECT_ID_TEXT = 'Verifying identity to run Project ESCAPE.';

/**
 * 이름 입력(§4.1, 디자인 PDF p3). prologue: 프롤로그 첫 화면 / project-id: 전환부 『탈출』 프로젝트 실행자 신원 확인(위에 한 줄 더 — lines.md 8-01).
 * project-id: 남색 바탕, 위쪽 회색 로고, "사용자 이름 입력", 넓은 둥근 입력칸("(TYPE)"). 엔터 또는 입력칸 끝의 화살표로 제출한다.
 * prologue(2026-11-11): 입력칸 뒤에 큰 로고를 어둡게 깔고 제목·화살표 없이 입력칸("이름을 입력하세요.")만 둔다. 실물 키보드로 치고 Enter로 제출한다
 * (메인 컴퓨터는 화면 키보드 없음 — 2026-11-13). 입력은 영문 대문자만(upperLatin).
 * 판정은 GameApp(`nameToPerson`)이 하고, 등록되지 않은 이름이면 `error`로 돌려준다 → 입력칸이 빨갛게 흔들리고 아래에 빨간 글자.
 * (안내 음성 "안녕하세요? 이름을 입력해 주세요."는 서버 대사가 맡는다.)
 * `debug`(디버그 모드)면 **정답 처리** 버튼: prologue는 릴리, project-id는 에바를 넣는다.
 * `prompt`가 false면 로고만 보인다(프롤로그: 부팅 뒤 서버가 잠깐 쉬었다 "이름을 입력해 주세요."를 읽는 동안). true가 되면 안내와 입력칸이 페이드인한다.
 */
export function NameEntryScreen({
  mode = 'prologue',
  onSubmit,
  error,
  busy = false,
  debug = false,
  prompt = true,
  confirmed,
  children,
}: {
  mode?: 'prologue' | 'project-id';
  prompt?: boolean;
  /** 제출한 이름을 입력칸에 그대로 두고 깜박인다(서버 인사 "○○ 님, 반갑습니다."가 나오는 동안). 입력은 잠긴다. */
  confirmed?: string;
  onSubmit?: (name: string) => void;
  error?: string;
  busy?: boolean;
  debug?: boolean;
  children?: ReactNode;
}) {
  const [name, setName] = useState('');
  // 한글 입력기 조합 중의 글자(잠깐 그대로 보인다). 조합이 시작되면 바로 끝내게 해(blur → focus) 키 하나씩 영문으로 바꾼다
  // — 한글 상태로 쳐도 음절로 뭉치지 않고 E·V·A처럼 들어간다.
  const [composing, setComposing] = useState<string | null>(null);
  const refocusing = useRef(false);
  const flushComposition = (el: HTMLInputElement) => {
    if (refocusing.current) return;
    refocusing.current = true;
    window.setTimeout(() => {
      el.blur();
      el.focus({ preventScroll: true });
      refocusing.current = false;
    }, 0);
  };
  const commitRaw = (raw: string) => {
    setComposing(null);
    setName(upperLatin(raw));
    setTypedSince(true);
  };
  // 제출할 때마다 늘어난다: 같은 오류 문구가 이어져도 다시 흔들린다. 다시 타자를 치면 빨간 테두리를 걷는다.
  const [attempt, setAttempt] = useState(0);
  const [typedSince, setTypedSince] = useState(false);
  const send = () => {
    if (busy || !name.trim()) return;
    setAttempt((n) => n + 1);
    setTypedSince(false);
    onSubmit?.(name.trim());
    setName('');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send();
  };
  /** 프롤로그: 제목·화살표 없이 큰 로고 위 입력칸만(Enter로 제출). */
  const prologue = mode === 'prologue';
  const wrong = Boolean(error) && !typedSince;
  const shake = useShake(Boolean(error) && attempt > 0, attempt);
  const answer = mode === 'project-id' ? ANSWERS.name2 : ANSWERS.name1;
  return (
    <section className="mm-screen mm-entry" data-screen="name-entry" data-mode={mode} data-prompt={prompt ? 'shown' : 'waiting'}>
      <EntryLogo />
      {prompt && (
        // 안내·입력칸은 한 묶음으로 페이드인한다(입력칸의 오답 흔들림 애니메이션과 겹치지 않게 감싸는 상자에만 건다).
        <div className="mm-reveal">
          {/* 프롤로그는 제목 없이 입력칸 안내("이름을 입력하세요.")만 둔다. */}
          {!prologue && (
            <div className="mm-prompt">
              {mode === 'project-id' && <h1 className="mm-prompt__sub">{PROJECT_ID_TEXT}</h1>}
              <p className="mm-prompt__title">Enter user name</p>
            </div>
          )}
          <form className="mm-field" data-confirmed={confirmed ? 'true' : undefined} data-state={wrong ? 'wrong' : undefined} data-shake={wrong ? shake : undefined} onSubmit={submit}>
            <input
              className="mm-field__input"
              aria-label="Name"
              placeholder={prologue ? 'Enter your name.' : '(TYPE)'}
              value={confirmed ?? composing ?? name}
              onChange={(e) => {
                if ((e.nativeEvent as InputEvent).isComposing) {
                  setComposing(e.target.value);
                  flushComposition(e.target);
                  return;
                }
                commitRaw(e.target.value);
              }}
              onCompositionUpdate={(e) => flushComposition(e.currentTarget)}
              onCompositionEnd={(e) => commitRaw(e.currentTarget.value)}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              lang="en"
              spellCheck={false}
              disabled={busy || Boolean(confirmed)}
            />
            {/* 프롤로그는 Enter로 제출한다 — 입력칸 끝 엔터 키캡(엔터 화살표 그림 — 이름을 치면 밝아진다). */}
            {prologue && !confirmed && <kbd className="mm-enter-key" aria-hidden="true" data-ready={name ? true : undefined}><GoGlyph /></kbd>}
            {!prologue && (
              <button type="submit" className="mm-go" aria-label="Submit" disabled={busy}>
                <GoGlyph />
              </button>
            )}
          </form>
        </div>
      )}
      {prompt && error && (
        <p className="mm-below mm-below--error" role="alert" data-testid="name-error" key={attempt}>
          {error}
        </p>
      )}
      {/* 힌트 코드: 프롤로그·신원 확인 모두 화면 우하단. */}
      {(prompt || !prologue) && <HintCodeSlot name="name" />}
      {debug && (
        <div className="mn-debug mm-debug" aria-label="테스트 버튼">
          <button type="button" className="mn-btn" disabled={busy} onClick={() => onSubmit?.(answer)}>
            정답 처리: {answer}
          </button>
        </div>
      )}
      {children}
    </section>
  );
}
