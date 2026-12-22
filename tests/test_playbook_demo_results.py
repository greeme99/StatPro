"""Playbook-03 and Playbook-04 quote results computed from the web demo datasets.

These tests read the fixed demo values from web/src/demoData.ts and recompute
the headline numbers with the engine, so the playbook text cannot drift from
what the StatPro screens produce for the same data.
"""

import json
import re
from pathlib import Path

import pytest

from statpro.analyses import capability, doe, spc

DEMO_DATA = Path(__file__).resolve().parents[1] / "web" / "src" / "demoData.ts"
F = doe.FactorDefinition


def _const(name: str):
    match = re.search(rf"^const {name} = (.+?);$", DEMO_DATA.read_text(encoding="utf-8"), re.MULTILINE)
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
