"""CFF(OTF) 윤곽을 TrueType(glyf)으로 바꾼다 — 강원교육모두 OTF는 Chrome이 그대로는 읽지 못한다.

    python -I font_otf2ttf.py <원본.otf> <산출.ttf>
"""
import sys

from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable

MAX_ERR = 1.0  # 곡선 근사 허용 오차(font unit)


def main(src: str, dst: str) -> None:
    font = TTFont(src)
    if 'glyf' in font:
        font.save(dst)
        return
    order = font.getGlyphOrder()
    glyph_set = font.getGlyphSet()
    glyf = newTable('glyf')
    glyf.glyphOrder = order
    glyf.glyphs = {}
    for name in order:
        pen = TTGlyphPen(glyph_set)
        glyph_set[name].draw(Cu2QuPen(pen, MAX_ERR, reverse_direction=True))
        glyf.glyphs[name] = pen.glyph()
    font['glyf'] = glyf
    font['loca'] = newTable('loca')
    for tag in ('CFF ', 'CFF2', 'VORG'):
        if tag in font:
            del font[tag]
    maxp = font['maxp']
    maxp.tableVersion = 0x00010000
    for attr in ('maxZones', 'maxTwilightPoints', 'maxStorage', 'maxFunctionDefs', 'maxInstructionDefs', 'maxStackElements', 'maxSizeOfInstructions', 'maxComponentElements'):
        setattr(maxp, attr, 2 if attr == 'maxZones' else 0)
    for attr in ('maxPoints', 'maxContours', 'maxCompositePoints', 'maxCompositeContours', 'maxComponentDepth'):
        setattr(maxp, attr, 0)  # 저장할 때 다시 계산된다
    font['head'].indexToLocFormat = 0
    font['post'].formatType = 3.0
    font['post'].extraNames = []
    font['post'].mapping = {}
    font['post'].glyphOrder = None
    font.sfntVersion = '\x00\x01\x00\x00'
    font.save(dst)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
