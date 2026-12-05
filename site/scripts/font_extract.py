"""폰트 zip을 빈 디렉터리에 푼다(신뢰하지 않는 입력 — 경로는 버리고 파일 이름만, 폰트 확장자만).

사용: python -I font_extract.py <zip> <dest-dir>
"""
import os
import sys
import unicodedata
import zipfile

ALLOWED = {'.ttf', '.otf', '.ttc'}
MAX_BYTES = 64 * 1024 * 1024


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    src, dest = sys.argv[1], sys.argv[2]
    os.makedirs(dest, exist_ok=True)
    with zipfile.ZipFile(src) as z:
        for info in z.infolist():
            if info.is_dir():
                continue
            # 디렉터리 성분은 버린다(zip slip 방지). 한글 이름은 NFC로 맞춘다.
            name = unicodedata.normalize('NFC', os.path.basename(info.filename.replace('\\', '/')))
            ext = os.path.splitext(name)[1].lower()
            if not name or name.startswith('.') or ext not in ALLOWED:
                print(f'skip   {info.filename!r}')
                continue
            if info.file_size > MAX_BYTES:
                print(f'skip   {name} (too large: {info.file_size})')
                continue
            out = os.path.join(dest, name)
            with z.open(info) as r, open(out, 'wb') as w:
                w.write(r.read(MAX_BYTES + 1)[:MAX_BYTES])
            print(f'write  {name} ({info.file_size:,} bytes)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
