"""Opt-in live evaluation of structural checks on synthetic examples."""

import argparse
import asyncio
import json
from pathlib import Path
import sys

from dotenv import load_dotenv
from pydantic import ValidationError

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "backend"))
load_dotenv(ROOT / ".env")
from services import ai_service, intake


async def evaluate(sources):
    stats = dict(model=ai_service._MODEL, requests=0, provider_errors=0, schema_valid=0,
                 claims_in_valid_responses=0, exact_quotes=0, source_count=len(sources))
    matched = set()
    review = []
    for offset in range(0, len(sources), 5):
        batch = {s.source_id: s for s in sources[offset:offset + 5]}
        stats["requests"] += 1
        try:
            raw = await intake.generate_batch(list(batch.values()))
            output = intake.Extraction.model_validate_json(raw)
        except ai_service.GeminiError:
            stats["provider_errors"] += 1
            continue
        except ValidationError:
            continue
        stats["schema_valid"] += 1
        for claim in output.requirements:
            stats["claims_in_valid_responses"] += 1
            try:
                draft = intake.ground(claim, batch)
            except ValueError:
                continue
            matched.add(draft.source_id)
            stats["exact_quotes"] += 1
            review.append(draft.model_dump())
    stats["sources_with_exact_quote"] = len(matched)
    return {"counts": stats, "for_manual_review": review}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--send-synthetic-to-gemini", action="store_true",
                        help="Send 30 fictional messages in six potentially billed requests.")
    if not parser.parse_args().send_synthetic_to_gemini or not ai_service.AI_AVAILABLE:
        parser.error("Set GEMINI_API_KEY and opt in with --send-synthetic-to-gemini.")
    groups = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
    sources = [intake.Source(source_id=row[0], stakeholder_role=row[1], text=row[2])
               for group in groups for row in group["messages"]]
    print(json.dumps(asyncio.run(evaluate(sources)), indent=2))
