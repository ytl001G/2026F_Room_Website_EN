# 오메가 무전 음원

[오메가 녹음 대본](https://app.notion.com/p/40fbdb91743d8185b902e7c55d925885)의 번호와 `OMG_<번호>.wav`가 대응한다. [대사 TXT](오메가_대사.txt)는 연결 시 자막 검증에 사용한다.

26행성일 통신 기록의 오메가 대사 10-28·29, 10-32·33, 10-35·36은 각각 별도의 재생 줄이다. 오메가 WAV 15개를 15개 대사 줄에 연결한다.

```sh
node tools/roomkit/author.mjs --plan-omega-audio
node tools/roomkit/author.mjs --link-omega-audio --theme '테스트 테마 이름'
```

첫 명령은 로컬에서 WAV와 대사를 대조한다. 연결 명령은 RoomKit CLI 로그인과 같은 브랜치의 이벤트·웹 화면이 반영된 테스트 테마가 필요하다.
