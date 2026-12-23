from prioritization_tool.logic.csv_input import read_csv
import re

# Allowed category combinations (in alphabetical order)
VALID_COMBINATIONS = {
    ("M",), ("S",), ("C",), ("W",),
    ("C", "S"),
    ("M", "S"),
    ("C", "W"),
}

CATEGORY_ORDER = ["M", "S", "C", "W"]

def parse_score_string(score_str):
    """
    Convert a string such as "60% M, 40% S" to a dictionary {"M": 0.6, "S": 0.4}
    """
    score_str = score_str.strip('"').strip()
    parts = score_str.split(',')
    score_dict = {}
    total = 0.0

    for part in parts:
        match = re.match(r'\s*(\d+)%\s*([MSCW])', part.strip())
        if not match:
            raise ValueError(f"Invalid rating format: '{part.strip()}'")
        percent, label = match.groups()
        value = int(percent) / 100
        score_dict[label] = score_dict.get(label, 0.0) + value
        total += value

    # Check percentages
    if abs(total - 1.0) > 0.01:
        raise ValueError(f"Percentages must add up to 100%, received {total * 100:.1f}%")

    # Validate combinations
    keys = tuple(sorted(score_dict.keys()))
    if keys not in VALID_COMBINATIONS:
        raise ValueError(f"Invalid category combination: {list(score_dict.keys())}. "
                         f"Allowed pairs: M/S, S/C, C/W, or individual categories M, S, C, W.")

    return score_dict


def load_requirements(filepath):
    """
    Load and validate CSV containing requirements.
    Returns a mapping of: {alternative -> criterion -> stakeholder -> {"M": ..., "S": ...}}
    """
    df = read_csv(filepath)
    required_cols = {"Alternative", "Criterion", "Stakeholder", "Rating"}
    if not required_cols.issubset(df.columns):
        raise ValueError(f"File must contain columns: {', '.join(required_cols)}")

    data = {}

    for _, row in df.iterrows():
        alt = row["Alternative"]
        crit = row["Criterion"]
        stakeholder = row["Stakeholder"]
        score_str = row["Rating"]

        try:
            parsed_score = parse_score_string(score_str)
        except ValueError as e:
            raise ValueError(f"Invalid row for alternative '{alt}', criterion '{crit}', stakeholder '{stakeholder}': {e}")

        data.setdefault(alt, {}).setdefault(crit, {})[stakeholder] = parsed_score

    return data


def load_weights(filepath):
    """
    Load stakeholder weights from CSV: {S1: 1.0, S2: 1.5, ...}
    """
    df = read_csv(filepath)
    if not {"Stakeholder", "Weight"}.issubset(df.columns):
        raise ValueError("Weights file must contain columns: Stakeholder, Weight")

    weights = {}
    for _, row in df.iterrows():
        stakeholder = row["Stakeholder"]
        weight = float(row["Weight"])
        weights[stakeholder] = weight

    return weights
