"""Real FFmpeg OLD unread-stderr deadlock vs NEW log-file pattern (offline)."""
import array
import fcntl
import json
import os
from pathlib import Path
import select
import subprocess
import termios
import threading
import time

results = {}
frame = bytes(64*64*3)
base = ["ffmpeg", "-y", "-hide_banner", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "64x64", "-r", "30", "-i", "-", "-vf", "showinfo", "-f", "null", "-"]
p = subprocess.Popen(base[:3]+["-loglevel", "debug"]+base[3:], stdin=subprocess.PIPE, stderr=subprocess.PIPE, stdout=subprocess.DEVNULL)
try:
    try:
        fcntl.fcntl(p.stderr.fileno(), fcntl.F_SETPIPE_SZ, 65536)
    except PermissionError:
        pass
    capacity = fcntl.fcntl(p.stderr.fileno(), fcntl.F_GETPIPE_SZ)
    state = {"frames":0, "error":None}
    def write():
        try:
            for i in range(2000):
                p.stdin.write(frame)
                state["frames"] += 1
            p.stdin.close()
        except Exception as e:
            state["error"] = str(e)
    t = threading.Thread(target=write, daemon=True)
    t.start()
    deadline = time.monotonic()+10
    previous, stable = -1, 0
    while time.monotonic() < deadline:
        time.sleep(.15)
        stable = stable+1 if state["frames"] == previous else 0
        previous = state["frames"]
        if stable >= 5: break
    queued = array.array("i",[0])
    fcntl.ioctl(p.stderr.fileno(), termios.FIONREAD, queued, True)
    assert t.is_alive() and state["frames"] < 2000 and queued[0] > capacity*.8
    frozen_at = state["frames"]
    results["old"] = dict(blocked=True, frames_before_block=frozen_at, stderr_queued=queued[0], pipe_capacity=capacity)
    # Reading stderr makes the exact same writer advance and finish.
    def drain():
        for _ in iter(lambda: p.stderr.read(65536), b""): pass
    reader = threading.Thread(target=drain, daemon=True)
    reader.start()
    t.join(30)
    assert not t.is_alive() and state["frames"] == 2000, state
    assert p.wait(timeout=10) == 0
    results["old"]["finishes_after_drain"] = True
finally:
    if p.poll() is None: p.kill()
    p.wait()
    p.stderr.close()

log = Path(os.environ.get("PIXELLIFT_EVIDENCE", "."))/"new_pattern.log"
log.parent.mkdir(exist_ok=True, parents=True)
with log.open("wb") as f:
    p = subprocess.Popen(base[:3]+["-loglevel", "error", "-nostats"]+base[3:], stdin=subprocess.PIPE, stderr=f, stdout=subprocess.DEVNULL)
    started = time.monotonic()
    for _ in range(2000): p.stdin.write(frame)
    p.stdin.close()
    assert p.wait(timeout=30) == 0
results["new"] = dict(frames=2000, elapsed_seconds=round(time.monotonic()-started,3), log_bytes=log.stat().st_size, completed=True)
print(json.dumps(results, indent=2))
