"""CPU integration tests for the actual notebook sources, not a duplicate server."""
import ast
import concurrent.futures
import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import threading
import time
import types
import urllib.parse

import cv2
import numpy as np
from PIL import Image
import pytest
import torch
from fastapi.testclient import TestClient

NOTEBOOK = Path(os.environ.get("PIXELLIFT_NOTEBOOK", Path(__file__).parents[2] / "notebooks/PixelLift_Colab_GPU_Backend.ipynb"))
NB = json.loads(NOTEBOOK.read_text())
CELL1 = "".join(NB["cells"][1]["source"])
CELL2 = "".join(NB["cells"][2]["source"])


@pytest.fixture(scope="session")
def b(tmp_path_factory):
    torch.set_num_threads(4)
    os.environ["PIXELLIFT_ALLOW_CPU"] = "1"
    os.environ["PIXELLIFT_WORK_ROOT"] = str(tmp_path_factory.mktemp("jobs"))
    m = types.ModuleType("notebook_backend")
    exec(compile(CELL2.split("# ---- LAUNCH ----")[0], "notebook_step2.py", "exec"), m.__dict__)
    return m


@pytest.fixture(autouse=True)
def reset(b, monkeypatch):
    b.JOBS.clear()
    b.CANCELLED_JOBS.clear()
    b.PREFERRED_TILE["tile"] = 512
    assert not b.GPU_LOCK.locked()
    yield
    assert not b.GPU_LOCK.locked()


def job(b, name="input.png", media="image", scale=2):
    import uuid
    jid = uuid.uuid4().hex[:12]
    d = b.WORK_ROOT / jid
    d.mkdir()
    src = d / name
    out = d / f"output_{scale}x_pixellift{'.mp4' if media == 'video' else '.png'}"
    b.JOBS[jid] = dict(job_id=jid, status="queued", progress=1, message="", media_type=media,
                       output_path=str(out), output_filename=out.name, output_mime="image/png",
                       note="", error=None, eta_seconds=None)
    return jid, src, out


def png_bytes(size=(24, 16), mode="RGB"):
    f = io.BytesIO()
    Image.new(mode, size, (60, 120, 180, 100) if mode == "RGBA" else (60, 120, 180)).save(f, format="PNG")
    return f.getvalue()


def wait_job(b, jid, timeout=40):
    end = time.monotonic() + timeout
    samples = []
    while time.monotonic() < end:
        j = b.JOBS[jid]
        samples.append(j["progress"])
        if j["status"] not in b.ACTIVE_STATES and not j.get("worker_active"):
            assert samples == sorted(samples), samples
            return j, samples
        time.sleep(.1)
    raise AssertionError(f"job hung: {b.JOBS[jid]}")


def clip(path, size="160x90", fps=10, seconds=3, audio=True):
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"testsrc2=size={size}:rate={fps}:duration={seconds}"]
    if audio:
        cmd += ["-f", "lavfi", "-i", f"sine=frequency=440:sample_rate=44100:duration={seconds}"]
    cmd += ["-c:v", "libx264", "-threads", "1", "-pix_fmt", "yuv420p"]
    if audio:
        cmd += ["-c:a", "aac"]
    subprocess.run(cmd + [str(path)], check=True, timeout=30)


def probe(path):
    return json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)]))


def fake_up(img, model_key="general", target_scale=2, on_tile=None, **kw):
    """Simulated inference ONLY for control-flow / large dimension tests."""
    if on_tile:
        on_tile(0, 1)
        on_tile(1, 1)
    return cv2.resize(img, None, fx=target_scale, fy=target_scale)


def test_A1_real_video_audio_progress(b, monkeypatch, tmp_path):
    jid, src, out = job(b, "input.mp4", "video")
    clip(src)
    history = []
    orig = b.upd
    def track(j, **kw):
        orig(j, **kw)
        history.append((b.JOBS[j]["progress"], b.JOBS[j].get("eta_seconds")))
    monkeypatch.setattr(b, "upd", track)
    started = time.monotonic()
    b.run_video_job(jid, src, out, "general", 2, "balanced")
    j = b.JOBS[jid]
    assert j["status"] == "completed", j
    data = probe(out)
    v = next(x for x in data["streams"] if x["codec_type"] == "video")
    a = next(x for x in data["streams"] if x["codec_type"] == "audio")
    assert (v["codec_name"], a["codec_name"]) == ("h264", "aac")
    assert (v["width"], v["height"]) == (320, 180)
    assert abs(int(v["nb_frames"]) - 30) <= 1
    assert abs(float(v["duration"]) - 3) <= .1
    assert [p for p, _ in history] == sorted(p for p, _ in history)
    assert all(eta is None or 0 <= eta < 36000 for _, eta in history)
    assert out.with_suffix(".log").stat().st_size < 4096
    assert not src.exists()
    print("REAL CPU video", round(time.monotonic()-started, 2), "seconds", v["nb_frames"], v["duration"], history)


def test_A2_ffmpeg_dies_releases_lock(b, monkeypatch):
    jid, src, out = job(b, "input.mp4", "video")
    clip(src, seconds=1)
    popen = b.subprocess.Popen
    children = []
    logs = []
    def capture(cmd, *a, **kw):
        p = popen(cmd, *a, **kw)
        if cmd[0] == "ffmpeg":
            children.append(p)
            logs.append(kw["stderr"])
        return p
    calls = []
    def kill_midway(*a, **kw):
        calls.append(1)
        if len(calls) == 2:
            logs[0].write(b"FORCED FFmpeg diagnostic\n")
            logs[0].flush()
            children[0].kill()  # actual SIGKILL after one frame was written
            children[0].wait(timeout=5)
        return fake_up(*a, **kw)
    monkeypatch.setattr(b.subprocess, "Popen", capture)
    monkeypatch.setattr(b, "upscale_bgr_tiled", kill_midway)
    b.run_video_job(jid, src, out, "general", 2, "balanced")
    assert b.JOBS[jid]["status"] == "error"
    assert "FORCED FFmpeg diagnostic" in b.JOBS[jid]["error"]
    assert children and all(p.poll() is not None for p in children)
    assert not b.GPU_LOCK.locked() and not src.exists() and not out.exists()
    jid, src, out = job(b)
    src.write_bytes(png_bytes())
    b.run_image_job(jid, src, out, "general", 2, "png")
    assert b.JOBS[jid]["status"] == "completed"


@pytest.mark.parametrize("outcome", ["cancelled", "error"])
def test_A4_A9_encoding_race_removes_output(b, monkeypatch, outcome):
    jid, src, out = job(b)
    src.write_bytes(png_bytes())
    write = b.cv2.imwrite
    def interrupt(*args, **kwargs):
        ok = write(*args, **kwargs)
        assert out.exists()
        if outcome == "cancelled":
            b.cancel(jid, x_token=b.SESSION_TOKEN)
        else:
            raise RuntimeError("simulated encoder error after creating the file")
        return ok
    monkeypatch.setattr(b.cv2, "imwrite", interrupt)
    b.run_image_job(jid, src, out, "general", 2, "png")
    assert b.JOBS[jid]["status"] == outcome
    assert not out.exists() and not src.exists()


@pytest.mark.parametrize("seconds,fps,needle", [(62, 1, "seconds"), (45, 60, "2700 frames")])
def test_A3_metadata_limits_before_inference(b, monkeypatch, seconds, fps, needle):
    jid, src, out = job(b, "input.mp4", "video")
    clip(src, size="16x16", fps=fps, seconds=seconds, audio=False)
    monkeypatch.setattr(b, "upscale_bgr_tiled", lambda *a, **k: pytest.fail("must reject before inference"))
    b.run_video_job(jid, src, out, "general", 2, "balanced")
    assert b.JOBS[jid]["status"] == "error"
    assert needle in b.JOBS[jid]["error"]
    assert not src.exists()


def test_A3_unknown_metadata_loop_guard(b, monkeypatch):
    jid, src, out = job(b, "input.mp4", "video")
    clip(src, size="16x16", seconds=1, audio=False)
    monkeypatch.setattr(b, "probe_video", lambda p: dict(fps=10, duration=0, frames=0))
    monkeypatch.setattr(b, "MAX_VIDEO_FRAMES", 3)
    calls = []
    def up(*a, **kw):
        calls.append(1)
        return fake_up(*a, **kw)
    monkeypatch.setattr(b, "upscale_bgr_tiled", up)
    b.run_video_job(jid, src, out, "general", 2, "balanced")
    assert len(calls) == 3
    assert "more than 3 frames" in b.JOBS[jid]["error"]
    assert not src.exists() and not out.exists()


@pytest.mark.parametrize("dims,expected", [((1920, 1080), "lowered"), ((3840, 2160), "already about 4K")])
def test_A3_4k_cap(b, monkeypatch, dims, expected):
    jid, src, out = job(b, "input.mp4", "video", scale=4)
    clip(src, size=f"{dims[0]}x{dims[1]}", seconds=.1, audio=False)
    # Real source dimensions, OpenCV decode and FFmpeg encode; simulated inference
    # avoids allocating the model's intermediate 8K tensor just to test a cap.
    monkeypatch.setattr(b, "upscale_bgr_tiled", fake_up)
    b.run_video_job(jid, src, out, "general", 4, "balanced")
    j = b.JOBS[jid]
    if expected == "lowered":
        assert j["status"] == "completed", j
        assert j["output_dims"] == "3840x2160" and "4x to 2x" in j["note"]
        assert "_2x_" in j["output_filename"]
        assert Path(j["output_path"]).exists()
    else:
        assert j["status"] == "error" and expected in j["error"]


def test_A3_odd_dimensions_and_rotated_video(b, monkeypatch):
    monkeypatch.setattr(b, "upscale_bgr_tiled", fake_up)
    for rotated in (False, True):
        jid, src, out = job(b, "input.mp4", "video", scale=3)
        if not rotated:
            # libx264rgb supports odd source size without subsampling/cropping.
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i",
                            "testsrc=size=161x91:rate=10:duration=0.2", "-c:v", "libx264rgb", "-threads", "1", str(src)], check=True)
            expected = "482x272"
        else:
            tmp = src.with_name("base.mp4")
            clip(tmp, size="160x90", seconds=.2, audio=False)
            raw_cap = cv2.VideoCapture(str(tmp))
            ok, raw = raw_cap.read()
            raw_cap.release()
            assert ok
            # A +90° display-matrix rotation means counterclockwise presentation.
            oriented = cv2.rotate(raw, cv2.ROTATE_90_COUNTERCLOCKWISE)
            expected_pixels = cv2.resize(oriented, (270, 480))
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-c", "copy", "-metadata:s:v:0", "rotate=90", str(src)], check=True)
            tmp.unlink()
            expected = "270x480"
        b.run_video_job(jid, src, out, "general", 3, "balanced")
        assert b.JOBS[jid]["status"] == "completed", b.JOBS[jid]
        assert b.JOBS[jid]["output_dims"] == expected
        v = probe(out)["streams"][0]
        assert f'{v["width"]}x{v["height"]}' == expected
        if rotated:
            cap = cv2.VideoCapture(str(out))
            ok, actual = cap.read()
            cap.release()
            assert ok
            mean_abs = np.abs(actual.astype(float)-expected_pixels).mean()
            wrong_abs = np.abs(actual.astype(float)-cv2.rotate(expected_pixels, cv2.ROTATE_180)).mean()
            assert mean_abs < 8 and mean_abs < wrong_abs/4
            print("Phone rotation: output vs correctly oriented expected MAE", mean_abs,
                  "; wrong 180-degree orientation MAE", wrong_abs)


def test_A4_real_tiles_progress_and_cancel(b, monkeypatch):
    # Actual model, multiple 128px tiles, 100ms HTTP polling.
    monkeypatch.setitem(b.PREFERRED_TILE, "tile", 128)
    with TestClient(b.app) as c:
        headers = {"X-Token": b.SESSION_TOKEN}
        r = c.post("/upscale", headers=headers, files={"file": ("tiles.png", png_bytes((300, 260)))}, data={"scale": "2"})
        jid = r.json()["job_id"]
        samples = []
        deadline = time.monotonic()+90
        while time.monotonic() < deadline:
            j = c.get(f"/status/{jid}", headers=headers).json()
            samples.append(j["progress"])
            if j["status"] == "completed":
                break
            time.sleep(.1)
        assert j["status"] == "completed", j
        assert samples == sorted(samples)
        assert len(set(p for p in samples if 15 < p < 90)) >= 2, samples
        print("REAL tile progress @100ms:", samples)
        r = c.post("/upscale", headers=headers, files={"file": ("cancel.png", png_bytes((300, 260)))})
        jid = r.json()["job_id"]
        deadline = time.monotonic()+15
        while b.JOBS[jid]["progress"] < 23 and time.monotonic() < deadline:
            time.sleep(.1)
        started = time.monotonic()
        assert c.post(f"/cancel/{jid}", headers=headers).status_code == 200
        j, _ = wait_job(b, jid, timeout=10)
        assert j["status"] == "cancelled" and time.monotonic()-started < 10
        assert not Path(j["output_path"]).exists()
        assert not list((b.WORK_ROOT / jid).glob("input.*"))
        print("REAL cancel latency:", round(time.monotonic()-started, 3))


def test_A4_cancel_queued_and_A9_active_not_pruned(b, monkeypatch):
    monkeypatch.setattr(b, "upscale_bgr_tiled", fake_up)
    with TestClient(b.app) as c:
        h = {"X-Token": b.SESSION_TOKEN}
        b.GPU_LOCK.acquire()
        try:
            jid = c.post("/upscale", headers=h, files={"file": ("queued.png", png_bytes())}).json()["job_id"]
            time.sleep(.1)
            assert b.JOBS[jid]["status"] == "queued"
            c.post(f"/cancel/{jid}", headers=h)
            b.JOBS[jid]["finished_at"] = time.time()-10000
            # Simulate TTL expiring while the worker is still stopping.
            b.JOBS[jid]["worker_active"] = True
            b.prune_jobs()
            assert jid in b.JOBS and jid in b.CANCELLED_JOBS
            deadline = time.monotonic()+2
            while b.JOBS[jid].get("worker_active") and time.monotonic() < deadline:
                time.sleep(.02)
            assert not b.JOBS[jid].get("worker_active"), "queued cancellation waited for GPU_LOCK"
            assert b.GPU_LOCK.locked() and not list((b.WORK_ROOT / jid).glob("input.*"))
        finally:
            b.GPU_LOCK.release()
        j, _ = wait_job(b, jid)
        assert j["status"] == "cancelled"
        assert not Path(j["output_path"]).exists()
        assert not list((b.WORK_ROOT / jid).glob("input.*"))
        monkeypatch.setattr(b, "JOB_TTL_SECONDS", -1)
        b.prune_jobs()
        assert jid not in b.JOBS and jid not in b.CANCELLED_JOBS


def test_A4_video_cancel_A10_polling_concurrency(b, monkeypatch):
    original = b.upscale_bgr_tiled
    def slow(*a, **kw):
        time.sleep(.05)  # simulated scheduling delay; real CPU model + FFmpeg.
        return original(*a, **kw)
    monkeypatch.setattr(b, "upscale_bgr_tiled", slow)
    with TestClient(b.app) as c:
        h = {"X-Token": b.SESSION_TOKEN}
        import tempfile
        with tempfile.TemporaryDirectory() as td:
            src = Path(td)/"clip.mp4"
            clip(src, size="160x90", seconds=3)
            jid = c.post("/upscale", headers=h, files={"file": ("clip.mp4", src.read_bytes())}).json()["job_id"]
        deadline = time.monotonic()+10
        while not b.GPU_LOCK.locked() and time.monotonic() < deadline: time.sleep(.01)
        second = c.post("/upscale", headers=h, files={"file": ("second.png", png_bytes())}).json()["job_id"]
        time.sleep(.05)
        assert b.JOBS[second]["status"] == "queued"
        started = time.monotonic()
        with concurrent.futures.ThreadPoolExecutor(max_workers=50) as ex:
            codes = list(ex.map(lambda _: c.get(f"/status/{jid}", headers=h).status_code, range(50)))
        assert codes == [200]*50 and time.monotonic()-started < 5
        assert c.get("/health", headers=h).json()["busy"] is True
        c.post(f"/cancel/{jid}", headers=h)
        j, _ = wait_job(b, jid)
        assert j["status"] == "cancelled"
        assert not Path(j["output_path"]).exists()
        j, _ = wait_job(b, second)
        assert j["status"] == "completed"
        assert not list((b.WORK_ROOT / jid).glob("input.*"))
        print("50 parallel status requests:", round(time.monotonic()-started, 3), "seconds incl cancellation/second job")


def test_A5_simulated_oom_fallback_and_monotonic_progress(b, monkeypatch):
    class Model:
        scale = 4
        calls = 0
        def __call__(self, x):
            self.calls += 1
            if self.calls == 1:
                raise torch.cuda.OutOfMemoryError("simulated CUDA out of memory")
            return torch.nn.functional.interpolate(x, scale_factor=4, mode="nearest")
    m = Model()
    monkeypatch.setattr(b, "get_model", lambda key: m)
    tiles = []
    original_pass = b._upscale_pass
    def record_pass(img, model, tile, pad, on_tile):
        tiles.append(tile)
        return original_pass(img, model, tile, pad, on_tile)
    monkeypatch.setattr(b, "_upscale_pass", record_pass)
    out = b.upscale_bgr_tiled(np.zeros((20, 24, 3), np.uint8), "general", 2)
    assert out.shape == (40, 48, 3) and m.calls == 2
    assert b.PREFERRED_TILE["tile"] == 256 and tiles == [512, 256]
    b.upscale_bgr_tiled(np.zeros((20, 24, 3), np.uint8), "general", 2)
    assert tiles == [512, 256, 256]  # later frames do not try 512 again
    class AlwaysOOM:
        scale = 4
        def __call__(self, x): raise RuntimeError("CUDA out of memory (simulated)")
    monkeypatch.setattr(b, "get_model", lambda key: AlwaysOOM())
    with pytest.raises(RuntimeError, match="even with 128 px tiles"):
        b.upscale_bgr_tiled(np.zeros((4, 4, 3), np.uint8), "general")
    jid, _, _ = job(b)
    b.upd(jid, progress=70)
    b.upd(jid, progress=15)  # retry after part of a pass must not move the bar backwards
    assert b.JOBS[jid]["progress"] == 70


def test_A5_real_tile_numeric_seams(b, tmp_path):
    # Smooth gradient + sharp edges; save comparison for visual review.
    y, x = np.mgrid[:160, :260]
    img = np.dstack([(x % 256), (y*255//160), (((x//32+y//32) % 2)*220)]).astype(np.uint8)
    a = b.upscale_bgr_tiled(img, "general", 2, tile=512)
    c = b.upscale_bgr_tiled(img, "general", 2, tile=128)
    delta = np.abs(a.astype(int)-c.astype(int))
    # Tile padding limits approximation error; measure boundary error separately.
    edges = np.concatenate([delta[:, 254:258].ravel(), delta[254:258, :].ravel()])
    print("REAL tile=512 vs128: max_abs", delta.max(), "mean_abs", delta.mean(), "border_mean", edges.mean())
    assert delta.mean() < 2 and edges.mean() < 5
    dest = Path(os.environ.get("PIXELLIFT_EVIDENCE", str(tmp_path)))
    dest.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(dest/"tile512.png"), a)
    cv2.imwrite(str(dest/"tile128.png"), c)
    cv2.imwrite(str(dest/"tile_diff_8x.png"), np.clip(delta*8, 0, 255).astype(np.uint8))


@pytest.mark.parametrize("fmt", ["png", "webp", "jpg"])
def test_A6_alpha(b, fmt):
    jid, src, out = job(b)
    Image.new("RGBA", (12, 8), (30, 80, 160, 0)).save(src)
    out = out.with_suffix("."+fmt)
    b.run_image_job(jid, src, out, "general", 2, fmt)
    assert b.JOBS[jid]["status"] == "completed", b.JOBS[jid]
    im = Image.open(out)
    assert im.size == (24, 16)
    if fmt != "jpg":
        assert "A" in im.getbands()
        assert np.max(np.asarray(im.getchannel("A"))) == 0
    else:
        assert np.asarray(im).min() >= 250
        assert "flattened on white" in b.JOBS[jid]["note"]


@pytest.mark.parametrize("mode,ext", [("I;16", ".png"), ("L", ".png"), ("LA", ".png"), ("RGB", ".bmp"), ("RGBA", ".tiff"), ("RGB", ".webp"), ("RGB", ".jpg")])
def test_A6_formats_auto_exif(b, mode, ext):
    with TestClient(b.app) as c:
        if mode == "I;16":
            im = Image.fromarray(np.arange(96, dtype=np.uint16).reshape(8, 12)*600)
        else:
            im = Image.new(mode, (12, 8))
        f = io.BytesIO()
        if ext == ".jpg":
            exif = Image.Exif()
            exif[274] = 6
            im.save(f, format="JPEG", exif=exif)
        else:
            im.save(f, format={".png":"PNG", ".bmp":"BMP", ".tiff":"TIFF", ".webp":"WEBP"}[ext])
        h = {"X-Token": b.SESSION_TOKEN}
        r = c.post("/upscale", headers=h, files={"file": ("input"+ext, f.getvalue())}, data={"scale":"2", "output_format":"auto"})
        j, _ = wait_job(b, r.json()["job_id"])
        assert j["status"] == "completed", j
        assert j["output_filename"].endswith(".jpg" if ext == ".jpg" else ".webp" if ext == ".webp" else ".png")
        result = Image.open(j["output_path"])
        assert result.size == ((16, 24) if ext == ".jpg" else (24, 16))
        if mode in ("LA", "RGBA"):
            assert "A" in result.getbands()
        if mode == "I;16":
            assert result.mode == "RGB"  # documented conversion to 8 bit for the model


def test_A6_webp_fallback(b, monkeypatch):
    monkeypatch.setattr(b, "WEBP_MAX_SIDE", 20)
    jid, src, out = job(b)
    src.write_bytes(png_bytes((12, 8)))
    b.run_image_job(jid, src, out.with_suffix(".webp"), "general", 2, "webp")
    j = b.JOBS[jid]
    assert j["status"] == "completed" and j["output_filename"].endswith(".jpg")
    assert "auto-saved as JPG" in j["note"] and Path(j["output_path"]).exists()


@pytest.mark.parametrize("limit,scale,expected", [(1200, 4, 3), (500, 4, 2), (200, 4, None)])
def test_A7_auto_scale(b, monkeypatch, limit, scale, expected):
    monkeypatch.setattr(b, "MAX_OUT_PIXELS", limit)
    jid, src, out = job(b, scale=scale)
    src.write_bytes(png_bytes((12, 8)))
    b.run_image_job(jid, src, out, "general", scale, "png")
    j = b.JOBS[jid]
    if expected:
        assert j["status"] == "completed", j
        assert j["output_dims"] == f"{12*expected}x{8*expected}"
        assert f"_{expected}x_" in j["output_filename"]
        assert f"4x to {expected}x" in j["note"]
        assert Image.open(j["output_path"]).size == (12*expected, 8*expected)
    else:
        assert j["status"] == "error" and "smaller image" in j["error"]
    assert not src.exists()


@pytest.mark.parametrize("method,url", [("get","/health"),("post","/upscale"),("get","/status/missing"),("get","/download/missing"),("get","/preview/missing"),("post","/cancel/missing")])
@pytest.mark.parametrize("token", [None, "WRONG"])
def test_A8_all_routes_auth(b, method, url, token):
    with TestClient(b.app) as c:
        kw = {"headers": {"X-Token":token}} if token else {}
        if url == "/upscale": kw["files"] = {"file": ("x.png", png_bytes())}
        assert getattr(c, method)(url, **kw).status_code == 401


def test_A8_routes_cors_preview_download(b, monkeypatch):
    with TestClient(b.app) as c:
        h = {"X-Token": b.SESSION_TOKEN}
        for url in ("/docs", "/redoc", "/openapi.json"):
            assert c.get(url).status_code == 404
        for name in ("animated.gif", "x.exe", "x.pdf", "noextension"):
            assert c.post("/upscale", headers=h, files={"file": (name, png_bytes())}).status_code == 415
        gif = io.BytesIO()
        Image.new("RGB", (8, 8)).save(gif, format="GIF", save_all=True,
                                    append_images=[Image.new("RGB", (8, 8), "white")], duration=100, loop=0)
        assert c.post("/upscale", headers=h, files={"file": ("animated.gif", gif.getvalue())}).status_code == 415
        assert c.get("/status/missing", headers=h).status_code == 404
        assert c.get("/download/missing", headers=h).status_code == 404
        jid, src, out = job(b, media="video")
        assert c.get(f"/preview/{jid}", headers=h).status_code == 404
        assert c.get(f"/download/{jid}", headers=h).status_code == 404
        for origin in (b.SITE_ORIGIN, "http://localhost:3000", "https://evil.example"):
            r = c.options("/upscale", headers={"Origin": origin, "Access-Control-Request-Method":"POST", "Access-Control-Request-Headers":"x-token"})
            if "evil" in origin:
                assert "access-control-allow-origin" not in r.headers
            else:
                assert r.status_code == 200 and r.headers["access-control-allow-origin"] == origin
        # Simulate a large completed output (no inference needed for preview size test).
        jid, src, out = job(b)
        Image.new("RGB", (2300, 1200)).save(out)
        b.upd(jid, status="completed", progress=100)
        r = c.get(f"/preview/{jid}", headers=h)
        assert max(Image.open(io.BytesIO(r.content)).size) == 2200
        cached = out.parent/"preview.bin"
        stamp = cached.stat().st_mtime_ns
        assert c.get(f"/preview/{jid}", headers=h).content == r.content
        assert cached.stat().st_mtime_ns == stamp


@pytest.mark.parametrize("name", ["写真.png", "x"*300+".png", "..\\bad:name/\x01photo.png"])
def test_A8_A13_filenames(b, name):
    with TestClient(b.app) as c:
        h = {"X-Token": b.SESSION_TOKEN}
        r = c.post("/upscale", headers=h, files={"file": (name, png_bytes())}, data={"scale":"2"})
        assert r.status_code == 200
        j, _ = wait_job(b, r.json()["job_id"])
        assert j["status"] == "completed", j
        fn = j["output_filename"]
        assert len(fn.encode()) <= 220 and not any(x in fn for x in "/\\:\x01")
        r = c.get("/download/"+j["job_id"], headers=h)
        assert r.status_code == 200
        assert "attachment;" in r.headers["content-disposition"]
        if name == "写真.png":
            assert "filename*=utf-8''" in r.headers["content-disposition"]


def test_A9_daemon_pruning_after_download(b, monkeypatch):
    monkeypatch.setattr(b, "PRUNE_INTERVAL_SECONDS", .03)
    monkeypatch.setattr(b, "DOWNLOADED_GRACE_SECONDS", .03)
    t = b.start_pruner()
    assert t.daemon and b.start_pruner() is t
    with TestClient(b.app) as c:
        h = {"X-Token": b.SESSION_TOKEN}
        jid = c.post("/upscale", headers=h, files={"file": ("x.png", png_bytes())}).json()["job_id"]
        j, _ = wait_job(b, jid)
        assert c.get("/download/"+jid, headers=h).status_code == 200
        end = time.monotonic()+2
        while jid in b.JOBS and time.monotonic() < end: time.sleep(.02)
        assert jid not in b.JOBS
        assert not (b.WORK_ROOT/jid).exists()


def test_A13_upload_cap_missing_weights(b, monkeypatch):
    monkeypatch.setattr(b, "MAX_IMAGE_UPLOAD_BYTES", 32)
    with TestClient(b.app) as c:
        r = c.post("/upscale", headers={"X-Token":b.SESSION_TOKEN}, files={"file":("large.png", png_bytes())})
        assert r.status_code == 413 and "Upload exceeds" in r.json()["detail"]
        assert not b.JOBS


def test_A13_missing_weights_readable_error(b, monkeypatch):
    monkeypatch.setitem(b.WEIGHT_PATHS, "missing", "/not/a/weight.pth")
    b.MODEL_CACHE.pop("missing", None)
    with pytest.raises(RuntimeError, match="run Step 1 first"):
        b.get_model("missing")


def test_A13_cap_counts_multiple_chunks(b, monkeypatch):
    monkeypatch.setattr(b, "MAX_IMAGE_UPLOAD_BYTES", 1536*1024)
    with TestClient(b.app) as c:
        r = c.post("/upscale", headers={"X-Token":b.SESSION_TOKEN},
                   files={"file":("large.png", b"x"*(2*1024*1024))})
        assert r.status_code == 413 and not b.JOBS


def test_A9_error_cleanup_and_finished_count_pruning(b):
    with TestClient(b.app) as c:
        h = {"X-Token": b.SESSION_TOKEN}
        jid = c.post("/upscale", headers=h, files={"file":("broken.png", b"not an image")}).json()["job_id"]
        j, _ = wait_job(b, jid)
        assert j["status"] == "error" and "Could not decode" in j["error"]
        assert not list((b.WORK_ROOT / jid).glob("input.*"))
        assert not Path(j["output_path"]).exists()
    for _ in range(10):
        jid, src, out = job(b)
        b.upd(jid, status="cancelled")
        b.CANCELLED_JOBS.add(jid)
    b.prune_jobs()
    assert len(b.JOBS) == 8 and b.CANCELLED_JOBS <= set(b.JOBS)


def test_A10_two_simultaneous_uploads(b, monkeypatch):
    started = threading.Event()
    release = threading.Event()
    def gated(*a, **kw):
        started.set()
        assert release.wait(5)
        return fake_up(*a, **kw)
    monkeypatch.setattr(b, "upscale_bgr_tiled", gated)
    with TestClient(b.app) as c:
        h = {"X-Token":b.SESSION_TOKEN}
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
            futures = [ex.submit(c.post, "/upscale", headers=h, files={"file":(f"{i}.png", png_bytes())}) for i in range(2)]
            ids = [f.result().json()["job_id"] for f in futures]
        assert started.wait(2)
        time.sleep(.05)
        assert sorted(b.JOBS[i]["status"] for i in ids) == ["processing", "queued"]
        release.set()
        assert all(wait_job(b, i)[0]["status"] == "completed" for i in ids)


def test_A13_video_upload_cap(b, monkeypatch):
    monkeypatch.setattr(b, "MAX_VIDEO_UPLOAD_BYTES", 32)
    with TestClient(b.app) as c:
        r = c.post("/upscale", headers={"X-Token":b.SESSION_TOKEN}, files={"file":("large.mp4", b"x"*100)})
        assert r.status_code == 413 and "video limit" in r.json()["detail"]
        assert not b.JOBS


@pytest.mark.parametrize("model", ["general", "photo", "anime"])
def test_A12_all_three_real_models(b, model):
    jid, src, out = job(b)
    src.write_bytes(png_bytes((12, 8)))
    b.run_image_job(jid, src, out, model, 2, "png")
    assert b.JOBS[jid]["status"] == "completed", b.JOBS[jid]
    assert Image.open(out).size == (24, 16)


def test_A12_cell1_gpu_check_before_pip(b, monkeypatch):
    assert not torch.cuda.is_available()
    monkeypatch.setattr(subprocess, "check_call", lambda *a, **kw: pytest.fail("pip/apt/download ran before GPU check"))
    with pytest.raises(RuntimeError, match="GPU is NOT enabled"):
        exec(compile(CELL1, "notebook_step1.py", "exec"), {})


def test_A12_cpu_health_is_not_gpu_ready(b):
    health = b.health(x_token=b.SESSION_TOKEN)
    assert health["vram_gb"] == 0 and "CPU" in health["gpu"]


def test_A13_explicit_small_tile_is_honoured(b):
    totals = []
    out = b.upscale_bgr_tiled(np.zeros((64, 96, 3), np.uint8), "general", 2, tile=32,
                              on_tile=lambda done, total: totals.append((done, total)))
    assert totals[0] == (0, 6) and totals[-1] == (6, 6)
    assert out.shape == (128, 192, 3)


def test_A12_cloudflared_version_check(b, tmp_path):
    # Extract the real helper without running installation/download side effects.
    tree = ast.parse(CELL1)
    fn = next(x for x in tree.body if isinstance(x, ast.FunctionDef) and x.name == "_cloudflared_ok")
    p = tmp_path/"cloudflared"
    ns = dict(os=os, subprocess=subprocess, CLOUDFLARED_BIN=str(p), CLOUDFLARED_VERSION="2025.11.1")
    exec(compile(ast.Module(body=[fn], type_ignores=[]), "step1_helper.py", "exec"), ns)
    assert not ns["_cloudflared_ok"]()
    p.write_text("#!/bin/sh\necho cloudflared version 2025.11.1\n")
    p.chmod(0o755)
    assert ns["_cloudflared_ok"]()
    p.write_text("#!/bin/sh\necho cloudflared version 2024.1.0\n")
    assert not ns["_cloudflared_ok"]()
    p.write_text("#!/bin/sh\nexit 1\n")
    assert not ns["_cloudflared_ok"]()


def test_A12_notebook_structure_metadata():
    import nbformat
    nbformat.validate(nbformat.read(str(NOTEBOOK), as_version=4))
    assert NB["metadata"]["accelerator"] == "GPU"
    assert NB["metadata"]["colab"]["gpuType"] == "T4"
    assert all(c["metadata"]["cellView"] == "form" for c in NB["cells"][1:])
    assert CELL1.startswith("# @title") and CELL2.startswith("# @title")
    assert '# @param {type:"string"}' in CELL2
    for version in ("v2.3",):
        assert version in "".join(NB["cells"][0]["source"]) and version in CELL2
    assert '"version": "2.3"' in CELL2
