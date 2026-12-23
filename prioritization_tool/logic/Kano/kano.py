from prioritization_tool.logic.csv_input import read_csv
from collections import defaultdict, Counter

# Kano matrix: functional and dysfunctional response pairs → category
KANO_MATRIX = {
    ("Attractive", "Must-be"): "One-dimensional",
    ("Attractive", "Indifferent"): "Attractive",
    ("Attractive", "Reverse"): "Questionable",
    ("Attractive", "Attractive"): "Attractive",
    ("Must-be", "Must-be"): "Must-be",
    ("Must-be", "Indifferent"): "Must-be",
    ("Must-be", "Reverse"): "Reverse",
    ("Indifferent", "Must-be"): "One-dimensional",
    ("Indifferent", "Indifferent"): "Indifferent",
    ("Indifferent", "Reverse"): "Reverse",
    ("Reverse", "Must-be"): "Questionable",
    ("Reverse", "Indifferent"): "Reverse",
    ("Reverse", "Reverse"): "Reverse",
}

# Category weights for the final score
CATEGORY_WEIGHTS = {
    "Must-be": 1.0,
    "One-dimensional": 0.8,
    "Attractive": 0.6,
    "Indifferent": 0.3,
    "Reverse": 0.1,
    "Questionable": 0.0
}

def process_kano_csv(filepath):
    df = read_csv(filepath)
    required_cols = {"Alternative", "Stakeholder", "Functional", "Dysfunctional", "Weight"}
    if not required_cols.issubset(df.columns):
        raise ValueError("CSV must contain the columns: Alternative, Stakeholder, Functional, Dysfunctional, Weight")

    results = defaultdict(list)

    for _, row in df.iterrows():
        alt = row["Alternative"]
        f = str(row["Functional"]).strip()
        d = str(row["Dysfunctional"]).strip()
        weight = float(row["Weight"])

        category = KANO_MATRIX.get((f, d), "Questionable")
        results[alt].append((category, weight))

    final = {}

    for alt, votes in results.items():
        counter = Counter()
        for cat, w in votes:
            counter[cat] += w

        distribution = dict(counter)
        weighted_priority = sum(CATEGORY_WEIGHTS.get(cat, 0) * weight for cat, weight in counter.items())
        score = round((weighted_priority / sum(counter.values())) * 100, 2) if counter else 0.0

        final[alt] = {
            "distribution": distribution,
            "score": score,
            "comment": f"Kano score: {score}%"
        }

    return final
