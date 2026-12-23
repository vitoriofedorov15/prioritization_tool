"""Serve only bundled, synthetic input files with previews from the same bytes."""

import csv
from io import StringIO
from pathlib import Path

from fastapi import APIRouter, HTTPException

router = APIRouter()
ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "prioritization_tool" / "assets"
FINTECH = ROOT / "examples" / "fintech-quarter"
AHP = ASSETS / "Fuzzy AHP example"
TOPSIS = ASSETS / "Fuzzy TOPSIS example"
DELPHI = ASSETS / "Fuzzy Delphi example"
INPUTS = {
    "moscow": {"requirements_file": FINTECH / "moscow.csv", "weights_file": FINTECH / "baseline-weights.csv"},
    "topsis": {"data_file": FINTECH / "topsis.csv"},
    "kano": {"data_file": ASSETS / "Kano example/kano_example.csv"},
    "fuzzy_ahp_type1": {"criteria_file": AHP / "fuzzy_ahp_type1_criteria.csv",
                        "alternatives_file": AHP / "fuzzy_ahp_type1_alternatives.csv",
                        "weights_file": AHP / "fuzzy_ahp_type1_weights.csv"},
    "fuzzy_ahp_type2": {"data_file": AHP / "fuzzy_ahp_type2_example.csv"},
    "fuzzy_topsis": {"data_file": TOPSIS / "fuzzy_type1_example.csv",
                     "scale_file": TOPSIS / "stakeholders_scales_fuzzy_topsis_example.csv"},
    "intuitionistic_topsis": {"data_file": TOPSIS / "intuitionistic_example.csv",
                              "scale_file": TOPSIS / "stakeholders_scales_int_topsis_example.csv"},
    "fuzzy_delphi": {"data_file": DELPHI / "fuzzy_delphi_example.csv"},
    "intuitionistic_delphi": {"data_file": DELPHI / "intuitionistic_delphi_example.csv"},
}


@router.get("/examples/{method}")
def examples(method: str):
    if method not in INPUTS:
        raise HTTPException(404, "Unknown method")
    files = {}
    for key, path in INPUTS[method].items():
        text = path.read_text(encoding="utf-8-sig")
        header, *rows = csv.reader(StringIO(text))
        files[key] = dict(name=path.name, text=text, header=header, rows=rows)
    return files
