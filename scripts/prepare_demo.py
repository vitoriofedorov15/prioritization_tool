"""Rebuild the public sample's similarity table with python -m scripts.prepare_demo."""
import json
from pathlib import Path

from backend.services.similarity import encode, neighbors

ROOT = Path(__file__).resolve().parents[1]


def main():
    source = ROOT / "examples/ai-intake/verification-duplicate-check.json"
    batches = json.loads(source.read_text(encoding="utf-8"))["batches"]
    drafts = [item for batch in batches for item in batch["requirements"]]
    vectors = encode([item["description"] for item in drafts])
    scores = neighbors([item["requirement_id"] for item in drafts], vectors, -1, len(drafts))
    target = ROOT / "frontend/src/demo/neighbors.json"
    target.write_text(json.dumps(scores, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
