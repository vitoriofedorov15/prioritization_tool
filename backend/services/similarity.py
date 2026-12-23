"""Small-corpus semantic search with a pinned, local MiniLM encoder."""

from functools import lru_cache
from pathlib import Path

import numpy as np

MODEL = "sentence-transformers/all-MiniLM-L6-v2"
REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
DIRECTORY = Path(__file__).resolve().parents[2] / ".models" / REVISION


@lru_cache(maxsize=1)
def _load():
    import onnxruntime as ort
    from tokenizers import Tokenizer

    tokenizer = Tokenizer.from_file(str(DIRECTORY / "tokenizer.json"))
    tokenizer.enable_padding()
    tokenizer.enable_truncation(max_length=256)
    session = ort.InferenceSession(str(DIRECTORY / "model.onnx"), providers=["CPUExecutionProvider"])
    return tokenizer, session


def encode(texts: list[str]) -> np.ndarray:
    tokenizer, session = _load()
    vectors = []
    for start in range(0, len(texts), 16):
        batch = tokenizer.encode_batch(texts[start:start + 16])
        mask = np.array([item.attention_mask for item in batch], dtype=np.int64)
        tokens = {
            "input_ids": np.array([item.ids for item in batch], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.zeros_like(mask),
        }
        hidden = session.run(None, tokens)[0]
        weights = mask[:, :, None].astype(np.float32)
        pooled = (hidden * weights).sum(axis=1) / weights.sum(axis=1)
        vectors.append(pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-12))
    return np.vstack(vectors)


def neighbors(ids, vectors, threshold, k):
    scores = np.clip(vectors @ vectors.T, -1, 1)
    return {
        key: [
            {"id": ids[j], "score": float(scores[i, j])}
            for j in np.argsort(-scores[i], kind="stable")
            if j != i and scores[i, j] >= threshold
        ][:k]
        for i, key in enumerate(ids)
    }
