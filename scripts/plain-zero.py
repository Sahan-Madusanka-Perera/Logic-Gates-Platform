"""Give the interface fonts a plain 0.

Atkinson Hyperlegible draws 0 with a slash. In a unit made of 0s and 1s, beginners
can take that for another symbol, so the 0 is redrawn from the font's own O. The
SIL Open Font License allows this, and these fonts declare no reserved name.

Usage: python3 scripts/plain-zero.py font.woff2 [more.woff2]   (needs fonttools and brotli)
"""
import copy
import sys

from fontTools.ttLib import TTFont


def x_range(glyph):
    xs = [x for x, _ in glyph.coordinates]
    return min(xs), max(xs)


for path in sys.argv[1:]:
    font = TTFont(path)
    glyf, hmtx, gvar = font["glyf"], font["hmtx"], font["gvar"]
    big = glyf["O"]
    for name in ("zero", "zero.tf"):
        # A composite tabular 0 is built from the plain one, so it changes with it.
        if name not in glyf.keys() or glyf[name].isComposite():
            continue
        left, right = x_range(glyf[name])
        o_left, o_right = x_range(big)
        scale = (right - left) / (o_right - o_left)
        glyph = copy.deepcopy(big)
        for i, (x, y) in enumerate(glyph.coordinates):
            glyph.coordinates[i] = (round(left + (x - o_left) * scale), y)
        old = gvar.variations.get(name, [])
        new = copy.deepcopy(gvar.variations["O"])
        for v in new:
            # The last four points are the side bearings: keep the advance width of the old 0.
            same = next((o for o in old if o.axes == v.axes), None)
            v.coordinates = [None if c is None else (round(c[0] * scale), c[1]) for c in v.coordinates[:-4]] + (same.coordinates[-4:] if same else [(0, 0)] * 4)
        gvar.variations[name] = new
        glyph.recalcBounds(glyf)
        glyf[name] = glyph
        hmtx[name] = (hmtx[name][0], glyph.xMin)
    font.flavor = "woff2"
    font.save(path)
    print("plain 0:", path)
