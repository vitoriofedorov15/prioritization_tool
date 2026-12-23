import math

CATEGORY_WEIGHTS = {"M": 3, "S": 2, "C": 1, "W": 0}


def calculate_individual_score(score_dict):
    """
    Computes the score using: 3M + 2S + 1C + 0W
    """
    return sum(CATEGORY_WEIGHTS.get(k, 0) * v for k, v in score_dict.items())


def calculate(alternatives_data, weights):
    """
    Calculate priorities using MoSCoW
    """
    raw_scores = {}  # alternative -> weighted sum
    all_individual = {}  # alternative -> [all individual scores]

    max_score = 0.0

    for alt, crit_data in alternatives_data.items():
        alt_total = 0.0
        weight_total = 0.0

        individual_scores = []

        for crit, stakeholder_scores in crit_data.items():
            for stakeholder, score_dict in stakeholder_scores.items():
                weight = weights.get(stakeholder, 1.0)
                score = calculate_individual_score(score_dict)
                alt_total += score * weight
                weight_total += weight
                individual_scores.append(score)

        avg_score = alt_total / weight_total if weight_total > 0 else 0.0
        raw_scores[alt] = avg_score
        all_individual[alt] = individual_scores

        if avg_score > max_score:
            max_score = avg_score

    results = {}
    for alt, score in raw_scores.items():
        normalized = round((score / max_score) * 100, 1) if max_score > 0 else 0.0
        comment = interpret_priority(normalized)
        results[alt] = {
            "score": normalized,
            "comment": comment
        }

    return results


def interpret_priority(score):
    if score >= 80:
        return "High priority — implement first"
    elif score >= 50:
        return "Medium priority — recommended for implementation"
    else:
        return "Low priority — can be deferred"
