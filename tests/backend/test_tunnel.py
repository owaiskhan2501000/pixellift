"""SIMULATED cloudflared and local HTTP probes. Never opens a public tunnel."""
import ast
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import subprocess
import threading
import time
import types
import urllib.error
import urllib.parse
import urllib.request

import pytest

NOTEBOOK = Path(os.environ.get("PIXELLIFT_NOTEBOOK", Path(__file__).parents[2] / "notebooks/PixelLift_Colab_GPU_Backend.ipynb"))
CODE = "".join(json.loads(NOTEBOOK.read_text())["cells"][2]["source"])
REAL_SLEEP = time.sleep


def tunnel_ns():
    # Run the actual notebook helper definitions, without launch side effects.
    tree = ast.parse(CODE.split("# ---- LAUNCH ----")[1])
    nodes = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in ("_open_tunnel", "_tunnel_answers")]
    import re
    ns = dict(re=re, subprocess=subprocess, threading=threading, urllib=types.SimpleNamespace(request=urllib.request, error=urllib.error),
              time=types.SimpleNamespace(time=time.time, sleep=lambda t: REAL_SLEEP(min(t, .03))),
              SESSION_TOKEN="SIMULATED-TOKEN", TUNNEL_RE=re.compile(r"https://([a-zA-Z0-9-]+)\.trycloudflare\.com"))
    return ns, nodes


@pytest.mark.parametrize("channel", ["stdout", "stderr", "exit"])
def test_A11_open_tunnel_fake_binary(channel, tmp_path, capsys):
    ns, nodes = tunnel_ns()
    fake = tmp_path/"cloudflared"
    count = tmp_path/"attempts"
    fake.write_text("#!/usr/bin/env python3\nimport sys,time\n"
                    f"with open({str(count)!r},'a') as f:f.write('attempt\\n')\n" +
                    ("" if channel == "exit" else
                     f"out=sys.{'stdout' if channel == 'stdout' else 'stderr'}\n"
                     "print('noise https://api.trycloudflare.com',file=out,flush=True)\n"
                     "time.sleep(.05)\nprint('https://abc-def-123.trycloudflare.com',file=out,flush=True)\ntime.sleep(1)\n"))
    fake.chmod(0o755)
    mod = ast.Module(body=nodes, type_ignores=[])
    # Replace only the binary path, not the helper implementation.
    class Swap(ast.NodeTransformer):
        def visit_Constant(self, n):
            return ast.copy_location(ast.Constant(str(fake)), n) if n.value == "/usr/local/bin/cloudflared" else n
    exec(compile(ast.fix_missing_locations(Swap().visit(mod)), "notebook_tunnel.py", "exec"), ns)
    p, url = ns["_open_tunnel"](attempts=2)
    if channel == "exit":
        assert (p, url) == (None, None)
        assert count.read_text().count("attempt") == 2
        assert "Tunnel attempt 2/2 failed" in capsys.readouterr().out
    else:
        try:
            assert url == "https://abc-def-123.trycloudflare.com"
        finally:
            p.terminate()
            p.wait(timeout=5)


@contextlib.contextmanager
def local_probe(initial=502):
    state = dict(code=initial, requests=[], success_at=None)
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            code = state["code"]
            state["requests"].append(code)
            if code < 500: state["success_at"] = time.monotonic()
            self.send_response(code)
            self.end_headers()
        def log_message(self, *args): pass
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield "http://127.0.0.1:"+str(server.server_port), state
    finally:
        server.shutdown()
        server.server_close()


@pytest.mark.parametrize("code,expected", [(530,False),(502,False),(200,True),(401,True)])
def test_A11_tunnel_probe_statuses(code, expected):
    ns, nodes = tunnel_ns()
    exec(compile(ast.Module(body=nodes, type_ignores=[]), "notebook_tunnel.py", "exec"), ns)
    with local_probe(code) as (url, state):
        assert ns["_tunnel_answers"](url, timeout=.1) is expected
    assert ns["_tunnel_answers"]("http://127.0.0.1:1", timeout=.1) is False


def test_A11_launch_prints_link_only_after_probe_success(tmp_path):
    # Real LAUNCH code, simulated binary/GPU/server startup and local HTTP tunnel.
    # The public tunnel URL is redirected at urllib's request seam to the local server.
    fake = tmp_path/"cloudflared"
    fake.write_text("#!/usr/bin/env python3\nimport time\n"
                    "print('https://api.trycloudflare.com',flush=True)\n"
                    "print('https://abc-def-123.trycloudflare.com',flush=True)\ntime.sleep(3)\n")
    fake.chmod(0o755)
    with local_probe(502) as (url, state):
        def flip():
            REAL_SLEEP(2.1)
            state["code"] = 401
        threading.Thread(target=flip, daemon=True).start()
        ns, _ = tunnel_ns()
        real_request = urllib.request.Request
        def request(uri, **kw):
            return real_request(uri.replace("https://abc-def-123.trycloudflare.com", url), **kw)
        ns.update(SITE_ORIGIN="https://pixellift-rust.vercel.app", SESSION_TOKEN="simulated token/+&",
                  quote=urllib.parse.quote, start_pruner=lambda:None, get_model=lambda key:None, app=None,
                  uvicorn=types.SimpleNamespace(run=lambda *a, **kw:None),
                  urllib=types.SimpleNamespace(error=urllib.error, request=types.SimpleNamespace(
                      Request=request, urlopen=lambda uri, **kw: urllib.request.urlopen(
                          url+"/health" if isinstance(uri, str) and "127.0.0.1:8000" in uri else uri, **kw))))
        printed = []
        def record(*args, **kwargs):
            printed.append((time.monotonic(), " ".join(map(str, args))))
        ns["print"] = record
        source = CODE.split("# ---- LAUNCH ----")[1].replace('"/usr/local/bin/cloudflared"', repr(str(fake)))
        exec(compile(source, "notebook_launch.py", "exec"), ns)
        links = [(t, line.strip()) for t, line in printed if "/#url=" in line]
        assert len(links) == 1
        stamp, link = links[0]
        assert state["success_at"] is not None and stamp >= state["success_at"]
        assert 502 in state["requests"] and 401 in state["requests"]
        # Node uses exactly the browser parser the frontend uses.
        js = "const u=new URL(process.argv[1]);console.log(JSON.stringify(Object.fromEntries(new URLSearchParams(u.hash.slice(1)))))"
        parsed = json.loads(subprocess.check_output(["node","-e",js,link], text=True))
        assert parsed == {"url":"https://abc-def-123.trycloudflare.com", "token":"simulated token/+&"}
        print("SIMULATED launch probes:", len(state["requests"])-1, "x 502 then 401; link printed after success:", link)


def test_A11_launch_readable_error_no_url(tmp_path):
    fake = tmp_path/"cloudflared"
    fake.write_text("#!/bin/sh\necho 'simulated cloudflared exited without a URL' >&2\nexit 1\n")
    fake.chmod(0o755)
    with local_probe(200) as (url, state):
        ns, _ = tunnel_ns()
        ns.update(start_pruner=lambda:None, get_model=lambda key:None, app=None,
                  uvicorn=types.SimpleNamespace(run=lambda *a, **kw:None),
                  urllib=types.SimpleNamespace(error=urllib.error, request=types.SimpleNamespace(
                      urlopen=lambda *a, **kw: urllib.request.urlopen(url+"/health", **kw))))
        source = CODE.split("# ---- LAUNCH ----")[1].replace('"/usr/local/bin/cloudflared"', repr(str(fake)))
        captured = io.StringIO()
        with contextlib.redirect_stdout(captured), pytest.raises(RuntimeError, match="Could not obtain a Cloudflare tunnel URL"):
            exec(compile(source, "notebook_launch.py", "exec"), ns)
        assert "1-CLICK LINK TO AUTO-CONNECT" not in captured.getvalue()
        assert "Tunnel attempt 3/3 failed." in captured.getvalue()


def test_A11_timed_out_process_is_reaped(tmp_path):
    fake = tmp_path/"cloudflared"
    fake.write_text("#!/usr/bin/env python3\nimport time\ntime.sleep(10)\n")
    fake.chmod(0o755)
    ns, nodes = tunnel_ns()
    children = []
    def popen(*args, **kwargs):
        p = subprocess.Popen(*args, **kwargs)
        children.append(p)
        return p
    # Accelerated timeout only; the process and terminate/wait are real.
    ns["time"] = types.SimpleNamespace(time=lambda:time.time()*1000, sleep=lambda t:REAL_SLEEP(.005))
    ns["subprocess"] = types.SimpleNamespace(Popen=popen, PIPE=subprocess.PIPE, STDOUT=subprocess.STDOUT,
                                            TimeoutExpired=subprocess.TimeoutExpired)
    source = ast.unparse(ast.Module(body=nodes, type_ignores=[])).replace("'/usr/local/bin/cloudflared'", repr(str(fake)))
    exec(compile(source, "notebook_tunnel.py", "exec"), ns)
    try:
        assert ns["_open_tunnel"](attempts=1) == (None, None)
        assert children[0].returncode == -15, "terminated child was not reaped"
    finally:
        for p in children:
            if p.poll() is None: p.kill()
            p.wait(timeout=5)
