# 원본/*.md → 워드/*.docx (build-guides.mjs가 부른다). 기존 docx를 스타일 틀로 쓴다. python-docx 필요.
import sys, re, docx
md, out = sys.argv[1], sys.argv[2]
d = docx.Document(out)  # 기존 docx를 틀로(스타일 유지)
body = d.element.body
for el in list(body):
    if not el.tag.endswith('sectPr'): body.remove(el)
def runs(p, text):
    for i, part in enumerate(re.split(r'\*\*(.+?)\*\*', text)):
        if part: p.add_run(part).bold = bool(i % 2)
for line in open(md, encoding='utf-8-sig').read().splitlines():
    t = line.strip()
    if not t or t.startswith('//'): continue
    if t.startswith('# '): d.add_paragraph(t[2:], 'Heading 1')
    elif t.startswith('## '): d.add_paragraph(t[3:], 'Heading 2')
    elif t.startswith('- '): runs(d.add_paragraph(style='List Bullet'), t[2:])
    else: runs(d.add_paragraph(), t)
d.save(out)
