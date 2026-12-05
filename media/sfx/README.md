# 서버 효과음(sfx 애셋) 원본

`tools/roomkit/author.mjs`의 sfx 애셋은 파일 없이 정의되고(플레이스홀더), 파일은 손으로 올려 붙인다. 정의를 다시 적용해도 붙은 파일은 지워지지 않는다(`preserveMediaFile`).

```sh
rk upload media/sfx/<파일> --set <sfx 키> --theme '행성탈출'
```

| 파일 | sfx 키 | 출처·가공 |
|---|---|---|
| `wrong.mp3` | 오답음 — 기기가 바로 낸다(`site/src/assets/sfx/wrong.mp3`에 같은 파일). 서버 `sfx.wrong`에도 붙어 있다(미등록 이름 에러음) | ObsydianX "Interface SFX Pack 1" — `Ogg/Error_tones/style2/error_style_2_004.ogg` (CC0, https://obsydianx.itch.io/interface-sfx-pack-1). 앞뒤 무음을 자르고(-50dB) 최대 음량을 -8dB로 맞춰 mp3로 바꿈. 약 0.53초. 2026-11-11 |
| `brainwave-signal.mp3` | `sfx.brainwave-signal` — 뇌파 전송의 "재활성화를 시도합니다"~"전송이 완료되었습니다" 사이 7초 | "[Free SFX] 신호음 효과음 다운로드"(Downloads)의 2~9초 구간을 잘라 앞뒤 10ms 페이드만 걸었다(음량은 그대로, 약 -20.7 LUFS·최대 -5.5dBFS). 약 7초. 2026-11-14 |

탈출 엔딩 전원 차단 소리(`site/src/assets/sfx/shutdown.mp3`)는 같은 "[Free SFX] 신호음 효과음 다운로드"의 2~9.8초를 잘라 끝 1.5초를 페이드아웃했다(2026-11-16). 서버를 거치지 않고 메인이 fx shutdown을 받을 때 낸다(`playSfx('shutdown')`).

화면 조작음(타자·지우기·입력·파일 열기·장 넘기기)과 암호 오답음은 서버를 거치지 않고 사이트가 낸다: `site/src/assets/sfx/`, `site/src/components/ui/sfx.ts`. 오답음을 바꾸면 두 곳(이 폴더·사이트)을 같이 바꾼다.
