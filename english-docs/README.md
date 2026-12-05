# 영어판 인쇄 문서

문서 하나에 폴더 하나. 인쇄할 때는 각 폴더의 **PDF·PNG**를 쓴다.

```
english-docs/
├─ 01-rules/          주의사항 (Before You Begin) — A4 3쪽
├─ 02-lily-notes/     릴리의 팀원 관찰 기록 — 바인더 속지 95×171 mm, 표지 + 5장
├─ 03-noah-journal/   노아 일지 (문제 12 → BRAIN) — 바인더 속지 95×171 mm, 5장
├─ 04-eva-join/       에바 JOIN 문제지 — join-en.png (original.webp = 한국어 원본)
├─ 05-cube-poster/    큐브 포스터 (SPACESHIP MOVEMENT) — poster-en.png, A4 300dpi (original.png = 한국어 원본)
├─ assets/            로고(planet-escape.svg, puple-logo.png), 공통 머리글 brand.css
└─ build.mjs          txt → html → pdf
```

## 고치는 법

- **01~03:** 폴더의 `.txt`(원고)를 고친 뒤 `node english-docs/build.mjs` — 세 문서의 `.html`·`.pdf`를 다시 만든다. 표기법은 각 txt 맨 위 `#` 줄에 적혀 있다. 노아 일지는 build가 경로(BRAIN)와 형광펜 밖 방향 단어를 검사해 경고한다. 모양(글꼴·크기·여백)은 `.html`의 `<style>`에서 바꾼다(build는 `<head>`를 그대로 둔다).
- **05:** 글자 자리·문구는 `make_en.py`에서 고친 뒤 `python -I -X utf8 english-docs/05-cube-poster/make_en.py`.
- 실물 사진 기준: 02·03은 6공 바인더 속지(릴리 = 크림색 줄지·보라 물결 밑줄·인물 스티커 자리, 노아 = 흰 줄지·초록 형광펜). 로고는 01에만 넣는다(02·03은 게임 속 소품).

용어: `../docs/english-glossary.md` · 번역 대상 목록: `../docs/english-translation-targets.md`
