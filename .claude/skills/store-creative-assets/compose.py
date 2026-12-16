#!/usr/bin/env python3
"""Make the App Store's header and search results assets from one simulator recording.

    python3 compose.py creative.json <out dir>

Run from the repository's root. Needs Pillow and ffmpeg/ffprobe (Homebrew). For each slot in
creative.json it writes:

  <slot>.mp4         the video: the recording's pieces joined in order, cropped to the card,
                     on the card's paper with faint banner stripes, ending in a cross-fade back to
                     its own first frame so the loop has no jump. H.264 High, yuv420p, the given fps,
                     with a silent stereo AAC track (the slots play muted anyway).
  <slot>.png         a still of the same picture (the poster frame), for the still slot or as the
                     poster frame to choose in the Asset Library.

Then it checks each file against the limits in creative.json and docs/app-store/product-page.md,
and exits non-zero on any failure.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw


def run(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path],
                         check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def fail(why):
    print(f"FAIL  {why}")
    sys.exit(1)


def ground(size, spec, path):
    W, H = size
    im = Image.new("RGB", (W, H), spec["ground"])
    d = ImageDraw.Draw(im)
    step = max(16, round(H / 50))
    for y in range(0, H, step):
        d.rectangle((0, y, W, y + step // 3), fill=spec["stripe"])
    im.save(path)


def main(spec_path, out_dir):
    spec = json.load(open(spec_path))
    os.makedirs(out_dir, exist_ok=True)
    rec = spec["recording"]
    v = next(s for s in probe(rec)["streams"] if s["codec_type"] == "video")
    rw, rh = int(v["width"]), int(v["height"])
    c = spec["crop"]
    cx, cy = round(c["left"] * rw), round(c["top"] * rh)
    cw, ch = round((c["right"] - c["left"]) * rw) // 2 * 2, round((c["bottom"] - c["top"]) * rh) // 2 * 2
    pieces = spec["pieces"]
    length = sum(end - start for start, end in pieces)
    fade, fps = spec["loopFade"], spec["fps"]
    lo, hi = spec["limits"]["minSeconds"], spec["limits"]["maxSeconds"]
    if not lo <= length <= hi:
        fail(f"the piece is {length:.1f} s; it must be {lo} to {hi}")
    if fps not in spec["limits"]["fps"]:
        fail(f"{fps} fps; it must be one of {spec['limits']['fps']}")

    with tempfile.TemporaryDirectory() as tmp:
        for name, slot in spec["slots"].items():
            W, H = slot["size"]
            bg = os.path.join(tmp, f"{name}-ground.png")
            ground((W, H), spec, bg)
            ph = round(H * slot["height"]) // 2 * 2
            video = os.path.join(out_dir, f"{name}.mp4")
            # The card, scaled to its share of the height, over the striped paper. The last `fade`
            # seconds cross-fade into the first frames, so playing it in a loop shows no cut.
            # Each piece cut out and joined; then the card cropped and scaled.
            cuts = "".join(
                f"[0:v]trim=start={start}:end={end},setpts=PTS-STARTPTS,fps={fps}[p{i}];"
                for i, (start, end) in enumerate(pieces)
            )
            joined = "".join(f"[p{i}]" for i in range(len(pieces))) + f"concat=n={len(pieces)}:v=1:a=0[joined];"
            graph = (
                cuts + joined +
                f"[joined]crop={cw}:{ch}:{cx}:{cy},scale=-2:{ph}:flags=lanczos,format=yuv420p,split[a][b];"
                f"[b]trim=end={fade},setpts=PTS-STARTPTS[head];"
                f"[a]trim=start={fade},setpts=PTS-STARTPTS[body];"
                f"[body][head]xfade=transition=fade:duration={fade}:offset={length - 2 * fade}[card];"
                f"[1:v][card]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[v]"
            )
            run("ffmpeg", "-y", "-i", rec, "-loop", "1", "-i", bg,
                "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
                "-filter_complex", graph, "-map", "[v]", "-map", "2:a",
                "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", str(fps),
                "-b:v", "16M", "-maxrate", "20M", "-bufsize", "40M", "-movflags", "+faststart",
                "-c:a", "aac", "-b:a", "256k", "-shortest", video)
            still = os.path.join(out_dir, f"{name}.png")
            run("ffmpeg", "-y", "-ss", str(spec["poster"] * (length - fade)), "-i", video, "-frames:v", "1", still)
            Image.open(still).convert("RGB").save(still)

            # Read back what was made.
            info = probe(video)
            vs = next(s for s in info["streams"] if s["codec_type"] == "video")
            secs = float(info["format"]["duration"])
            rate = eval(vs["avg_frame_rate"])  # "30/1"
            mb = os.path.getsize(video) / 1e6
            ok = (int(vs["width"]), int(vs["height"])) == (W, H) and lo <= secs <= hi and round(rate) == fps \
                and vs["codec_name"] == "h264"
            if not ok:
                fail(f"{video}: {vs['width']} x {vs['height']}, {secs:.1f} s, {rate:.1f} fps, {vs['codec_name']}")
            print(f"ok    {video}: {W} x {H}, {secs:.1f} s, {fps} fps, H.264, {mb:.1f} MB")
            im = Image.open(still)
            if im.size != (W, H) or im.mode != "RGB":
                fail(f"{still}: {im.size} {im.mode}")
            print(f"ok    {still}: {W} x {H}, RGB, no alpha (the poster frame)")


if __name__ == "__main__":
    main(*sys.argv[1:3])
