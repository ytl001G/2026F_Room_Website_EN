"""서브셋에 넣을 글자 목록을 만든다(pyftsubset --unicodes-file 형식: 줄마다 U+XXXX).

글자 = ASCII + 자주 쓰는 문장부호·기호 + KS X 1001 한글 2350자 + 인자로 받은 파일·디렉터리(.ts/.tsx/.mjs/.md/.css/.html)에 실제로 나오는 모든 글자.
본문이 바뀌면 다시 돌리면 된다(build-fonts.sh가 부른다).

사용: python -I font_glyphs.py <out.txt> [--latin-only] <file-or-dir>...
"""
import os
import sys
import unicodedata

EXTS = {'.ts', '.tsx', '.mjs', '.md', '.css', '.html'}
# 본문에 아직 없어도 넣어 두는 문장부호·기호.
EXTRA = (
    '…·—–―‐‑‥※〃『』「」《》〈〉【】〔〕“”‘’′″°±×÷≠≤≥≈∞√∴∵'
    '→←↑↓↔↗↘↖↙⇒⇐▲▼◀▶△▽◁▷○●◎◇◆□■▣☆★♡♥♪♬✓✔✕✖'
    '①②③④⑤⑥⑦⑧⑨⑩㉠㉡㉢㉣ⅠⅡⅢⅣⅤαβγδΩωμπ'
    '─│┌┐└┘├┤┬┴┼━┃═║▏▕█▓▒░'
    ' 　、。・〜～！？（）：；，．'
)


def ksx1001_hangul() -> set[int]:
    """KS X 1001 완성형 한글 2350자(EUC-KR 0xB0A1–0xC8FE)."""
    out = set()
    for lead in range(0xB0, 0xC9):
        for trail in range(0xA1, 0xFF):
            out.add(ord(bytes([lead, trail]).decode('euc_kr')))
    assert len(out) == 2350, len(out)
    return out


def scan(path: str, out: set[int]) -> int:
    files = 0
    if os.path.isdir(path):
        for root, dirs, names in os.walk(path):
            dirs[:] = [d for d in dirs if d not in ('node_modules', 'dist', 'assets')]
            for n in names:
                if os.path.splitext(n)[1].lower() in EXTS:
                    files += scan(os.path.join(root, n), out)
        return files
    if not os.path.isfile(path):
        print(f'  (없음: {path})', file=sys.stderr)
        return 0
    with open(path, encoding='utf-8', errors='ignore') as f:
        text = unicodedata.normalize('NFC', f.read())
    for ch in text:
        cp = ord(ch)
        # 제어 문자·사용자 정의 영역·이모지 평면은 폰트에 없다.
        if cp < 0x20 or 0x7F <= cp < 0xA0 or 0xE000 <= cp <= 0xF8FF or cp > 0xFFFF:
            continue
        out.add(cp)
    return 1


def main() -> int:
    args = sys.argv[1:]
    latin_only = '--latin-only' in args
    args = [a for a in args if a != '--latin-only']
    if not args:
        print(__doc__, file=sys.stderr)
        return 2
    dest, sources = args[0], args[1:]
    cps: set[int] = set(range(0x20, 0x7F))
    if latin_only:
        cps |= {ord(c) for c in '·—–‘’“”…'}
    else:
        cps |= {ord(c) for c in EXTRA} | ksx1001_hangul()
        files = sum(scan(s, cps) for s in sources)
        print(f'  본문 {files}개 파일 스캔', file=sys.stderr)
    with open(dest, 'w', encoding='ascii') as f:
        f.write('\n'.join(f'U+{cp:04X}' for cp in sorted(cps)) + '\n')
    print(f'  글자 {len(cps)}개 → {dest}', file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
