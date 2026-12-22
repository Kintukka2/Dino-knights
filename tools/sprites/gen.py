#!/usr/bin/env python3
"""Generate a game sprite with Gemini and key out the magenta background.

Usage: python3 tools/sprites/gen.py <unit> <realm> [--size 256] [--ref tools/sprites/ref/style-ref.png]
Reads GEMINI_API_KEY from the environment. Outputs:
  assets/sprites/raw/<unit>_<realm>.png     (model output, magenta background)
  assets/sprites/final/<unit>_<realm>.png   (transparent, trimmed, downscaled)
"""
import argparse, base64, json, os, sys, urllib.request, urllib.error, io
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = json.loads((ROOT / "tools/sprites/manifest.json").read_text())


def realm_text(realm):
    r = MANIFEST["realms"][realm]
    return f"{r['livery']} {r['wear']}"


def build_prompt(unit, realm, with_ref, with_master=False, portrait=False):
    m = MANIFEST
    ref_note = (
        "The attached image(s) are STYLE REFERENCES only: match their painterly rendering, "
        "armor design and color handling, but do NOT copy its composition, subject, scenery or any text in it. "
        if with_ref else ""
    )
    if portrait:
        return (f"{ref_note}{m['portrait']} {m['units'][unit]} {realm_text(realm)} {m['realms'][realm].get('scene','')} {m['portrait_style']} No text, no border, no watermark.")
    if with_master:
        return (f"{ref_note}{m['reskin']} {realm_text(realm)} {m['background']}")
    return (
        f"{ref_note}{m['view']} {m['units'][unit]} {realm_text(realm)} "
        f"Art style: {m['style']} {m['background']} {m.get('negative','')}"
    )


def call_gemini(prompt, ref_path, master_path=None):
    key = os.environ["GEMINI_API_KEY"]
    parts = [{"text": prompt}]
    for rp in (ref_path.split(",") if ref_path else []):
        if Path(rp).exists():
            b64 = base64.b64encode(Path(rp).read_bytes()).decode()
            parts.append({"inline_data": {"mime_type": "image/png", "data": b64}})
    if master_path:
        b64 = base64.b64encode(Path(master_path).read_bytes()).decode()
        parts.append({"inline_data": {"mime_type": "image/png", "data": b64}})
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"]},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MANIFEST['model']}:generateContent"
    req = urllib.request.Request(
        url, data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Gemini HTTP {e.code}: {e.read().decode()[:800]}")
    for cand in data.get("candidates", []):
        for p in cand.get("content", {}).get("parts", []):
            inline = p.get("inlineData") or p.get("inline_data")
            if inline:
                return base64.b64decode(inline["data"])
    sys.exit("No image in response: " + json.dumps(data)[:800])


def key_out_magenta(img):
    """Chroma-key magenta to alpha with soft edge and despill."""
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # magenta-ness: red and blue high, green low
    mag = np.minimum(r, b) - g
    alpha = np.clip(1.0 - (mag - 40.0) / 80.0, 0.0, 1.0)  # <=40 opaque, >=120 transparent
    # despill: pull magenta fringe toward green-neutral on semi-transparent edge pixels
    spill = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1) * (alpha < 1.0)
    r2 = r - spill * (r - g) * 0.8
    b2 = b - spill * (b - g) * 0.8
    out = np.dstack([r2, g, b2, alpha * 255.0]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def background_is_magenta(img):
    a = np.asarray(img.convert("RGB")).astype(int)
    h, w = a.shape[:2]
    k = max(4, min(h, w) // 50)
    corners = [a[:k, :k], a[:k, -k:], a[-k:, :k], a[-k:, -k:]]
    return all((c[..., 0].mean() > 200 and c[..., 2].mean() > 200 and c[..., 1].mean() < 90) for c in corners)


def trim_and_scale(img, size):
    bbox = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        img = img.crop(bbox)
    img.thumbnail((size, size), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(img, ((size - img.width) // 2, size - img.height))  # bottom-aligned: feet on ground
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("unit"); ap.add_argument("realm")
    ap.add_argument("--size", type=int, default=256)
    ap.add_argument("--ref", default=str(ROOT / "tools/sprites/ref/style-ref.png"))
    ap.add_argument("--no-ref", action="store_true")
    ap.add_argument("--upgrade", help="with --master: redraw the same creature and pose, upgrading only the structure on its back as described")
    ap.add_argument("--attempts", type=int, default=1, help="max generations if the background is not magenta (each costs credits)")
    ap.add_argument("--refs", help="comma-separated style reference paths (overrides --ref)")
    ap.add_argument("--portrait", action="store_true", help="front-facing portrait with painted background (no keying)")
    ap.add_argument("--tag", default="", help="suffix for output names so experiments never overwrite approved art")
    ap.add_argument("--extra", default="", help="extra prompt text appended (style experiments)")
    ap.add_argument("--master", help="raw PNG of approved hero sprite; re-skin it for this realm")
    a = ap.parse_args()
    ref = None if a.no_ref else (a.refs or a.ref)
    prompt = build_prompt(a.unit, a.realm, bool(ref), bool(a.master), a.portrait)
    if a.portrait:
        png = call_gemini(prompt + (" " + a.extra if a.extra else ""), ref, None)
        out = ROOT / f"assets/portraits/{a.unit}_{a.realm}{a.tag}.png"
        out.parent.mkdir(parents=True, exist_ok=True)
        im = Image.open(io.BytesIO(png)).convert("RGB"); im.thumbnail((1024, 1280)); im.save(out)
        print(f"portrait {out} {im.size}"); return
    if a.upgrade and a.master:
        m = MANIFEST
        prompt = (f"The attached SECOND image is the approved previous-tier sprite. Redraw this exact same creature in this exact same pose, camera angle, framing and scale, "
                  f"keeping the same anatomy, colors and heraldry. UPGRADE ONLY the structure on its back as follows: {a.upgrade} "
                  f"Keep the realm look: {realm_text(a.realm)} The whole animal, neck, tail and all legs must stay fully visible with nothing cropped. {m['background']} {m.get('negative','')}")
    for attempt in range(1, a.attempts + 1):
        png = call_gemini(prompt + (" " + a.extra if a.extra else ""), ref, a.master)
        if background_is_magenta(Image.open(io.BytesIO(png))):
            break
        print(f"attempt {attempt}: background not magenta, retrying", file=sys.stderr)
    else:
        sys.exit("model never returned a magenta background")
    raw = ROOT / f"assets/sprites/raw/{a.unit}_{a.realm}{a.tag}.png"
    final = ROOT / f"assets/sprites/final/{a.unit}_{a.realm}{a.tag}.png"
    raw.parent.mkdir(parents=True, exist_ok=True); final.parent.mkdir(parents=True, exist_ok=True)
    raw.write_bytes(png)
    img = Image.open(io.BytesIO(png))
    trim_and_scale(key_out_magenta(img), a.size).save(final)
    print(f"raw   {raw} {img.size}\nfinal {final}")


if __name__ == "__main__":
    main()
