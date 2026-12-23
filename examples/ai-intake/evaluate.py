"""Exploratory duplicate detection on fixed synthetic descriptions, without Gemini."""

from collections import Counter
from itertools import combinations
import json
from pathlib import Path
import re
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "backend"))
from services.similarity import encode, MODEL, REVISION


def tfidf(texts):
    counts = [Counter(re.findall(r"\b\w\w+\b", text.lower())) for text in texts]
    vocab = sorted(set().union(*counts))
    tf = np.array([[doc[token] for token in vocab] for doc in counts])
    idf = np.log((1 + len(tf)) / (1 + (tf > 0).sum(axis=0))) + 1
    matrix = tf * idf
    return matrix / np.maximum(np.linalg.norm(matrix, axis=1, keepdims=True), 1e-12)


def pairs(groups, encoder):
    items = [(group["topic"], index, row[0], row[4])
             for group in groups for index, row in enumerate(group["messages"])]
    vectors = encoder([item[-1] for item in items])
    scores = vectors @ vectors.T
    result = []
    for i, j in combinations(range(len(items)), 2):
        a, b = items[i], items[j]
        label = "unrelated" if a[0] != b[0] else "duplicate" if b[1] == 1 else "related"
        result.append((a[2], b[2], label, float(scores[i, j])))
    return result


def metrics(data, threshold):
    predicted = [row for row in data if row[3] >= threshold]
    tp = sum(row[2] == "duplicate" for row in predicted)
    fp = len(predicted) - tp
    fn = sum(row[2] == "duplicate" for row in data) - tp
    errors = [f"{a}/{b} ({label}, {score:.3f})" for a, b, label, score in data
              if (score >= threshold) != (label == "duplicate")]
    return {"tp": tp, "fp": fp, "fn": fn, "precision": tp / max(1, tp + fp),
            "recall": tp / max(1, tp + fn), "f1": 2 * tp / max(1, 2 * tp + fp + fn),
            "errors": errors}


def evaluate():
    groups = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
    report = {"model": MODEL, "revision": REVISION}
    for name, encoder in [("tfidf", tfidf), ("minilm", encode)]:
        dev = pairs([g for g in groups if g["split"] == "dev"], encoder)
        threshold = max((i / 100 for i in range(101)),
                        key=lambda t: (metrics(dev, t)["f1"], t))
        test = pairs([g for g in groups if g["split"] == "test"], encoder)
        report[name] = {"threshold": threshold, "dev": metrics(dev, threshold),
                        "test": metrics(test, threshold),
                        "test_labels": dict(Counter(row[2] for row in test))}
    return report


if __name__ == "__main__":
    print(json.dumps(evaluate(), indent=2))
