# 시험판 조각만 다시 만들어 논리도 페이지에 바꿔 끼움 (힌트폰 폴더 어디서든: python -X utf8 src/proto_swap.py)
# build.sh 전체를 돌리면 에셋 목록 썸네일처럼 스크립트에 없는 부분이 빠지므로, 시험판만 고칠 땐 이걸 씀.
# src/proto_part.json 이 지금 페이지에 들어 있는 조각과 같아야 함 (다르면 assert).
import json, pathlib, subprocess, sys
SP = pathlib.Path(__file__).resolve().parent; HP = SP.parent
page, part = HP / '힌트폰_논리도.html', SP / 'proto_part.json'
old = json.loads(part.read_text(encoding='utf-8')); s = page.read_text(encoding='utf-8')
for k in ('css', 'html', 'js'): assert s.count(old[k]) == 1, f'{k}: 페이지 속 조각이 proto_part.json과 다름'
subprocess.run([sys.executable, '-X', 'utf8', str(SP / 'proto.py'), '.', str(part)], cwd=HP, check=True)
new = json.loads(part.read_text(encoding='utf-8'))
for k in ('css', 'html', 'js'): s = s.replace(old[k], new[k])
page.write_bytes(s.encode('utf-8')); print('proto swapped')  # 줄바꿈은 LF로 (CRLF면 phone 빌드가 원본 연동 지점을 못 찾음)
