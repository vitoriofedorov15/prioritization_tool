"""Fetch the pinned MiniLM weights once. No user text or API keys are sent."""

import hashlib
from pathlib import Path
import sys

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from services.similarity import DIRECTORY, MODEL, REVISION


def download():
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    for name in ("tokenizer.json", "onnx/model.onnx"):
        url = f"https://huggingface.co/{MODEL}/resolve/{REVISION}/{name}"
        path = DIRECTORY / Path(name).name
        print(f"Downloading {name}...", flush=True)
        response = httpx.get(url, follow_redirects=True, timeout=120)
        response.raise_for_status()
        data = response.content
        if name == "tokenizer.json":
            actual = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
            expected = "cb202bfe2e3c98645018a6d12f182a434c9d3e02"
        else:
            actual = hashlib.sha256(data).hexdigest()
            expected = "6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452"
        if actual != expected:
            raise ValueError(f"Unexpected file contents for {name}")
        path.write_bytes(data)
    print(f"Ready in {DIRECTORY}")


if __name__ == "__main__":
    download()
