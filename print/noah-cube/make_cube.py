"""노아의 큐브(문제 12) 3D 프린팅용 STL 생성기.

알파벳 블록 26개를 3×3×3 격자로 놓고, 블록 사이는 틈을 두고 마주 보는 면 네 변의 가운데를 기둥으로 잇는다.
바깥에 보이는 면마다 알파벳을 음각한다. 세 부품으로 나눠 출력한다.

- base  : 1층 + 2층(가운데 빈 칸). 2층 윗면에 변 가운데 받침 기둥과 정렬 핀, 가운데 칸 바닥에 행성 받침.
- lid   : 3층 9개. 본체 받침 기둥 위에 얹히고, 아랫면 구멍이 핀에 끼워진다. 들어 올리면 가운데 칸이 열린다.
- 행성은 따로 출력한다(planet_38mm: 구 Ø24, 고리 Ø38). 본체 가운데 칸 바닥의 컵 받침에 얹는다(--no-stand로 뺄 수 있음).

    python make_cube.py [--block 40] [--gap 8] [--depth 1.2] [--clear 0.3]

필요: manifold3d, numpy, fonttools, trimesh  ·  글꼴: site/fonts-src/orbitron/Orbitron.ttf
모델 좌표: +Y 위(3층), +Z 앞(A·B·C 줄), +X 오른쪽(앞에서 볼 때). 저장할 때 각 부품을 출력 방향(+Z 위, 바닥 z=0)으로 놓는다.
"""
import argparse
import io
import math
from pathlib import Path

import numpy as np
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from manifold3d import CrossSection, FillRule, Manifold, OpType
import trimesh

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FONT = ROOT / "site/fonts-src/orbitron/Orbitron.ttf"

LAYERS = {1: "ABCDEFGHI", 0: "JKLM%NOPQ", -1: "RSTUVWXYZ"}
CELLS = [(x, y, z) for y in (1, 0, -1) for z in (1, 0, -1) for x in (-1, 0, 1) if (x, y, z) != (0, 0, 0)]


def letter_at(x, y, z):
    return LAYERS[y][(1 - z) * 3 + (x + 1)]


# ---------- glyph outlines ----------
class FlatPen(BasePen):
    def __init__(self, glyphset, steps=10):
        super().__init__(glyphset)
        self.contours, self.cur, self.steps = [], [], steps

    def _moveTo(self, p):
        self.cur = [p]

    def _lineTo(self, p):
        self.cur.append(p)

    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            mt = 1 - t
            self.cur.append(tuple(mt**3 * a + 3 * mt * mt * t * b + 3 * mt * t * t * c + t**3 * d
                                  for a, b, c, d in zip(p0, p1, p2, p3)))

    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            mt = 1 - t
            self.cur.append(tuple(mt * mt * a + 2 * mt * t * b + t * t * c for a, b, c in zip(p0, p1, p2)))

    def _closePath(self):
        if len(self.cur) > 2:
            if self.cur[0] == self.cur[-1]:
                self.cur.pop()
            self.contours.append(self.cur)
        self.cur = []

    _endPath = _closePath


def load_font(weight):
    font = TTFont(FONT)
    if "fvar" in font:
        font = instantiateVariableFont(font, {"wght": weight})
        buf = io.BytesIO()
        font.save(buf)
        buf.seek(0)
        font = TTFont(buf)
    return font


def glyph_section(font, ch, cap_mm):
    gs = font.getGlyphSet()
    pen = FlatPen(gs)
    gs[font.getBestCmap()[ord(ch)]].draw(pen)
    cap = font["OS/2"].sCapHeight or font["head"].unitsPerEm * 0.7
    s = cap_mm / cap
    pts = np.concatenate([np.array(c) for c in pen.contours])
    cx, cy = (pts.min(0) + pts.max(0)) / 2
    return CrossSection([[((x - cx) * s, (y - cy) * s) for x, y in c] for c in pen.contours], FillRule.NonZero)


# ---------- geometry helpers ----------
def box(lo, hi):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    return Manifold.cube(tuple(hi - lo)).translate(tuple(lo))


def ycyl(y0, y1, r0, r1=None, at=(0.0, 0.0), seg=64):
    """Cylinder/cone along model +Y from y0 to y1 at (x, z) = at."""
    m = Manifold.cylinder(y1 - y0, r0, r0 if r1 is None else r1, seg)  # along +z
    return m.rotate((-90, 0, 0)).translate((at[0], y0, at[1]))  # z -> y (z' = -y, so (x,z) -> (x,-z))


def union(ms):
    return Manifold.batch_boolean(ms, OpType.Add) if ms else Manifold()


def face_frame(n):
    up = np.array([0, 0, -1.0]) if abs(n[1]) > 0.5 else np.array([0, 1.0, 0])
    return np.cross(up, n), up, n


class Cube:
    def __init__(self, a):
        self.a = a
        self.h = a.block / 2
        self.pitch = a.block + a.gap
        self.font = load_font(a.weight)

    def c(self, g):
        return np.array(g, float) * self.pitch

    def block(self, g):
        c, h, a = self.c(g), self.h, self.a
        m = box(c - h, c + h)
        sec = glyph_section(self.font, letter_at(*g), a.cap)
        cuts = []
        for axis in range(3):
            for sign in (-1, 1):
                nb = list(g)
                nb[axis] += sign
                if all(-1 <= v <= 1 for v in nb):
                    continue  # inner face
                n = np.zeros(3)
                n[axis] = sign
                r, u, nn = face_frame(n)
                origin = c + nn * (h - a.depth)
                cuts.append(sec.extrude(a.depth + 1.0).transform(np.column_stack([r, u, nn, origin]).tolist()))
        return m - union(cuts)

    def face_post(self, g, axis, length=None, overlap=0.5):
        """One square post at the centre of g's +axis face, spanning the gap to the next cell."""
        c, h, p = self.c(g), self.h, self.a.post
        length = self.a.gap + overlap if length is None else length
        lo, hi = c - p / 2, c + p / 2
        lo[axis], hi[axis] = c[axis] + h - overlap, c[axis] + h + length
        return [box(lo, hi)]

    # ----- pieces -----
    def base(self):
        a, h = self.a, self.h
        cells = [g for g in CELLS if g[1] <= 0]
        parts = [self.block(g) for g in cells]
        for g in cells:
            for axis in range(3):
                nb = list(g)
                nb[axis] += 1
                nb = tuple(nb)
                if nb in cells:
                    parts += self.face_post(g, axis)
        # 2층 top: the centre post stops at the lid's bottom (lid rests on it) and carries an alignment pin
        for g in cells:
            if g[1] != 0:
                continue
            c = self.c(g)
            parts += self.face_post(g, 1, length=a.gap)
            top = c[1] + h + a.gap
            parts.append(ycyl(top - 0.5, top + a.pin_len - 1.0, a.pin_r, at=(c[0], c[2])))
            parts.append(ycyl(top + a.pin_len - 1.0, top + a.pin_len, a.pin_r, a.pin_r - 0.8, at=(c[0], c[2])))
        if a.stand:
            parts.append(self.planet_stand())
        return union(parts)

    def planet_stand(self):
        """Column on V's top ending in a shallow cup the planet sphere rests in (planet_38mm: sphere Ø24,
        ring Ø38). The planet's centre ends up at the centre of the middle cell (y = 0); lift it out from above."""
        a, h = self.a, self.h
        R = a.planet_d / 2
        rim = -math.sqrt(R * R - a.cup_r ** 2) - 0.3  # cup rim just below where the sphere passes r = cup_r
        v_top = self.c((0, -1, 0))[1] + h
        flare = a.cup_r - a.stand_r  # 45° flare from column to cup, prints without support
        column = ycyl(v_top - 0.5, rim - 5 - flare + 0.1, a.stand_r, seg=64)
        cone = ycyl(rim - 5 - flare, rim - 5, a.stand_r, a.cup_r, seg=64)
        cup = ycyl(rim - 5.1, rim, a.cup_r, seg=64)
        return column + cone + cup - Manifold.sphere(R + a.clear, 128)

    def lid(self):
        a, h = self.a, self.h
        cells = [g for g in CELLS if g[1] == 1]
        parts = [self.block(g) for g in cells]
        for g in cells:
            for axis in (0, 2):
                nb = list(g)
                nb[axis] += 1
                if tuple(nb) in cells:
                    parts += self.face_post(g, axis)
        lid = union(parts)
        holes = []
        for g in cells:
            if (g[0], g[2]) == (0, 0):
                continue  # E sits over the open centre
            c = self.c(g)
            bot = c[1] - h
            holes.append(ycyl(bot - 1, bot + a.pin_len + 0.5, a.pin_r + a.clear, at=(c[0], c[2])))
        return lid - union(holes)


def save(m, path, rot=(90, 0, 0), centre=True):
    """Rotate model +Y up to +Z, put on the plate, centre in XY."""
    m = m.rotate(rot)
    mesh = m.to_mesh()
    tm = trimesh.Trimesh(np.asarray(mesh.vert_properties)[:, :3], np.asarray(mesh.tri_verts), process=False)
    # drop zero-area slivers left by booleans, but only if the mesh stays closed
    clean = tm.copy()
    clean.update_faces(clean.nondegenerate_faces())
    clean.remove_unreferenced_vertices()
    if clean.is_watertight:
        tm = clean
    if centre:
        tm.apply_translation(-np.array([tm.bounds[:, 0].mean(), tm.bounds[:, 1].mean(), tm.bounds[0, 2]]))
    tm.export(path)
    print(f"{Path(path).name}: {len(tm.faces)} tris, size {np.round(tm.extents, 1)} mm, "
          f"watertight={tm.is_watertight}, volume={tm.volume / 1000:.0f} cm³")
    return tm


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--block", type=float, default=40.0, help="블록 한 변(mm)")
    ap.add_argument("--gap", type=float, default=8.0, help="블록 사이 틈(mm)")
    ap.add_argument("--depth", type=float, default=1.2, help="음각 깊이(mm)")
    ap.add_argument("--cap", type=float, default=24.0, help="글자 높이(mm)")
    ap.add_argument("--post", type=float, default=10.0, help="면 정중앙 연결 기둥 한 변(mm)")
    ap.add_argument("--weight", type=float, default=800, help="Orbitron 굵기")
    ap.add_argument("--clear", type=float, default=0.3, help="끼움 공차, 반지름 기준(mm)")
    ap.add_argument("--pin-r", dest="pin_r", type=float, default=3.0, help="뚜껑 정렬 핀 반지름(mm)")
    ap.add_argument("--pin-len", dest="pin_len", type=float, default=6.0, help="핀이 뚜껑에 들어가는 길이(mm)")
    ap.add_argument("--no-stand", dest="stand", action="store_false", help="가운데 칸 행성 받침 빼기")
    ap.add_argument("--planet-d", dest="planet_d", type=float, default=24.0, help="행성 구 지름(mm), planet_38mm 기준")
    ap.add_argument("--stand-r", dest="stand_r", type=float, default=5.0, help="받침 기둥 반지름(mm)")
    ap.add_argument("--cup-r", dest="cup_r", type=float, default=7.5, help="받침 컵 반지름(mm)")
    a = ap.parse_args()

    cube = Cube(a)
    save(cube.base(), HERE / "noah-cube-base.stl")
    save(cube.lid(), HERE / "noah-cube-lid.stl")


if __name__ == "__main__":
    main()
