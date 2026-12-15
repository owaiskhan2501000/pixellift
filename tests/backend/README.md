# Notebook backend verification (CPU, offline test execution)

Tests execute the actual notebook Step 2 source, not a separate server implementation.
Use Python 3.12 on Linux with FFmpeg, ffprobe and Node available on PATH.
There is **no real GPU or real Cloudflare tunnel** in these tests. GPU/OOM/tunnel
behaviour is explicitly simulated. Real CPU inference uses all three original
Real-ESRGAN model weights. Control-flow tests use simulated inference where noted.

## Exact commands

From `webapp/`, with `uv` installed:

```sh
bash tests/backend/harness/setup_env.sh
uv pip install --python "$HOME/plvenv/bin/python" nbformat
OMP_NUM_THREADS=4 MKL_NUM_THREADS=4 \
  "$HOME/plvenv/bin/python" -m pytest -q -s tests/backend
PIXELLIFT_EVIDENCE=/tmp/pixellift-evidence \
  "$HOME/plvenv/bin/python" tests/backend/repro_ffmpeg_pipe.py
```

Sample images: `tests/backend/harness/regenerate_sample_afters.py` (`--check` verifies, without it the three `public/samples/*-after.webp` files are rewritten) uses the same environment.

Environment setup downloads packages and the three weights. Test execution itself is
offline: HTTP probes use loopback only; fake `cloudflared` executables never contact
Cloudflare. Tests use `/content/weights` by default (as in Colab). The setup script
requires permission to create that directory.

Override `PIXELLIFT_NOTEBOOK=/absolute/path/to/notebook.ipynb` to test another notebook.
Set `PIXELLIFT_EVIDENCE=/absolute/output/directory` to save tile images and FFmpeg logs.
The tests otherwise keep their scratch files in pytest's temporary directory.

## Detached HTTP harness for frontend integration

```sh
OMP_NUM_THREADS=4 MKL_NUM_THREADS=4 nohup "$HOME/plvenv/bin/python" \
  tests/backend/harness/backend_cpu.py \
  --notebook notebooks/PixelLift_Colab_GPU_Backend.ipynb \
  --fake-gpu --token TESTTOKEN123456 --port 8000 \
  >/tmp/pixellift-cpu.log 2>&1 </dev/null &
curl -fsS -H 'X-Token: TESTTOKEN123456' http://127.0.0.1:8000/health
```

`--fake-gpu` simulates only the health metadata so the browser accepts the test
connection. Inference still runs on CPU. Omit the flag to test the genuine CPU/no-GPU
health response. Use test tokens only. `--port`, `--token`, `--work-root` and
`--preload` are configurable; use `--preload ''` to skip model preloading.

## What the suite does not establish

- Colab/T4 availability, CUDA/FP16 correctness, GPU VRAM usage, throughput or free-session duration.
- Real Cloudflare routing, internet readiness or the first click in a real Colab session.
- Every codec/container combination or unknown variable-frame-rate media.
- General absence of seams for every model/input: the numeric comparison is a
  deterministic General v3 fixture, not a universal image-quality claim.

One Starlette test-client deprecation warning may appear with newer AnyIO; it
does not fail the run. Runtime notebook dependencies are unchanged.
