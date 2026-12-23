from prioritization_tool.logic.csv_input import read_csv, LEGACY
import pandas as pd
import numpy as np
import re

# Linguistic ratings with confidence modifiers
LINGUISTIC_IT2FS = {
    "Very low": (0.0, 0.1, 0.1, 0.2),
    "Low": (0.2, 0.3, 0.3, 0.4),
    "Medium": (0.3, 0.5, 0.5, 0.7),
    "High": (0.5, 0.7, 0.7, 0.9),
    "Very high": (0.8, 0.9, 0.9, 1.0),
}

CONFIDENCE_MODIFIER = {
    "Very high confidence": 0.05,
    "High confidence": 0.1,
    "Medium confidence": 0.2,
    "Low confidence": 0.3,
}


def clean_string(s):
    """Strip quotes and extra whitespace"""
    return str(s).strip().strip('"\'') if pd.notna(s) else ""


def parse_linguistic_it2fs(s):
    """Parse linguistic ratings into IT2FS"""
    s_clean = clean_string(s)
    if not s_clean:
        return np.array([0, 0, 0, 0])

    try:
        # Split confidence and value
        parts = [p.strip() for p in s_clean.split("–") if p.strip()]
        if len(parts) != 2:
            raise ValueError(f"Invalid rating format: {s_clean}")

        conf_part, value_part = (LEGACY.get(term, term) for term in parts)
        base = LINGUISTIC_IT2FS[value_part]
        mod = CONFIDENCE_MODIFIER[conf_part]

        lower = (max(0, base[0] - mod), max(0, base[1] - mod))
        upper = (min(1, base[2] + mod), min(1, base[3] + mod))

        return np.array([lower[0], lower[1], upper[0], upper[1]])
    except KeyError as e:
        raise ValueError(f"Unknown term in rating '{s_clean}': {str(e)}")
    except Exception as e:
        raise ValueError(f"Error parsing rating '{s_clean}': {str(e)}")


def process_fuzzy_delphi(filepath):
    """Process a file of linguistic ratings (Fuzzy Delphi IT2FS)"""
    try:
        # Read CSV with quoted fields
        df = read_csv(filepath, quotechar='"')

        # Normalize headers
        df.columns = [clean_string(col) for col in df.columns]

        # Check required columns
        required = {"Alternative", "Expert", "Expert Weight"}
        missing = required - set(df.columns)
        if missing:
            raise ValueError(f"Missing required columns: {missing}")

        criteria_cols = [col for col in df.columns if col not in required]
        grouped = df.groupby("Alternative")
        results = {}

        for alt, group in grouped:
            crit_result = {}
            for crit in criteria_cols:
                values = group[crit].apply(parse_linguistic_it2fs).tolist()
                weights = group["Expert Weight"].astype(float).to_numpy()
                values = np.array(values)

                # Weighted mean
                mean = np.average(values, axis=0, weights=weights)
                fou = mean[3] - mean[0]  # Uncertainty range

                crit_result[crit] = {
                    "mean": tuple(np.round(mean, 3)),
                    "fou": round(fou, 3)
                }

            # Confidence index (1 - mean uncertainty range)
            avg_fou = np.mean([v["fou"] for v in crit_result.values()])
            results[alt] = {
                "criteria": crit_result,
                "confidence_index": round(1 - avg_fou, 3)
            }

        return results

    except Exception as e:
        raise ValueError(f"Error processing file Fuzzy Delphi: {str(e)}")


def parse_ifs(s):
    """Parse strings such as (μ, ν, π) into an array"""
    s_clean = clean_string(s)
    if not s_clean:
        return np.array([0, 0, 0])

    try:
        # Remove brackets and quotes
        s_clean = re.sub(r'[()"\']', '', s_clean)
        numbers = list(map(float, re.findall(r"[-+]?\d*\.\d+|\d+", s_clean)))

        if len(numbers) != 3:
            raise ValueError(f"Expected 3 numbers, received {len(numbers)}")

        # Validate values
        if not (0 <= numbers[0] <= 1 and 0 <= numbers[1] <= 1 and 0 <= numbers[2] <= 1):
            raise ValueError("Values must be in the range [0, 1]")

        if not np.isclose(sum(numbers), 1.0, atol=0.01):
            raise ValueError(f"Values must sum to ~1.0 (received {sum(numbers)})")

        return np.array(numbers)
    except Exception as e:
        raise ValueError(f"Error parsing IFS '{s_clean}': {str(e)}")


def process_delphi_ifs(filepath):
    """Process a file with IFS-ratings (Delphi Intuitionistic)"""
    try:
        # Read CSV with quoted fields
        df = read_csv(filepath, quotechar='"')

        # Normalize headers
        df.columns = [clean_string(col) for col in df.columns]

        # Check required columns
        required = {"Alternative", "Expert", "Expert Weight"}
        missing = required - set(df.columns)
        if missing:
            raise ValueError(f"Missing required columns: {missing}")

        criteria_cols = [col for col in df.columns if col not in required]
        grouped = df.groupby("Alternative")
        results = {}

        for alt, group in grouped:
            crit_result = {}
            expert_pis = []
            weights = group["Expert Weight"].astype(float).to_numpy()

            for crit in criteria_cols:
                values = group[crit].apply(parse_ifs).tolist()
                values = np.array(values)

                # Weighted mean
                mean = np.average(values, axis=0, weights=weights)
                pi_values = values[:, 2]  # Uncertainty parameters
                fou = np.max(pi_values) - np.min(pi_values)  # Uncertainty range

                crit_result[crit] = {
                    "mean": tuple(np.round(mean, 3)),
                    "fou": round(fou, 3)
                }
                expert_pis.extend(pi_values)

            # Confidence index (1 - mean uncertainty)
            avg_pi = np.mean(expert_pis)
            results[alt] = {
                "criteria": crit_result,
                "confidence_index": round(1 - avg_pi, 3)
            }

        return results

    except Exception as e:
        raise ValueError(f"Error processing file Delphi Intuitionistic: {str(e)}")
