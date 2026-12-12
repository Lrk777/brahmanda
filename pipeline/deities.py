"""Deity art: prepare each cosmic portrait so it can float in the cosmos.

    python -m pipeline.deities

Source images live in assets/deities/raw/ (Pixabay Content License; credits in data/raw/deities.json).
Each is resized and given an alpha channel that lets the night sky through:

  cut   - the source already has transparency: keep it, soften the edge
  dark  - a dark background: it dissolves by brightness, inside a soft vignette
  light - a bright scene: a feathered oval, like looking through a portal

Output: assets/deities/<name>.webp (lossy with alpha). The page adds the rest live:
nebula in the deity's colours, gold back-light, rim light, sparks, planets and the turn.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "assets" / "deities" / "raw"
OUT = ROOT / "assets" / "deities"
META = ROOT / "data" / "raw" / "deities.json"
MAX = 1000


def vignette(w: int, h: int, rx=.5, ry=.5, soft=.35) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx - w / 2) / (w * rx)) ** 2 + ((yy - h / 2) / (h * ry)) ** 2)
    return np.clip((1 - r) / soft, 0, 1) ** 1.5


def alpha_for(im: Image.Image, mode: str) -> Image.Image:
    a = np.asarray(im.convert("RGBA"), np.float32) / 255
    rgb, al = a[..., :3], a[..., 3]
    h, w = al.shape
    if mode == "cut":
        al = ndimage.gaussian_filter(al, 1.2)
    elif mode == "dark":
        bright = rgb.max(2)
        al = np.clip((ndimage.gaussian_filter(bright, 1.5) - .04) / .22, 0, 1) ** .9
        al *= vignette(w, h, .56, .54, .3)
    else:
        al = vignette(w, h, .5, .5, .42)
    out = np.dstack([rgb, np.clip(al, 0, 1)])
    return Image.fromarray((out * 255).astype(np.uint8), "RGBA")


def main() -> None:
    meta = json.loads(META.read_text(encoding="utf-8"))
    for name, m in meta["images"].items():
        src = next(RAW.glob(f"{name}.*"))
        dst = OUT / f"{name}.webp"
        if dst.exists() and dst.stat().st_size > 0 and dst.stat().st_mtime > max(src.stat().st_mtime, META.stat().st_mtime - 1e9):
            continue  # already prepared
        im = Image.open(src)
        im.thumbnail((MAX, MAX), Image.LANCZOS)
        out = alpha_for(im, m["mode"])
        out.save(OUT / f"{name}.webp", "WEBP", quality=80, method=6)
        print(f"  {name}: {out.width}x{out.height} {m['mode']}, {(OUT / f'{name}.webp').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
