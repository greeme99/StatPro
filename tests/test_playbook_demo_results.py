"""Playbook-03, Playbook-04 and Playbook-05 quote results computed from the web demo datasets.

These tests read the fixed demo values from web/src/demoData.ts and recompute
the headline numbers with the engine, so the playbook text cannot drift from
what the StatPro screens produce for the same data.
"""

import json
import re
from pathlib import Path

import pytest

from statpro.analyses import capability, doe, hypothesis, msa, power, regression, spc

DEMO_DATA = Path(__file__).resolve().parents[1] / "web" / "src" / "demoData.ts"
F = doe.FactorDefinition


def _const(name: str):
    match = re.search(rf"^(?:export )?const {name} = (.+?);$", DEMO_DATA.read_text(encoding="utf-8"), re.MULTILINE)
    assert match, name
    return json.loads(match.group(1))


def _column(name: str, index: int = -1):
    return [row[index] for row in _const(name)]


def _coefficients(result):
    return {row["term"]: row for row in result.to_dict()["tables"]["coefficients"]}


def test_playbook_03_industry_spc_results():
    weights = _const("injectionWeights")
    xbar = spc.xbar_r(weights).to_dict()
    assert xbar["diagnostics"]["xbar_limit_signal_indices"] == [19, 21, 24]
    cap = capability.normal_process_capability([v for group in weights for v in group], lsl=24.7, usl=25.3, target=25.0).to_dict()
    assert cap["tables"]["indices"]["cpk"] == pytest.approx(2.08, abs=0.01)
    assert cap["tables"]["indices"]["ppk"] == pytest.approx(1.68, abs=0.01)
    coating = _const("coatingThickness")
    assert spc.cusum_chart(coating, target=25.0, sigma=0.6).to_dict()["diagnostics"]["signal_indices"][0] == 28
    assert spc.ewma_chart(coating, target=25.0, sigma=0.6).to_dict()["diagnostics"]["signal_indices"][0] == 30
    assert spc.individuals_moving_range(coating).to_dict()["diagnostics"]["individual_signal_indices"] == []
    brew = capability.normal_process_capability(_const("brewingAlcohol"), lsl=13.5, usl=14.5, target=14.0).to_dict()
    assert brew["tables"]["indices"]["cpk"] == pytest.approx(0.80, abs=0.01)


def test_playbook_04_injection_and_press():
    factors = [F("보압", 60, 90), F("수지온도", 280, 310), F("금형온도", 80, 100), F("냉각시간", 15, 25)]
    result = doe.analyze_full_factorial_2level(
        factors, _column("doeInjection"), center_points=3, randomize=False,
        prediction_points=[{"보압": 90, "수지온도": 305, "금형온도": 90, "냉각시간": 20}],
    )
    coefficients = _coefficients(result)
    assert coefficients["보압"]["effect"] == pytest.approx(0.089, abs=0.001)
    assert coefficients["보압:냉각시간"]["p_value"] < 0.001
    assert result.to_dict()["tables"]["predictions"][0]["predicted_response"] == pytest.approx(49.997, abs=0.001)

    press = [F("하사점보정", 0, 0.3), F("클리어런스", 8, 12), F("펀치R", 0, 0.1), F("윤활", 0, 1)]
    rows = _const("doePress")
    assert [row[0] for row in rows] == [1] * 8 + [2] * 8
    blocked = doe.analyze_full_factorial_2level(press, [row[-1] for row in rows], blocks=2, randomize=False, optimization_goal="minimize").to_dict()
    assert {row["term"]: row for row in blocked["tables"]["coefficients"]}["하사점보정"]["effect"] == pytest.approx(0.93, abs=0.01)
    assert blocked["tables"]["optimization"][0]["predicted_response"] == pytest.approx(0.37, abs=0.01)


def test_playbook_04_screening_designs():
    smt = [F("인쇄속도", 30, 60), F("스퀴지압력", 5, 9), F("스냅오프", 0, 0.5), F("분리속도", 0.5, 2.0), F("클리닝주기", 5, 15)]
    generators = [doe.GeneratorDefinition("클리닝주기", ["인쇄속도", "스퀴지압력", "스냅오프", "분리속도"])]
    result = doe.analyze_fractional_factorial_2level(smt, generators, _column("doeSmtPrint"), randomize=False).to_dict()
    significant = {row["term"] for row in result["tables"]["coefficients"] if row["significant"]}
    assert significant == {"스퀴지압력", "스냅오프"}

    sauce = [F("전분", 2, 4), F("잔탄검", 0.1, 0.3), F("설탕", 8, 14), F("식초", 3, 6), F("소금", 1.5, 2.5), F("유화제", 0.2, 0.6), F("물엿", 5, 10)]
    screened = doe.analyze_plackett_burman(sauce, _column("doeSauce"), runs=12, randomize=False).to_dict()
    significant = {row["term"] for row in screened["tables"]["coefficients"] if row["p_value"] < 0.05}
    assert significant == {"전분", "잔탄검", "식초", "물엿"}


def test_playbook_04_optimizer_and_surfaces():
    spray = [F("분사시간", 1.8, 2.2), F("노즐크기", 1.2, 1.6), F("공기압", 4.6, 5.4)]
    optimum = doe.optimize_full_factorial_desirability(
        spray,
        [
            doe.ResponseObjective("도막두께", _column("doeSpray", -2), "target", 60, lower=55, upper=65),
            doe.ResponseObjective("도료사용량", _column("doeSpray", -1), "minimize", 34, upper=42),
        ],
        center_points=3, randomize=False, interaction_order=2,
    ).to_dict()
    solution = optimum["tables"]["solution"][0]
    assert solution["actual"]["분사시간"] == pytest.approx(1.90, abs=0.01)
    assert solution["composite_desirability"] == pytest.approx(0.84, abs=0.01)

    brew = [F("발효온도", 24, 30), F("발효시간", 18, 30), F("접종량", 1, 3)]
    stationary = doe.explore_box_behnken_surface(brew, _column("doeBrew"), randomize=False, plot_factors=["발효온도", "발효시간"]).to_dict()["tables"]["stationary_point"][0]
    assert stationary["classification"] == "maximum"
    assert stationary["actual"]["발효온도"] == pytest.approx(27.5, abs=0.1)
    assert stationary["predicted_response"] == pytest.approx(8.43, abs=0.01)

    cookie = [F("설탕", 50, 70), F("유지", 30, 45)]
    surface = doe.explore_central_composite_surface(cookie, _column("doeCookie"), center_points=5, randomize=False).to_dict()
    assert surface["tables"]["stationary_point"][0]["inside_factorial_cube"] is False

    dissolve = [F("산농도", 1, 5), F("시간", 1, 5), F("온도", 70, 100)]
    anova = {row["source"]: row for row in doe.analyze_full_factorial_2level(dissolve, _column("doeDissolve"), center_points=3, randomize=False).to_dict()["tables"]["anova"]}
    assert anova["Lack of Fit"]["p_value"] == pytest.approx(0.033, abs=0.001)


def test_playbook_05_measure_and_monitor():
    gage = msa.gage_rr_crossed([msa.MeasurementRecord(part=p, operator=o, measurement=v) for p, o, v in _const("etchCdGage")], tolerance=6.0).to_dict()
    shares = {row["source"]: row for row in gage["tables"]["variance_components"]}
    assert shares["total_gage_rr"]["study_variation_percent"] == pytest.approx(26.6, abs=0.05)
    assert shares["total_gage_rr"]["contribution_percent"] == pytest.approx(7.1, abs=0.05)
    assert gage["diagnostics"]["gage_tolerance_percent"] == pytest.approx(17.6, abs=0.05)
    assert gage["diagnostics"]["number_of_distinct_categories"] == 5

    wafers = _const("etchCdWafer")
    chart = spc.xbar_s(wafers).to_dict()["diagnostics"]
    assert chart["standard_deviation_signal_indices"] == [22, 24]
    assert chart["xbar_signal_indices"] == [20, 24]
    values = [v for wafer in wafers for v in wafer]
    whole = capability.normal_process_capability(values, lsl=42, usl=48, target=45).to_dict()["tables"]["indices"]
    early = capability.normal_process_capability(values[:171], lsl=42, usl=48, target=45).to_dict()["tables"]["indices"]
    assert (round(whole["cpk"], 2), round(whole["ppk"], 2)) == (1.86, 1.34)
    assert (round(early["cpk"], 2), round(early["ppk"], 2)) == (1.97, 1.77)

    rate = _const("etchRateMonitor")
    assert spc.ewma_chart(rate, target=300, sigma=1.5).to_dict()["diagnostics"]["signal_indices"][0] == 31
    assert spc.cusum_chart(rate, target=300, sigma=1.5).to_dict()["diagnostics"]["signal_indices"][0] == 31
    assert spc.individuals_moving_range(rate).to_dict()["diagnostics"]["individual_signal_indices"] == []
    particles = _const("etchParticles")
    assert spc.u_chart(particles["defects"], particles["wafers"]).to_dict()["diagnostics"]["signal_indices"] == [16]


def test_playbook_05_compare_chambers():
    chambers = _const("etchChamberMatch")
    anova = hypothesis.one_way_anova(chambers).to_dict()
    assert anova["diagnostics"]["f_statistic"] == pytest.approx(20.04, abs=0.01)
    pairs = {(row["group_a"], row["group_b"]): row for row in anova["tables"]["pairwise_comparisons"]["rows"]}
    assert pairs[("CH-A", "CH-D")]["difference"] == pytest.approx(3.35, abs=0.01)
    assert (round(pairs[("CH-A", "CH-D")]["confidence_interval_lower"], 2), round(pairs[("CH-A", "CH-D")]["confidence_interval_upper"], 2)) == (1.73, 4.97)
    assert [key for key, row in pairs.items() if row["significant"]] == [("CH-A", "CH-D"), ("CH-B", "CH-D"), ("CH-C", "CH-D")]

    tost = hypothesis.independent_tost_equivalence(chambers["CH-C"], chambers["CH-A"], lower_margin=-2, upper_margin=2).to_dict()["diagnostics"]
    assert tost["equivalent"] and round(tost["confidence_interval_lower"], 2) == -0.85 and round(tost["confidence_interval_upper"], 2) == 1.11

    uniformity = _const("etchUniformity")
    paired = hypothesis.paired_t_test([row[0] for row in uniformity], [row[1] for row in uniformity]).to_dict()["diagnostics"]
    assert (round(paired["difference"], 2), round(paired["t_statistic"], 2)) == (0.51, 12.85)

    rework = _const("etchRework")
    chi = hypothesis.chi_square_independence(list(rework), ["재작업", "양호"], [[v, 100 - v] for v in rework.values()]).to_dict()["diagnostics"]
    assert (round(chi["chi_square"], 2), chi["degrees_of_freedom"], round(chi["p_value"], 3)) == (10.53, 3, 0.015)


def test_playbook_05_predict_and_optimize():
    hours = _const("etchRfHours")
    fit = regression.linear_ols([row[1] for row in hours], {"RF시간": [row[0] for row in hours]}, response_name="식각률",
                                prediction_points=[{"RF시간": 500}, {"RF시간": 560}, {"RF시간": 650}]).to_dict()
    predictions = fit["tables"]["predictions"]["rows"]
    assert (round(predictions[0]["predicted"], 2), round(predictions[0]["prediction_interval_lower"], 2)) == (297.08, 295.23)
    assert round(predictions[1]["prediction_interval_lower"], 2) == 293.39
    assert [row["extrapolated"] for row in predictions] == [False, False, True]

    screen = _const("etchDoeScreen")
    pb = doe.analyze_plackett_burman(
        [F("소스파워", 400, 800), F("바이어스파워", 50, 150), F("압력", 5, 15), F("Cl2", 50, 150), F("HBr", 100, 200), F("O2", 2, 10), F("ESC온도", 40, 60)],
        [row[-1] for row in screen], runs=12, randomize=False,
    )
    effects = _coefficients(pb)
    assert effects["소스파워"]["effect"] == pytest.approx(43.78, abs=0.01)
    assert effects["HBr"]["p_value"] > 0.05 and effects["ESC온도"]["p_value"] > 0.05

    rsm = _const("etchDoeRsm")
    factors = [F("바이어스파워", 80, 140), F("압력", 6, 12), F("O2", 3, 9)]
    O = doe.ResponseObjective
    best = doe.optimize_response_surface_desirability(factors, [
        O("CD바이어스", [row[3] for row in rsm], "target", lower=-2, target=0, upper=2),
        O("NU", [row[4] for row in rsm], "minimize", target=1.5, upper=4),
        O("선택비", [row[5] for row in rsm], "maximize", lower=15, target=30),
    ], design_kind="box_behnken", randomize=False).to_dict()
    solution = best["tables"]["solution"][0]
    assert solution["composite_desirability"] == pytest.approx(0.789, abs=0.002)
    assert solution["actual"]["바이어스파워"] == pytest.approx(95, abs=0.5)
    assert power.two_sample_mean_sample_size(difference=1.5, standard_deviation=1.5).to_dict()["diagnostics"]["sample_size_per_group"] == 16
