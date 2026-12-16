#!/usr/bin/env python3
"""Make the App Clip card's header image, and check the card's words, from card.json.

    python3 header.py card.json <out.png>

Run from the repository's root. Needs Python 3 with Pillow (as captions/compose.py in the
app-store-screenshots skill). The picture is a piece of a real screenshot of the card, tilted a
little, on the card's own paper colour with faint stripes like the banner. Everything that matters
sits in the middle third, because Apple crops the header's edges on some screens. Output is RGB with
no alpha, exactly the size Apple asks for. Exits non-zero when a check fails.
"""
import json, sys
from PIL import Image, ImageDraw, ImageFilter


def fail(why):
    print(f"FAIL  {why}")
    sys.exit(1)


def main(spec_path, out):
    spec = json.load(open(spec_path))
    h = spec["header"]
    W, H = h["size"]

    # The words first: no point drawing a card whose subtitle Apple will refuse.
    sub = spec["subtitle"]
    if not sub or len(sub) > spec["limits"]["subtitle"]:
        fail(f"subtitle is {len(sub)} characters; the limit is {spec['limits']['subtitle']}")
    print(f"ok    subtitle, {len(sub)} of {spec['limits']['subtitle']}: {sub}")
    print(f"ok    action: {spec['action']}")

    src = Image.open(h["source"]).convert("RGB")
    sw, sh = src.size
    c = h["crop"]
    piece = src.crop((round(c["left"] * sw), round(c["top"] * sh), round(c["right"] * sw), round(c["bottom"] * sh)))

    # Scale the piece to its share of the height, then tilt it on a clear layer.
    ph = round(H * h["height"])
    pw = round(piece.width * ph / piece.height)
    piece = piece.resize((pw, ph), Image.LANCZOS).convert("RGBA")
    tilted = piece.rotate(h["tilt"], resample=Image.BICUBIC, expand=True)

    ground = Image.new("RGB", (W, H), h["ground"])
    d = ImageDraw.Draw(ground)
    # Faint horizontal rules, as on the banner, so the sides aren't empty.
    for y in range(0, H, 24):
        d.rectangle((0, y, W, y + 7), fill=h["stripe"])

    x, y = (W - tilted.width) // 2, (H - tilted.height) // 2
    shadow = Image.new("RGBA", tilted.size, h["shadow"])
    shadow.putalpha(tilted.getchannel("A").point(lambda a: a * 0.35))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    ground.paste(shadow, (x + 14, y + 22), shadow)
    ground.paste(tilted, (x, y), tilted)

    out_img = ground.convert("RGB")
    if out_img.size != (W, H):
        fail(f"made {out_img.size}, wanted {(W, H)}")
    out_img.save(out, optimize=True)
    middle = (W // 3, 2 * W // 3)
    if not (x < middle[1] and x + tilted.width > middle[0]):
        fail("the card is not in the middle third")
    print(f"ok    {out}: {W} x {H}, RGB, no alpha")


if __name__ == "__main__":
    main(*sys.argv[1:3])
