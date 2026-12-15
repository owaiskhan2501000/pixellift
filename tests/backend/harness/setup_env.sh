#!/usr/bin/env bash
# Run on a fresh worker sandbox. Creates a Python 3.12 venv (like Colab) with CPU torch + the notebook's pinned deps, and downloads the 3 weights.
set -euxo pipefail
uv venv --python 3.12 "$HOME/plvenv"
source "$HOME/plvenv/bin/activate"
uv pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
uv pip install "spandrel==0.4.1" "fastapi==0.115.6" "uvicorn==0.34.0" "python-multipart==0.0.20" opencv-python-headless numpy httpx pytest requests pillow
mkdir -p /content/weights
dl() { [ -s "/content/weights/$1" ] || wget -q -O "/content/weights/$1" "$2"; }
dl realesr-general-x4v3.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth
dl RealESRGAN_x4plus_anime_6B.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth
dl RealESRGAN_x4plus.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
ls -la /content/weights
