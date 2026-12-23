"""Verify every download against the actual upload and analysis routes."""

import json
from pathlib import Path
import sys
import unittest

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from main import app
from routers.examples import INPUTS


class MethodTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def analyze(self, method, files):
        response = self.client.post("/api/upload", data={"method": method}, files=files)
        response.raise_for_status()
        sid = response.json()["session_id"]
        response = self.client.post("/api/analyze/" + method, json={"session_id": sid})
        self.assertEqual(response.status_code, 200, response.text[:200])
        return sid, response.json()

    def examples(self, method):
        data = self.client.get("/api/examples/" + method).json()
        self.assertEqual(set(data), set(INPUTS[method]))
        for csv in data.values():
            self.assertTrue(csv["rows"])
            self.assertTrue(all(len(row) == len(csv["header"]) for row in csv["rows"]))
            self.assertNotRegex(csv["text"], r"[\u0400-\u04ff]")
        return {key: (file["name"], file["text"], "text/csv") for key, file in data.items()}

    def test_examples_are_calculable_and_english(self):
        self.assertEqual(len(INPUTS), 9)
        for method in INPUTS:
            with self.subTest(method=method):
                _, data = self.analyze(method, self.examples(method))
                self.assertTrue(data["results"])
                self.assertNotRegex(json.dumps(data, ensure_ascii=False), r"[\u0400-\u04ff]")
                for row in data["results"].values():
                    self.assertIsInstance(row["score"], (float, int))
        self.assertEqual(self.client.get("/api/examples/unknown").status_code, 404)

    def test_old_headers_still_work(self):
        old = json.loads((ROOT / "prioritization_tool/logic/legacy_labels.json").read_text())
        reverse = {value: key for key, value in old.items()}
        files = self.examples("moscow")
        legacy = {}
        for key, (name, text, mime) in files.items():
            header, rows = text.split("\n", 1)
            legacy[key] = (name, ",".join(reverse[h] for h in header.split(",")) + "\n" + rows, mime)
        self.assertEqual(self.analyze("moscow", files)[1], self.analyze("moscow", legacy)[1])

    def test_scenario_reweights_proportionally_without_overwriting_saved_ranking(self):
        sid, saved = self.analyze("moscow", self.examples("moscow"))
        request = {"session_id": sid, "stakeholder": "Risk", "share": 0.65}
        preview = self.client.post("/api/scenario/moscow", json=request)
        preview.raise_for_status()
        data = preview.json()
        self.assertAlmostEqual(sum(data["weights"].values()), 1)
        self.assertAlmostEqual(data["weights"]["Product"] / data["weights"]["Operations"], 45/35)
        self.assertNotEqual(data["results"], saved["results"])
        files = self.examples("moscow")
        files["weights_file"] = ("what-if.csv", "Stakeholder,Weight\nProduct,0.196875\nOperations,0.153125\nRisk,0.65\n", "text/csv")
        direct = self.analyze("moscow", files)[1]["results"]
        self.assertEqual(data["results"], direct)
        self.assertEqual(self.client.get("/api/session/" + sid).json()["results"], saved["results"])
        for invalid in ({"share": 0}, {"share": 1}, {"stakeholder": "Unknown"}):
            self.assertEqual(self.client.post("/api/scenario/moscow", json={**request, **invalid}).status_code, 422)
