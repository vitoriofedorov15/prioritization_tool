"""Integration tests for the intake API. No Gemini credentials are needed."""

from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import app
from services import ai_service, similarity


class IntakeTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        sample = self.client.get("/api/requirements/example").json()
        self.sources = sample["sources"]
        self.drafts = sample["requirements"]
        self.request = {"sources": self.sources[:1], "consent": True}
        self.suggestion = {k: v for k, v in self.drafts[0].items()
                           if k not in ("stakeholder_role", "requirement_id")}

    def post(self, endpoint, data):
        return self.client.post("/api/requirements/" + endpoint, json=data)

    def test_extract_requires_key_consent_and_valid_sources(self):
        with patch.object(ai_service, "AI_AVAILABLE", False):
            self.assertEqual(self.post("extract", self.request).status_code, 503)
        with patch.object(ai_service, "AI_AVAILABLE", True), patch.object(ai_service, "_generate") as call:
            for changes in ({"sources": []}, {"sources": self.sources[:1] * 2},
                            {"sources": [dict(self.sources[0], text="  ")]}, {"consent": False}):
                self.assertEqual(self.post("extract", {**self.request, **changes}).status_code, 422)
            call.assert_not_called()

    def test_multiple_claims_grounded_and_ids_stable(self):
        source = self.sources[0]
        self.request["sources"] = [dict(source, text="Show status. Hide flags.")]
        one = dict(self.suggestion, title="Status", description="Show status.", evidence_quote="Show status.")
        two = dict(self.suggestion, title="Privacy", description="Hide flags.", evidence_quote="Hide flags.")
        with patch.object(ai_service, "AI_AVAILABLE", True), patch.object(
            ai_service, "_generate", return_value=json.dumps({"requirements": [one, two]})
        ) as generate:
            first = self.post("extract", self.request).json()["requirements"]
            second = self.post("extract", self.request).json()["requirements"]
            self.assertEqual(first, second)
            self.assertEqual(len({d["requirement_id"] for d in first}), 2)
            self.assertTrue(all(d["stakeholder_role"] == "Product" for d in first))
            self.assertIn("requirements", generate.call_args.kwargs["schema"]["properties"])

    def test_invalid_claim_rejects_entire_batch(self):
        invalid = [dict(self.suggestion, **changes) for changes in
                   ({"source_id": "O01"}, {"evidence_quote": " "}, {"evidence_quote": "invented"},
                    {"rating": "M"}, {"type": "another"}, {"stakeholder_role": "Risk"})]
        with patch.object(ai_service, "AI_AVAILABLE", True), patch.object(ai_service, "_generate") as call:
            for output in ["broken JSON"] + [json.dumps({"requirements": [self.suggestion, d]}) for d in invalid]:
                call.return_value = output
                response = self.post("extract", self.request)
                self.assertEqual(response.status_code, 502)
                self.assertNotIn("requirements", response.json())
            call.return_value = json.dumps({"requirements": [self.suggestion] * 61})
            self.assertEqual(self.post("extract", self.request).status_code, 502)
            call.return_value = '{"requirements":[]}'
            self.assertEqual(self.post("extract", self.request).json()["requirements"], [])

    def test_similarity_threshold_top_k_and_no_self_match(self):
        items = [{"id": s["source_id"], "description": s["text"]} for s in self.sources[:3]]
        vectors = np.array([[1., 0.], [0.8, 0.6], [0., 1.]])
        with patch.object(similarity, "encode", return_value=vectors):
            result = self.post("similarity", {"items": items, "threshold": 0.7, "k": 1})
            self.assertEqual(result.json()["neighbors"],
                             {"P01": [{"id": "O01", "score": 0.8}],
                              "O01": [{"id": "P01", "score": 0.8}], "R01": []})
            self.assertEqual(self.post("similarity", {"items": items * 2, "threshold": 0}).status_code, 422)

    @unittest.skipUnless((similarity.DIRECTORY / "model.onnx").is_file(), "Local encoder not downloaded")
    def test_real_encoder_matches_paraphrase_and_surfaces_opposite(self):
        items = [{"id": d["source_id"], "description": d["description"]} for d in self.drafts]
        response = self.post("similarity", {"items": items, "threshold": 0.55})
        candidates = response.json()["neighbors"]
        self.assertEqual(candidates["P01"][0]["id"], "O01")
        self.assertEqual([p["id"] for p in candidates["O02"]], ["R02", "P02"])

    def reviewed(self):
        decisions = []
        for indices, ratings in [([0, 1], "MMS"), ([2], "CSM"), ([3, 4], "SMM")]:
            drafts = [self.drafts[i] for i in indices]
            decisions.append({"approved": True, "title": drafts[0]["title"],
                              "description": drafts[0]["description"], "originals": drafts,
                              "ratings": dict(zip(["Product", "Operations", "Risk"], ratings))})
        return {"sources": self.sources, "decisions": decisions, "weights_confirmed": True,
                "weights": {"Product": 0.45, "Operations": 0.35, "Risk": 0.2}}

    def test_review_validation(self):
        reviewed = self.reviewed()
        for change in ({"weights_confirmed": False}, {"weights": {"Product": 1.0}},
                       {"weights": dict(reviewed["weights"], Risk=0.1)}, {"decisions": []}):
            self.assertEqual(self.post("export", {**reviewed, **change}).status_code, 422)
        for change in ({"approved": False}, {"ratings": {"Product": "M"}},
                       {"originals": [self.drafts[0]] * 2},
                       {"originals": [dict(self.drafts[0], stakeholder_role="Risk")]},
                       {"originals": [dict(self.drafts[0], evidence_quote="forged")]}):
            data = deepcopy(reviewed)
            data["decisions"][0].update(change)
            self.assertEqual(self.post("export", data).status_code, 422)

    def test_export_through_real_upload_and_moscow(self):
        exported = self.post("export", self.reviewed())
        exported.raise_for_status()
        files = {key: (key + ".csv", value, "text/csv") for key, value in exported.json().items()}
        session = self.client.post("/api/upload", data={"method": "moscow"}, files=files).json()
        result = self.client.post("/api/analyze/moscow", json={"session_id": session["session_id"]})
        scores = {key.split(" · ", 1)[1]: row["score"] for key, row in result.json()["results"].items()}
        self.assertEqual(scores, {"Show verification status": 100.0,
                                  "Reject blurry photos": 91.1, "Hide fraud flags": 62.5})

    def test_three_status_claims_from_two_sources_rank_once(self):
        fixture = Path(__file__).resolve().parents[2] / "examples/ai-intake/verification-duplicate-check.json"
        case = json.loads(fixture.read_text(encoding="utf-8"))
        drafts = case["batches"][0]["requirements"][:3]
        self.assertEqual([d["source_id"] for d in drafts], ["P01", "O01", "O01"])
        payload = self.reviewed()
        payload["sources"] = case["feedback"][:2]
        payload["decisions"] = [dict(payload["decisions"][0], originals=drafts,
                                     title=drafts[0]["title"], description=drafts[0]["description"])]
        exported = self.post("export", payload)
        exported.raise_for_status()
        files = {key: (key + ".csv", value, "text/csv") for key, value in exported.json().items()}
        session = self.client.post("/api/upload", data={"method": "moscow"}, files=files).json()
        result = self.client.post("/api/analyze/moscow", json={"session_id": session["session_id"]})
        scores = result.json()["results"]
        self.assertEqual(list(scores), [drafts[0]["requirement_id"] + " · View verification status"])
        self.assertEqual(next(iter(scores.values()))["score"], 100.0)

    def test_pair_comparison_requires_consent_and_two_valid_quotes(self):
        pair = {"left": {"id": "P", "description": "Allow blurry uploads."},
                "right": {"id": "R", "description": "Block blurry uploads."}, "consent": True}
        result = {"relationship": "contradiction", "left_quote": "Allow", "right_quote": "Block",
                  "reason": "The instructions conflict.", "question": "Should blurry uploads be rejected?"}
        with patch.object(ai_service, "AI_AVAILABLE", True), patch.object(ai_service, "_generate") as call:
            self.assertEqual(self.post("compare", dict(pair, consent=False)).status_code, 422)
            call.assert_not_called()
            call.return_value = json.dumps(result)
            self.assertEqual(self.post("compare", pair).json(), result)
            for change in ({"right_quote": "Allow"}, {"relationship": "merge"}, {"reason": ""}):
                call.return_value = json.dumps({**result, **change})
                self.assertEqual(self.post("compare", pair).status_code, 502)
