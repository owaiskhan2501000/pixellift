#!/usr/bin/env python3
"""Regenerate or check the "after" sample images in public/samples/.

Each pair is <name>-before.jpg -> <name>-after.webp. The output is produced with the notebook's own
Step 2 code (get_model + _upscale_pass) on CPU in FP32, tile 256, pad 32, then saved as lossy WebP.
A real T4 runs FP16, so fine texture there can differ a little from these CPU images.

Run from webapp/ after `bash tests/backend/harness/setup_env.sh` (it installs CPU torch, spandrel and the weights):

    OMP_NUM_THREADS=4 "$HOME/plvenv/bin/python" tests/backend/harness/regenerate_sample_afters.py           # rewrite the 3 files
    OMP_NUM_THREADS=4 "$HOME/plvenv/bin/python" tests/backend/harness/regenerate_sample_afters.py --check   # compare only, exit 1 on mismatch

--check passes a pair when the shipped file is >= 35 dB PSNR from a fresh CPU output AND at least 8 dB closer to it
than a plain bicubic upscale of the "before" image is.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("PIXELLIFT_ALLOW_CPU", "1")  # the notebook refuses to start without a GPU otherwise
os.environ.setdefault("PIXELLIFT_WORK_ROOT", tempfile.mkdtemp(prefix="pixellift-samples-"))

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
PAIRS = [("anime", "anime"), ("photo", "photo"), ("video", "general")]  # file stem, notebook model key
TILE, PAD, SCALE = 256, 32, 4
WEBP_QUALITY = 90
MIN_PSNR_DB, MIN_GAIN_DB = 35.0, 8.0


def psnr(a: np.ndarray, b: np.ndarray) -> float:
    mse = float(np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2))
    return math.inf if mse == 0 else 10 * math.log10(255.0 ** 2 / mse)


def load_step2(notebook: Path) -> dict:
    """Execute notebook Step 2 up to the launch marker and return its namespace."""
    nb = json.loads(notebook.read_text(encoding="utf-8"))
    for cell in nb["cells"]:
        src = "".join(cell["source"])
        if cell["cell_type"] == "code" and src.splitlines() and "# @title Step 2" in src.splitlines()[0]:
            ns: dict = {"__name__": "sample_regeneration"}
            exec(compile(src.split("# ---- LAUNCH ----")[0], "notebook_step2", "exec"), ns)
            return ns
    raise SystemExit("Step 2 cell not found in " + str(notebook))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="compare the shipped files with a fresh CPU output; write nothing")
    ap.add_argument("--quality", type=int, default=WEBP_QUALITY, help="WebP quality when writing (default %(default)s)")
    ap.add_argument("--notebook", default=str(ROOT / "notebooks/PixelLift_Colab_GPU_Backend.ipynb"))
    ap.add_argument("--samples", default=str(ROOT / "public/samples"))
    args = ap.parse_args()

    ns = load_step2(Path(args.notebook))
    samples = Path(args.samples)
    ok = True
    for stem, key in PAIRS:
        before, after = samples / f"{stem}-before.jpg", samples / f"{stem}-after.webp"
        src = np.array(Image.open(before).convert("RGB"))
        h, w = src.shape[:2]
        out = ns["_upscale_pass"](src, ns["get_model"](key), TILE, PAD, None)
        if out.shape != (h * SCALE, w * SCALE, 3):
            print(f"{stem}: unexpected output shape {out.shape}")
            ok = False
            continue
        if args.check:
            shipped = np.array(Image.open(after).convert("RGB"))
            if shipped.shape != out.shape:
                print(f"{stem}: MISMATCH, shipped file is {shipped.shape[1]}x{shipped.shape[0]}, expected {w * SCALE}x{h * SCALE}")
                ok = False
                continue
            control = np.array(Image.fromarray(src).resize((w * SCALE, h * SCALE), Image.Resampling.BICUBIC))
            p, c = psnr(shipped, out), psnr(shipped, control)
            good = p >= MIN_PSNR_DB and p - c >= MIN_GAIN_DB
            ok &= good
            print(f"{stem}: {p:.2f} dB vs CPU output, {c:.2f} dB vs bicubic control -> {'OK' if good else 'MISMATCH'}")
        else:
            Image.fromarray(out).save(after, "WEBP", quality=args.quality, method=6)
            kept = np.array(Image.open(after).convert("RGB"))
            print(f"{stem}: wrote {after.name} ({after.stat().st_size / 1024:.0f} KB), {psnr(kept, out):.2f} dB vs the raw CPU output")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
