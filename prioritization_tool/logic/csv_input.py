"""Read English CSVs and accept column names from earlier desktop releases."""

import json
from pathlib import Path

import pandas as pd

LEGACY = json.loads(Path(__file__).with_name("legacy_labels.json").read_text(encoding="utf-8"))


def read_csv(path, **kwargs):
    frame = pd.read_csv(path, **kwargs)
    frame.columns = [LEGACY.get(col.strip(), col.strip()) for col in frame.columns]
    if not frame.columns.is_unique:
        raise ValueError("Duplicate column names after header normalization.")
    return frame
