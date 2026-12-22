#!/usr/bin/env python3
"""Generate one art asset from tools/art/manifest.json with Gemini.

  python3 tools/art/gen_art.py <group/name> [--tag _a] [--model ...]

Modes: key (magenta chroma key, trimmed, scaled), seamless (made tileable), scene (JPEG).
Writes assets/art/<group>/<name>.(png|jpg). Raw output kept in assets/art/_raw/.
Each call is ONE billed image. Reads GEMINI_API_KEY.
"""
import argparse, base64, io, json, os, sys, urllib.request, urllib.error
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
M = json.loads((ROOT / "tools/art/manifest.json").read_text())


def call(prompt, aspect, refs):
    key = os.environ["GEMINI_API_KEY"]
    parts = [{"text": prompt}]
    for r in refs:
        parts.append({"inline_data": {"mime_type": "image/png", "data": base64.b64encode(Path(r).read_bytes()).decode()}})
    body = {"contents": [{"parts": parts}], "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect}}}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{M['model']}:generateContent"
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=240) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Gemini HTTP {e.code}: {e.read().decode()[:500]}")
    for c in data.get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            i = p.get("inlineData") or p.get("inline_data")
            if i:
                return base64.b64decode(i["data"])
    sys.exit("no image in response: " + json.dumps(data)[:500])


def key_out(img):
    """Key out the flat background: sample its colour from the corners, flood-fill inward from the border,
    feather the edge, and strip pink spill. Interior pixels that happen to match stay opaque."""
    from scipy import ndimage
    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    h, w = rgb.shape[:2]
    k = max(6, min(h, w) // 40)
    corners = np.concatenate([rgb[:k, :k].reshape(-1, 3), rgb[:k, -k:].reshape(-1, 3), rgb[-k:, :k].reshape(-1, 3), rgb[-k:, -k:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    d = np.sqrt(((rgb - bg) ** 2).sum(axis=2))
    near = d < 95
    lab, n = ndimage.label(near)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(border))
    fg = ~bgmask
    fg = ndimage.binary_erosion(fg, iterations=1)
    alpha = ndimage.gaussian_filter(fg.astype(np.float32), 0.9)
    r, g_, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # Saturated pink is never part of the subject: drop it anywhere, including gaps between leaves.
    mag = np.minimum(r, b) - g_
    alpha = np.minimum(alpha, np.clip(1.0 - (mag - 30.0) / 60.0, 0.0, 1.0))
    # Strip pink spill on whatever survives near the edge.
    pinkish = mag > 18
    lim = g_ * 1.12 + 8
    r2 = np.where(pinkish, np.minimum(r, lim), r)
    b2 = np.where(pinkish, np.minimum(b, lim), b)
    out = np.dstack([r2, g_, b2, alpha * 255.0]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def key_out_old(img):
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.minimum(r, b) - g
    alpha = np.clip(1.0 - (mag - 40.0) / 80.0, 0.0, 1.0)
    spill = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1) * (alpha < 1.0)
    out = np.dstack([r - spill * (r - g) * 0.8, g, b - spill * (b - g) * 0.8, alpha * 255.0]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def magenta_bg(img):
    a = np.asarray(img.convert("RGB")).astype(int); h, w = a.shape[:2]; k = max(4, min(h, w) // 50)
    return all(c[..., 0].mean() > 200 and c[..., 2].mean() > 200 and c[..., 1].mean() < 90 for c in [a[:k, :k], a[:k, -k:], a[-k:, :k], a[-k:, -k:]])


def seamless(img, size):
    """Cross-blend a half-offset copy so edges meet: standard offset-and-feather tiling."""
    # The model often paints a pale canvas edge: crop 9% off every side before tiling.
    w, h = img.size
    c = int(min(w, h) * 0.09)
    img = img.convert("RGB").crop((c, c, w - c, h - c)).resize((size, size), Image.LANCZOS)
    a = np.asarray(img).astype(np.float32)
    off = np.roll(np.roll(a, size // 2, axis=0), size // 2, axis=1)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    # weight is 1 at the image centre and 0 at the edges, so the (offset) seams are hidden under the centre of the original
    wx = 1 - np.abs(x - size / 2) / (size / 2)
    wy = 1 - np.abs(y - size / 2) / (size / 2)
    t = np.clip(np.minimum(wx, wy) * 1.6, 0, 1)
    wgt = t * t * (3 - 2 * t)  # smoothstep: no visible crease where the blend plateaus
    # blend original (strong at the centre) with the offset copy (strong at the edges)
    out = a * wgt[..., None] + off * (1 - wgt[..., None])
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def trim_scale(img, size):
    bbox = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        img = img.crop(bbox)
    img.thumbnail((size, size), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(img, ((size - img.width) // 2, size - img.height))
    return canvas


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("name"); ap.add_argument("--tag", default="")
    ap.add_argument("--ref", action="append", default=[])
    ap.add_argument("--from-raw", action="store_true", help="re-process the saved raw image; no API call, no cost")
    a = ap.parse_args()
    spec = M["assets"][a.name]
    mode = spec["mode"]
    prompt = f"{spec['prompt']} Art style: {M['style']} {M['negative']}"
    if mode == "key":
        prompt += " " + M["key"]
    if mode == "seamless":
        prompt += " The image must have no vignette and no darker edges."
    group, name = a.name.split("/")
    rawpath = ROOT / "assets/art/_raw" / f"{group}_{name}{a.tag}.png"
    raw = rawpath.read_bytes() if a.from_raw else call(prompt, spec["aspect"], a.ref)
    rawdir = ROOT / "assets/art/_raw"; rawdir.mkdir(parents=True, exist_ok=True)
    (rawdir / f"{group}_{name}{a.tag}.png").write_bytes(raw)
    img = Image.open(io.BytesIO(raw))
    outdir = ROOT / "assets/art" / group; outdir.mkdir(parents=True, exist_ok=True)
    size = spec["size"]
    if mode == "key":
        if not magenta_bg(img):
            print("WARN: background is not magenta; keyed output may be wrong", file=sys.stderr)
        out = trim_scale(key_out(img), size); path = outdir / f"{name}{a.tag}.png"; out.save(path)
    elif mode == "seamless":
        out = seamless(img, size); path = outdir / f"{name}{a.tag}.png"; out.save(path)
    else:
        l, t, r, b = spec.get("crop", [0.025, 0.02, 0.025, 0.025])
        iw, ih = img.size
        img = img.convert("RGB").crop((int(iw * l), int(ih * t), int(iw * (1 - r)), int(ih * (1 - b))))
        w = size; h = round(size * img.height / img.width)
        out = img.convert("RGB").resize((w, h), Image.LANCZOS); path = outdir / f"{name}{a.tag}.jpg"; out.save(path, quality=86, optimize=True)
    print(f"{a.name}: raw {img.size} -> {path.relative_to(ROOT)} {out.size}")


if __name__ == "__main__":
    main()
