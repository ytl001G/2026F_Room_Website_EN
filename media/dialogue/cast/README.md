# 비아·노아·릴리 녹음

[행성·탈출 녹음 대본](https://app.notion.com/p/40ebdb91743d81a39ec5e3c18a5294b7)(2026-11-08판)의 번호와 `<화자>/<번호>.mp3`가 대응한다(2026-11-09 녹음, MP3 48 kHz). [대본.tsv](대본.tsv)는 연결 때 자막 검증에 쓴다.

`tools/roomkit/author.mjs`의 비아·노아·릴리 대사 줄은 자막 글(문장부호·공백 무시)로 대본.tsv의 번호를 찾아 녹음을 붙인다(`tools/roomkit/cast-audio.mjs`). 한 번호와 같지 않으면 대본 순서로 이어지는 번호 2~4개를 이어 비교하고, 맞으면 녹음을 이어 붙여 한 줄로 재생한다(노아 2부 기록 낭독). 자동 대조 대신 번호를 정하려면 줄에 `rec`를 단다.

```sh
node tools/roomkit/author.mjs --plan-cast-audio
node tools/roomkit/author.mjs --link-cast-audio --theme '행성탈출'
```

첫 명령은 로컬에서 녹음·대본·대사 정의를 대조한다(서버를 건드리지 않음). 연결 명령은 정의가 먼저 올라간 테마가 필요하다.
