import { useRef } from 'react';

const clips = [
  {
    title: 'Futuristic Power Up',
    duration: '2.46초',
    description: '유리처럼 맑은 전자 상승음',
    author: 'RaptorMedia',
    source: 'https://audiojungle.net/item/futuristic-power-up/20415601',
    audio: 'https://previews.customer.envatousercontent.com/files/231167078/preview.mp3',
  },
  {
    title: 'Electronic Battery Charge',
    duration: '1.96초',
    description: '전압이 차오르는 전자 충전음',
    author: 'urbazon',
    source: 'https://audiojungle.net/item/electronic-battery-charge/4751324',
    audio: 'https://previews.customer.envatousercontent.com/files/56603398/preview.mp3',
  },
  {
    title: 'Power Up',
    duration: '1.91초',
    description: '짧은 시스템 전원 켜짐 효과음',
    author: 'ArcticSFX',
    source: 'https://audiojungle.net/item/power-up/52714636',
    audio: 'https://previews.customer.envatousercontent.com/files/501829279/preview.mp3',
  },
];

export function BootSoundsPage() {
  const players = useRef<HTMLUListElement>(null);

  function pauseOtherClips(active: HTMLAudioElement) {
    players.current?.querySelectorAll('audio').forEach((player) => {
      if (player !== active) player.pause();
    });
  }

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-8 text-neutral-100 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-semibold">부팅 효과음 비교</h1>
          <a className="text-sm text-neutral-300 underline underline-offset-4" href="#/screens?id=main-standby">
            전원 대기 화면
          </a>
        </header>
        <ul ref={players} className="space-y-3">
          {clips.map((clip) => (
            <li key={clip.source} className="space-y-3 rounded-lg border border-neutral-700 bg-neutral-900 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-medium">{clip.title}</h2>
                <span className="text-sm tabular-nums text-neutral-300">{clip.duration}</span>
              </div>
              <p className="text-sm text-neutral-300">{clip.description}</p>
              <audio
                controls
                preload="metadata"
                aria-label={clip.title + ' 미리듣기'}
                className="block w-full"
                src={clip.audio}
                onPlay={(event) => pauseOtherClips(event.currentTarget)}
              />
              <p className="text-xs text-neutral-300">
                <a className="underline underline-offset-4" href={clip.source} target="_blank" rel="noreferrer">
                  AudioJungle · {clip.author} 상품 보기
                </a>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
