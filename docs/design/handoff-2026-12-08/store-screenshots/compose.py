#!/usr/bin/env python3
"""Make captioned App Store screenshots from raw ones.

    python3 compose.py shots.json <raw screenshots dir> <out dir>

Needs Python 3 with Pillow (pip install pillow). Run it from the repository's root after
`npm ci`: the two fonts are read from node_modules/@expo-google-fonts, the same files the app loads.

Each shot in shots.json: a raw screenshot, a headline, a line under it and a ground colour.
The raw screenshot is drawn inside a plain phone outline; "pop" lifts one piece of a
screenshot out, enlarged, in a ruled tile. Output is the size in shots.json, RGB, no alpha.
"""
import json, sys
from PIL import Image, ImageDraw, ImageFont

FONTS = {
    "AlfaSlabOne_400Regular": "node_modules/@expo-google-fonts/alfa-slab-one/400Regular/AlfaSlabOne_400Regular.ttf",
    "BarlowCondensed_600SemiBold": "node_modules/@expo-google-fonts/barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf",
}

def main(spec_path, raw, out):
    spec = json.load(open(spec_path)); W, H = spec["size"]; M = round(W * 0.06)
    font = lambda name, size: ImageFont.truetype(FONTS[name], size)
    def wrap(text, f, width):
        lines, cur = [], ""
        for word in text.split():
            trial = (cur + " " + word).strip()
            if f.getlength(trial) > width and cur: lines.append(cur); cur = word
            else: cur = trial
        return lines + [cur]
    for shot in spec["shots"]:
        c = spec["grounds"][shot["ground"]]
        im = Image.new("RGB", (W, H), c["ground"]); d = ImageDraw.Draw(im)
        # headline: the largest size that fits in three lines
        size = round(W * 0.106)
        while True:
            hf = font("AlfaSlabOne_400Regular", size); lines = wrap(shot["head"], hf, W - 2 * M)
            if (len(lines) <= 3 and max(hf.getlength(l) for l in lines) <= W - 2 * M) or size < 60: break
            size -= 4
        y = round(H * 0.045)
        for line in lines: d.text((M, y), line, font=hf, fill=c["head"]); y += round(size * 0.98)
        y += round(size * 0.3); sf = font("BarlowCondensed_600SemiBold", round(W * 0.05))
        for line in wrap(shot["sub"], sf, W - 2 * M): d.text((M, y), line, font=sf, fill=c["sub"]); y += round(sf.size * 1.16)
        # the phone: screen, outline, island; it runs off the bottom edge
        top = max(y + round(H * 0.03), round(H * 0.265)); sw = round(W * 0.81); bezel = round(sw * 0.027); radius = round(sw * 0.155)
        screen = Image.open(f"{raw}/{shot['screen']}.png").convert("RGB")
        sh = round(screen.height * sw / screen.width); screen = screen.resize((sw, sh), Image.LANCZOS); x = (W - sw) // 2
        d.rounded_rectangle([x - bezel, top - bezel, x + sw + bezel - 1, top + sh + bezel - 1], radius, fill="#161413")
        mask = Image.new("L", (sw, sh), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], radius - bezel, fill=255)
        im.paste(screen, (x, top), mask)
        iw, ih, iy = round(sw * 0.30), round(sw * 0.085), top + round(sw * 0.033)
        d.rounded_rectangle([W // 2 - iw // 2, iy, W // 2 + iw // 2, iy + ih], ih // 2, fill="#0b0a0a")
        if "pop" in shot:
            p = shot["pop"]; piece = Image.open(f"{raw}/{p['from']}.png").convert("RGB").crop(tuple(p["crop"]))
            piece = piece.resize((round(piece.width * p["scale"]), round(piece.height * p["scale"])), Image.LANCZOS); px, py = p["at"]
            shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
            ImageDraw.Draw(shadow).rectangle([px + 10, py + 14, px + piece.width + 24, py + piece.height + 28], fill=(42, 26, 20, 130))
            im.paste(shadow, (0, 0), shadow)
            ImageDraw.Draw(im).rectangle([px - 14, py - 14, px + piece.width + 13, py + piece.height + 13], fill="#F3E9D2")
            im.paste(piece, (px, py))
        im.save(f"{out}/{shot['out']}.png"); print(f"{out}/{shot['out']}.png")

if __name__ == "__main__":
    main(*sys.argv[1:4])
