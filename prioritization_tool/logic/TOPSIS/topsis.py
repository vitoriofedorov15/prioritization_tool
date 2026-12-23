from prioritization_tool.logic.csv_input import read_csv
import numpy as np


def process_topsis(file_path):
    df = read_csv(file_path)

    if "Alternative" not in df.columns or "Stakeholder Weight" not in df.columns:
        raise ValueError("CSV must contain the columns 'Alternative' and 'Stakeholder Weight'")

    alt_names = df["Alternative"]
    stakeholder_weights = df["Stakeholder Weight"].astype(float).values
    criteria_cols = [col for col in df.columns if col not in ["Alternative", "Stakeholder Weight"]]
    matrix = df[criteria_cols].astype(float).values

    # 1. Normalization
    norm_matrix = matrix / np.sqrt((matrix ** 2).sum(axis=0))

    # 2. Apply stakeholder weights (per row)
    weighted_matrix = norm_matrix * stakeholder_weights[:, np.newaxis]

    # 3. Ideal solutions (PIS and NIS)
    pis = np.max(weighted_matrix, axis=0)
    nis = np.min(weighted_matrix, axis=0)

    # 4. Distances to ideal solutions
    d_plus = np.linalg.norm(weighted_matrix - pis, axis=1)
    d_minus = np.linalg.norm(weighted_matrix - nis, axis=1)

    # 5. Calculate priority
    scores = d_minus / (d_plus + d_minus)
    scores = np.round(scores, 3)

    # 6. Classify by range
    results = {}
    for i, name in enumerate(alt_names):
        score = scores[i]
        if score > 0.65:
            comment = "High priority (implement first)"
        elif score >= 0.4:
            comment = "Medium priority (implement if resources allow)"
        else:
            comment = "Low priority (can be deferred)"

        results[name] = {
            "score": round(score * 100, 2),
            "comment": comment
        }

    return results
