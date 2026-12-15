#!/usr/bin/env python
"""Run the notebook's Step 2 server (everything before '# ---- LAUNCH ----') on CPU for tests. No cloudflared.

  python backend_cpu.py --notebook /path/PixelLift_Colab_GPU_Backend.ipynb --port 8000 --token TESTTOKEN123 \
         [--fake-gpu] [--work-root /tmp/pl_jobs]

--fake-gpu  makes /health report "Tesla T4 (SIMULATED)" with 15 GB so the frontend accepts the connection.
Default (no --fake-gpu) reports the real CPU answer (vram_gb 0.0), which the frontend must treat as "no GPU".
Needs weights in /content/weights (setup_env.sh downloads them) and the python env from setup_env.sh.
"""
import argparse, json, os, sys, types

ap = argparse.ArgumentParser()
ap.add_argument("--notebook", required=True)
ap.add_argument("--port", type=int, default=8000)
ap.add_argument("--token", default="TESTTOKEN123456")
ap.add_argument("--fake-gpu", action="store_true")
ap.add_argument("--work-root", default="/tmp/pl_jobs")
ap.add_argument("--preload", default="general")
args = ap.parse_args()

os.environ["PIXELLIFT_ALLOW_CPU"] = "1"
os.environ["PIXELLIFT_WORK_ROOT"] = args.work_root

nb = json.load(open(args.notebook))
code = None
for c in nb["cells"]:
    src = "".join(c["source"])
    if c["cell_type"] == "code" and "# @title Step 2" in src.splitlines()[0]:
        code = src
assert code, "Step 2 cell not found"
marker = "# ---- LAUNCH ----"
assert marker in code, "LAUNCH marker not found in Step 2 cell"
code = code.split(marker)[0]

import torch  # noqa: E402
ns = {"__name__": "pixellift_nb"}
exec(compile(code, "notebook_cell2", "exec"), ns)

if args.fake_gpu:
    torch.cuda.is_available = lambda: True
    torch.cuda.get_device_name = lambda i=0: "Tesla T4 (SIMULATED, CPU harness)"
    torch.cuda.get_device_properties = lambda i=0: types.SimpleNamespace(total_memory=int(15.0 * 1024 ** 3))
    torch.cuda.empty_cache = lambda: None
ns["SESSION_TOKEN"] = args.token
if "start_pruner" in ns:
    ns["start_pruner"]()
if args.preload:
    ns["get_model"](args.preload)

import uvicorn  # noqa: E402
print(f"harness backend on http://127.0.0.1:{args.port} token={args.token}", flush=True)
uvicorn.run(ns["app"], host="127.0.0.1", port=args.port, log_level="warning")
