"""Features added for the semiconductor etch-line review (Playbook-05).

- One-way ANOVA pairwise comparisons (which chamber differs), checked against SciPy.
- Linear regression prediction points with confidence and prediction intervals, checked
  against statsmodels values for the same data.
- %Tolerance in crossed Gage R&R (precision-to-tolerance ratio for metrology tools).
- Multi-response desirability on Box-Behnken and central composite quadratic models.
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from fastapi.testclient import TestClient

from statpro.analyses import doe, hypothesis, msa, regression
from statpro.api import create_app
from statpro.application.documents import InMemoryDocumentRepository
from statpro.domain.errors import AnalysisInputError

F, O = doe.FactorDefinition, doe.ResponseObjective


class AnovaPairwiseTests(unittest.TestCase):
    def test_bonferroni_pairs_match_scipy(self) -> None:
        result = hypothesis.one_way_anova({"A": [1, 2, 3, 2.5], "B": [2, 3, 4, 3.2], "C": [5, 6, 5.5, 6.1]}).to_dict()
        pairs = {(row["group_a"], row["group_b"]): row for row in result["tables"]["pairwise_comparisons"]["rows"]}
        # scipy: pooled MSE, df = 9, two-sided t, Bonferroni over 3 pairs
        self.assertAlmostEqual(pairs[("A", "B")]["adjusted_p_value"], 0.33824, places=4)
        self.assertAlmostEqual(pairs[("A", "C")]["adjusted_p_value"], 0.00027, places=4)
        self.assertAlmostEqual(pairs[("A", "C")]["confidence_interval_lower"], -5.06906, places=4)
        self.assertAlmostEqual(pairs[("B", "C")]["confidence_interval_upper"], -1.05594, places=4)
        self.assertEqual([row["significant"] for row in pairs.values()], [False, True, True])
        self.assertEqual(result["diagnostics"]["significant_pair_count"], 2)
        self.assertAlmostEqual(result["tables"]["group_summary"]["rows"][2]["standard_deviation"], 0.50662, places=4)


class LinearPredictionTests(unittest.TestCase):
    X = [0, 50, 100, 150, 200, 250, 300, 350]
    Y = [312, 309.5, 307.8, 305, 303.1, 300.2, 298.4, 295.9]

    def test_intervals_match_statsmodels(self) -> None:
        result = regression.linear_ols(self.Y, {"RF": self.X}, prediction_points=[{"RF": 200}, {"RF": 400}]).to_dict()
        inside, outside = result["tables"]["predictions"]["rows"]
        self.assertAlmostEqual(inside["predicted"], 302.839286, places=5)
        self.assertAlmostEqual(inside["standard_error"], 0.095539, places=5)
        self.assertAlmostEqual(inside["prediction_interval_lower"], 302.152274, places=5)
        self.assertAlmostEqual(outside["prediction_interval_upper"], 294.472544, places=5)
        self.assertFalse(inside["extrapolated"])
        self.assertTrue(outside["extrapolated"])
        self.assertTrue(any("outside the observed predictor range" in warning for warning in result["warnings"]))

    def test_without_points_nothing_changes(self) -> None:
        plain = regression.linear_ols(self.Y, {"RF": self.X}).to_dict()
        self.assertNotIn("predictions", plain["tables"])
        self.assertEqual(plain["input_digest"], regression.linear_ols(self.Y, {"RF": self.X}, prediction_points=[]).to_dict()["input_digest"])

    def test_rejects_points_that_do_not_name_every_predictor(self) -> None:
        with self.assertRaises(AnalysisInputError):
            regression.linear_ols(self.Y, {"RF": self.X}, prediction_points=[{"hours": 1}])
        with self.assertRaises(AnalysisInputError):
            regression.linear_ols(self.Y, {"RF": self.X}, prediction_points=[{"RF": float(i)} for i in range(21)])


class GageToleranceTests(unittest.TestCase):
    def test_tolerance_percent_is_study_variation_over_tolerance(self) -> None:
        records = [
            msa.MeasurementRecord(part=f"P{part}", operator=op, measurement=10 + part * 0.5 + bias + rep * 0.02)
            for part in range(5) for op, bias in (("A", 0.0), ("B", 0.05)) for rep in range(2)
        ]
        result = msa.gage_rr_crossed(records, tolerance=4.0).to_dict()
        gage = next(row for row in result["tables"]["variance_components"] if row["source"] == "total_gage_rr")
        self.assertAlmostEqual(gage["tolerance_percent"], gage["study_variation"] / 4.0 * 100, places=9)
        self.assertAlmostEqual(result["diagnostics"]["gage_tolerance_percent"], gage["tolerance_percent"], places=9)
        self.assertEqual(result["parameters"]["tolerance"], 4.0)
        without = msa.gage_rr_crossed(records).to_dict()
        self.assertNotIn("tolerance_percent", without["tables"]["variance_components"][0])
        with self.assertRaises(AnalysisInputError):
            msa.gage_rr_crossed(records, tolerance=0)


class ResponseSurfaceDesirabilityTests(unittest.TestCase):
    factors = [F("A", 0, 10), F("B", 0, 10), F("C", 0, 10)]

    def test_finds_an_interior_target_on_a_box_behnken_surface(self) -> None:
        rows = doe.box_behnken_design(self.factors, randomize=False).to_dict()["tables"]["design"]
        # noiseless quadratic with its peak at coded (0.4, -0.3) and a linear C term
        y = [10 - (row["coded"]["A"] - 0.4) ** 2 - (row["coded"]["B"] + 0.3) ** 2 + 0.2 * row["coded"]["C"] for row in rows]
        result = doe.optimize_response_surface_desirability(
            self.factors, [O("Y", y, "maximize", lower=8, target=10.2)], design_kind="box_behnken", randomize=False
        ).to_dict()
        coded = result["tables"]["solution"][0]["coded"]
        self.assertAlmostEqual(coded["A"], 0.4, places=3)
        self.assertAlmostEqual(coded["B"], -0.3, places=3)
        self.assertAlmostEqual(coded["C"], 1.0, places=6)
        self.assertAlmostEqual(result["tables"]["response_desirabilities"][0]["prediction"], 10.2, places=4)
        self.assertEqual(result["analysis_type"], "doe.response_surface_desirability")
        self.assertAlmostEqual(result["tables"]["model_fit"][0]["r_squared"], 1.0, places=9)

    def test_central_composite_respects_factor_constraints(self) -> None:
        factors = self.factors[:2]
        rows = doe.central_composite_design(factors, design_type="face_centered", randomize=False).to_dict()["tables"]["design"]
        y = [5 + 2 * row["coded"]["A"] - row["coded"]["A"] ** 2 for row in rows]
        result = doe.optimize_response_surface_desirability(
            factors, [O("Y", y, "maximize", lower=0, target=6)], design_kind="central_composite",
            design_type="face_centered", randomize=False, factor_constraints={"A": {"lower": 0, "upper": 4}},
        ).to_dict()
        self.assertLessEqual(result["tables"]["solution"][0]["actual"]["A"], 4 + 1e-9)
        with self.assertRaises(AnalysisInputError):
            doe.optimize_response_surface_desirability(factors, [O("Y", y, "maximize", lower=0, target=6)], design_kind="plackett")


class EtchApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(create_app(InMemoryDocumentRepository()), base_url="http://127.0.0.1")

    def test_new_inputs_reach_the_engine(self) -> None:
        linear = self.client.post("/v1/analysis-runs/regression-linear-ols", json={
            "run_id": "etch-lin", "response": LinearPredictionTests.Y, "predictors": {"RF": LinearPredictionTests.X},
            "prediction_points": [{"RF": 200}],
        })
        self.assertEqual(linear.status_code, 201, linear.text)
        self.assertIn("predictions", linear.json()["result"]["tables"])
        polynomial = self.client.post("/v1/analysis-runs/regression-polynomial-ols", json={
            "run_id": "etch-poly", "response": LinearPredictionTests.Y, "predictors": {"RF": LinearPredictionTests.X},
            "prediction_points": [{"RF": 200}],
        })
        self.assertEqual(polynomial.status_code, 422)  # predictions are a linear-OLS option only

        records = [{"part": f"P{p}", "operator": op, "measurement": 10 + p * 0.5 + b + r * 0.02} for p in range(5) for op, b in (("A", 0), ("B", 0.05)) for r in range(2)]
        gage = self.client.post("/v1/analysis-runs/gage-rr-crossed", json={"run_id": "etch-gage", "records": records, "tolerance": 4})
        self.assertEqual(gage.status_code, 201, gage.text)
        self.assertIn("gage_tolerance_percent", gage.json()["result"]["diagnostics"])

        rows = doe.box_behnken_design(ResponseSurfaceDesirabilityTests.factors, randomize=False).to_dict()["tables"]["design"]
        y = [10 - row["coded"]["A"] ** 2 + row["coded"]["B"] for row in rows]
        surface = self.client.post("/v1/analysis-runs/doe-response-surface-optimizer", json={
            "run_id": "etch-rsm", "design": "box_behnken", "randomize": False,
            "factors": [{"name": f.name, "low": f.low, "high": f.high} for f in ResponseSurfaceDesirabilityTests.factors],
            "objectives": [{"name": "Y", "responses": y, "goal": "maximize", "lower": 8, "target": 11}],
        })
        self.assertEqual(surface.status_code, 201, surface.text)
        self.assertEqual(surface.json()["result"]["analysis_type"], "doe.response_surface_desirability")


if __name__ == "__main__":
    unittest.main()
