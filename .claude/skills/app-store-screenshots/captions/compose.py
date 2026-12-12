#!/usr/bin/env python3
"""Make the captioned App Store screenshots from raw ones, for iPhone and iPad.

    python3 compose.py shots.json <device> <raw screenshots dir> <out dir>

<device> is a key of "devices" in shots.json: iphone or ipad. Needs Python 3 with Pillow
(pip install pillow; Xcode's Pillow 9.5 is too old). Run it from the repository's root after `npm ci`: the two fonts are
read from node_modules/@expo-google-fonts, the same files the app loads.

Each shot: a raw screenshot, a headline, a line under it and a ground colour. The raw
screenshot is drawn inside a plain device outline (not Apple's artwork); "pop" lifts one piece
of a screenshot out, enlarged, in a ruled tile. Every position in shots.json is a fraction of
a width or a height, never a pixel, so one description serves both sizes; where the two
layouts differ, "pop" has a part for each device. "only" limits a shot to the devices it
names (the widgets have no iPad picture). A "\n" in a headline forces a line break. Output is
RGB with no alpha.

First written in Jay's design session of 2026-12-08 (iPhone only, pixel positions).
"""
import json, sys
from PIL import Image, ImageDraw, ImageFont

FONTS = {
    "head": "node_modules/@expo-google-fonts/alfa-slab-one/400Regular/AlfaSlabOne_400Regular.ttf",
    "sub": "node_modules/@expo-google-fonts/barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf",
}


def wrap(text, font, width):
    """Lines of text no wider than width; a "\\n" in the text always starts a new line."""
    lines = []
    for part in text.split("\n"):
        cur = ""
        for word in part.split():
            trial = (cur + " " + word).strip()
            if font.getlength(trial) > width and cur:
                lines.append(cur)
                cur = word
            else:
                cur = trial
        lines.append(cur)
    return lines


def compose(shot, dev, grounds, raw):
    W, H = dev["size"]
    M = round(W * dev["margin"])
    c = grounds[shot["ground"]]
    im = Image.new("RGB", (W, H), c["ground"])
    d = ImageDraw.Draw(im)

    # The headline: the largest size that fits in the lines the device allows.
    size = round(W * dev["head"])
    while True:
        hf = ImageFont.truetype(FONTS["head"], size)
        lines = wrap(shot["head"], hf, W - 2 * M)
        if (len(lines) <= dev["headLines"] and max(hf.getlength(l) for l in lines) <= W - 2 * M) or size < 60:
            break
        size -= 4
    y = round(H * dev["top"])
    for line in lines:
        d.text((M, y), line, font=hf, fill=c["head"])
        y += round(size * 0.98)
    y += round(size * 0.3)
    sf = ImageFont.truetype(FONTS["sub"], round(W * dev["sub"]))
    for line in wrap(shot["sub"], sf, W - 2 * M):
        d.text((M, y), line, font=sf, fill=c["sub"])
        y += round(sf.size * 1.16)

    # The device: screen, outline, and on a phone the island. It runs off the bottom edge.
    top = max(y + round(H * 0.03), round(H * dev["deviceTop"]))
    sw = round(W * dev["screen"])
    bezel = round(sw * dev["bezel"])
    radius = round(sw * dev["radius"])
    screen = Image.open(f"{raw}/{shot['screen']}.png").convert("RGB")
    sh = round(screen.height * sw / screen.width)
    screen = screen.resize((sw, sh), Image.LANCZOS)
    x = (W - sw) // 2
    d.rounded_rectangle([x - bezel, top - bezel, x + sw + bezel - 1, top + sh + bezel - 1], radius, fill="#161413")
    mask = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], max(radius - bezel, 0), fill=255)
    im.paste(screen, (x, top), mask)
    if dev.get("island"):
        iw, ih, iy = round(sw * 0.30), round(sw * 0.085), top + round(sw * 0.033)
        d.rounded_rectangle([W // 2 - iw // 2, iy, W // 2 + iw // 2, iy + ih], ih // 2, fill="#0b0a0a")

    pop = shot.get("pop", {}).get(dev["name"])
    if pop:
        source = Image.open(f"{raw}/{pop['from']}.png").convert("RGB")
        x0, y0, x1, y1 = pop["crop"]
        piece = source.crop((round(x0 * source.width), round(y0 * source.height), round(x1 * source.width), round(y1 * source.height)))
        pw = round(W * pop["width"])
        piece = piece.resize((pw, round(piece.height * pw / piece.width)), Image.LANCZOS)
        px, py = round(W * pop["at"][0]), round(H * pop["at"][1])
        rule, drop = round(W * 0.0116), round(W * 0.01)
        shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(shadow).rectangle([px + drop, py + drop, px + piece.width + rule + drop, py + piece.height + rule + drop * 2], fill=(42, 26, 20, 130))
        im.paste(shadow, (0, 0), shadow)
        ImageDraw.Draw(im).rectangle([px - rule, py - rule, px + piece.width + rule - 1, py + piece.height + rule - 1], fill="#F3E9D2")
        im.paste(piece, (px, py))
    return im


def main(spec_path, device, raw, out):
    spec = json.load(open(spec_path))
    dev = dict(spec["devices"][device], name=device)
    for shot in spec["shots"]:
        if device not in shot.get("only", [device]):
            continue
        path = f"{out}/{shot['out']}.png"
        compose(shot, dev, spec["grounds"], raw).save(path)
        print(path)


if __name__ == "__main__":
    main(*sys.argv[1:5])
