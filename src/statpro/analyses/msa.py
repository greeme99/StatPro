"""Measurement-system analyses with explicit design validation."""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from statistics import NormalDist, fmean

from statpro.analyses.common import chi_square_quantile, f_survival, finite_values
from statpro.domain.errors import AnalysisInputError
from statpro.domain.identity import input_digest
from statpro.domain.models import ProvenanceSource, ResultBundle
from statpro.version import ENGINE_VERSION

NIST_GAGE_SOURCE = ProvenanceSource(
    title="NIST/SEMATECH 2.4 Gauge R&R studies",
    url="https://www.itl.nist.gov/div898/handbook/mpc/section4/mpc4.htm",
)
NESTED_GAGE_SOURCE = ProvenanceSource(
    title="Minitab: Nested Gage R&R variance components",
    url=(
        "https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-"
        "improvement/measurement-system-analysis/how-to/gage-study/nested-gage-r-r-study/"
        "methods-and-formulas/gage-r-r-table/"
    ),
)
NIST_TWO_WAY_ANOVA_SOURCE = ProvenanceSource(
    title="NIST/SEMATECH 7.4.3.2 Two-way crossed ANOVA",
    url="https://www.itl.nist.gov/div898/handbook/ppc/section2/ppc232.htm",
)
NIST_VARIANCE_COMPONENTS_SOURCE = ProvenanceSource(
    title="NIST/SEMATECH 7.4.4 Variance components",
    url="https://www.itl.nist.gov/div898/handbook/prc/section4/prc44.htm",
)
NDC_SOURCE = ProvenanceSource(
    title="Minitab: Using the number of distinct categories in a gage R&R study",
    url=(
        "https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-"
        "improvement/measurement-system-analysis/supporting-topics/gage-r-r-and-wheeler-s-"
        "emp-studies/using-the-number-of-distinct-categories-in-a-gage-r-r-study/"
    ),
)
ATTRIBUTE_AGREEMENT_SOURCE = ProvenanceSource(
    title="Minitab: Assessment agreement for Attribute Agreement Analysis",
    url=(
        "https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-"
        "improvement/measurement-system-analysis/how-to/attribute-agreement-analysis/"
        "attribute-agreement-analysis/interpret-the-results/all-statistics-and-graphs/"
        "assessment-agreement/"
    ),
)
ATTRIBUTE_KAPPA_SOURCE = ProvenanceSource(
    title="Minitab: Methods and formulas for kappa statistics for Attribute Agreement Analysis",
    url=(
        "https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-"
        "improvement/measurement-system-analysis/how-to/attribute-agreement-analysis/"
        "attribute-agreement-analysis/methods-and-formulas/kappa-statistics/"
    ),
)
ATTRIBUTE_WILSON_SOURCE = ProvenanceSource(
    title="NIST/SEMATECH 7.2.4.1 Confidence intervals for proportions",
    url="https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm",
)
GAGE_BIAS_SOURCE = ProvenanceSource(
    title="Minitab: Methods and formulas for Gage Bias",
    url=(
        "https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-"
        "improvement/measurement-system-analysis/how-to/gage-study/gage-linearity-and-"
        "bias-study/methods-and-formulas/gage-bias/"
    ),
)
GAGE_LINEARITY_SOURCE = ProvenanceSource(
    title="Minitab: Methods and formulas for Gage Linearity",
    url=(
        "https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-"
        "improvement/measurement-system-analysis/how-to/gage-study/gage-linearity-and-"
        "bias-study/methods-and-formulas/gage-linearity/"
    ),
)
REML_SOURCE = ProvenanceSource(
    title="statsmodels MixedLM: variance components and REML",
    url="https://www.statsmodels.org/stable/mixed_linear.html",
)


@dataclass(frozen=True, slots=True)
class MeasurementRecord:
    part: str
    operator: str
    measurement: float


@dataclass(frozen=True, slots=True)
class AttributeAssessmentRecord:
    item: str
    appraiser: str
    trial: int
    rating: str
    standard: str


@dataclass(frozen=True, slots=True)
class BiasLinearityRecord:
    reference: float
    measurement: float


def _normalize_records(records: Sequence[MeasurementRecord]) -> list[MeasurementRecord]:
    if len(records) > 100_000:
        raise AnalysisInputError(
            "study_too_large",
            "The bounded Gage R&R implementation supports at most 100,000 measurements.",
            "records",
        )

    normalized: list[MeasurementRecord] = []
    for index, record in enumerate(records):
        part = record.part.strip()
        operator = record.operator.strip()
        if not part:
            raise AnalysisInputError(
                "empty_part_label", f"Record {index + 1} needs a part label.", "records"
            )
        if not operator:
            raise AnalysisInputError(
                "empty_operator_label",
                f"Record {index + 1} needs an operator label.",
                "records",
            )
        measurement = finite_values([record.measurement], f"records[{index}].measurement")[0]
        normalized.append(
            MeasurementRecord(part=part, operator=operator, measurement=measurement)
        )
    return normalized


def _anova_f_row(
    source: str,
    degrees_of_freedom: int,
    sum_of_squares: float,
    mean_square: float | None,
    *,
    denominator_source: str | None = None,
    denominator_degrees_of_freedom: int | None = None,
    denominator_mean_square: float | None = None,
    significance_level: float = 0.05,
) -> dict[str, object]:
    """Build an ANOVA row with an explicitly named unpooled F denominator."""

    f_value = (
        None
        if mean_square is None or denominator_mean_square in (None, 0.0)
        else mean_square / denominator_mean_square
    )
    p_value = (
        None
        if f_value is None or denominator_degrees_of_freedom is None
        else f_survival(f_value, degrees_of_freedom, denominator_degrees_of_freedom)
    )
    return {
        "source": source,
        "df": degrees_of_freedom,
        "ss": sum_of_squares,
        "ms": mean_square,
        "denominator_source": denominator_source,
        "denominator_df": denominator_degrees_of_freedom,
        "f_value": f_value,
        "p_value": p_value,
        "significant": None if p_value is None else p_value < significance_level,
    }


def _repeatability_variance_ci(variance: float, degrees_of_freedom: int, confidence_level: float = 0.95) -> dict[str, float]:
    """Exact chi-square interval for a balanced-study residual variance."""

    alpha = 1.0 - confidence_level
    return {
        "confidence_level": confidence_level,
        "lower": degrees_of_freedom * variance / chi_square_quantile(1.0 - alpha / 2.0, degrees_of_freedom),
        "upper": degrees_of_freedom * variance / chi_square_quantile(alpha / 2.0, degrees_of_freedom),
    }


def _two_sided_t_critical(alpha: float, degrees_of_freedom: int) -> float:
    """Invert the two-sided t tail through the F(1, df) relationship."""

    lower = 0.0
    upper = 1.0
    while (f_survival(upper * upper, 1.0, degrees_of_freedom) or 0.0) > alpha:
        upper *= 2.0
        if upper > 1_000_000.0:
            raise AnalysisInputError(
                "distribution_not_converged",
                "The t-distribution critical value calculation did not converge.",
                "distribution",
            )
    for _ in range(100):
        midpoint = (lower + upper) / 2.0
        tail = f_survival(midpoint * midpoint, 1.0, degrees_of_freedom)
        if tail is None or tail > alpha:
            lower = midpoint
        else:
            upper = midpoint
    return (lower + upper) / 2.0


def _two_sided_t_test(estimate: float, standard_error: float, degrees_of_freedom: int) -> dict[str, float | bool | None]:
    t_value = None if standard_error == 0.0 else estimate / standard_error
    p_value = None if t_value is None else f_survival(t_value * t_value, 1.0, degrees_of_freedom)
    return {
        "t_value": t_value,
        "p_value": p_value,
        "significant": None if p_value is None else p_value < 0.05,
    }


def _wilson_proportion_ci(successes: int, trials: int, confidence_level: float = 0.95) -> dict[str, float]:
    """Return a two-sided Wilson score interval for a binomial proportion."""
    if trials < 1 or successes < 0 or successes > trials:
        raise ValueError("Wilson interval needs 0 <= successes <= trials and trials >= 1.")
    alpha = 1.0 - confidence_level
    z = NormalDist().inv_cdf(1.0 - alpha / 2.0)
    z_squared = z * z
    proportion = successes / trials
    denominator = 1.0 + z_squared / trials
    center = (proportion + z_squared / (2.0 * trials)) / denominator
    margin = z * math.sqrt((proportion * (1.0 - proportion) + z_squared / (4.0 * trials)) / trials) / denominator
    return {"confidence_level": confidence_level, "lower": max(0.0, center - margin), "upper": min(1.0, center + margin)}


def gage_rr_crossed(
    records: Sequence[MeasurementRecord], *, study_variation_multiplier: float = 6.0, tolerance: float | None = None
) -> ResultBundle:
    """Estimate crossed Gage R&R variance components for a balanced replicated study.

    With ``tolerance`` (USL - LSL) each component also gets its share of the tolerance
    (%Tolerance, the precision-to-tolerance ratio used to accept metrology tools such as CD-SEMs)."""

    normalized = _normalize_records(records)
    multiplier = finite_values([study_variation_multiplier], "study_variation_multiplier")[0]
    if multiplier <= 0.0:
        raise AnalysisInputError(
            "invalid_study_variation_multiplier",
            "Study variation multiplier must be greater than zero.",
            "study_variation_multiplier",
        )

    tolerance_value = None if tolerance is None else finite_values([tolerance], "tolerance")[0]
    if tolerance_value is not None and tolerance_value <= 0.0:
        raise AnalysisInputError("invalid_tolerance", "Tolerance (USL - LSL) must be greater than zero.", "tolerance")

    parts = sorted({record.part for record in normalized})
    operators = sorted({record.operator for record in normalized})
    if len(parts) < 2:
        raise AnalysisInputError(
            "insufficient_parts", "Gage R&R requires at least two parts.", "records"
        )
    if len(operators) < 2:
        raise AnalysisInputError(
            "insufficient_operators", "Gage R&R requires at least two operators.", "records"
        )

    cells: dict[tuple[str, str], list[float]] = defaultdict(list)
    for record in normalized:
        cells[(record.part, record.operator)].append(record.measurement)
    expected_cells = [(part, operator) for part in parts for operator in operators]
    missing_cells = sorted(set(expected_cells) - set(cells))
    if missing_cells:
        raise AnalysisInputError(
            "incomplete_crossed_design",
            "Every operator must measure every part; one or more cells are missing.",
            "records",
        )

    replicate_counts = {len(cells[cell]) for cell in expected_cells}
    if len(replicate_counts) != 1:
        raise AnalysisInputError(
            "unbalanced_design",
            "Every part-operator cell must have the same replicate count.",
            "records",
        )
    replicates = next(iter(replicate_counts))
    if replicates < 2:
        raise AnalysisInputError(
            "insufficient_replicates",
            "Each part-operator cell requires at least two repeated measurements.",
            "records",
        )

    part_count = len(parts)
    operator_count = len(operators)
    values = [record.measurement for record in normalized]
    grand_mean = fmean(values)
    cell_means = {cell: fmean(cells[cell]) for cell in expected_cells}
    part_means = {
        part: fmean(record.measurement for record in normalized if record.part == part)
        for part in parts
    }
    operator_means = {
        operator: fmean(
            record.measurement for record in normalized if record.operator == operator
        )
        for operator in operators
    }

    ss_part = operator_count * replicates * sum(
        (part_means[part] - grand_mean) ** 2 for part in parts
    )
    ss_operator = part_count * replicates * sum(
        (operator_means[operator] - grand_mean) ** 2 for operator in operators
    )
    ss_interaction = replicates * sum(
        (
            cell_means[(part, operator)]
            - part_means[part]
            - operator_means[operator]
            + grand_mean
        )
        ** 2
        for part, operator in expected_cells
    )
    ss_repeatability = sum(
        (measurement - cell_means[cell]) ** 2
        for cell in expected_cells
        for measurement in cells[cell]
    )
    ss_total = sum((value - grand_mean) ** 2 for value in values)

    df_part = part_count - 1
    df_operator = operator_count - 1
    df_interaction = df_part * df_operator
    df_repeatability = part_count * operator_count * (replicates - 1)
    df_total = len(normalized) - 1
    ms_part = ss_part / df_part
    ms_operator = ss_operator / df_operator
    ms_interaction = ss_interaction / df_interaction
    ms_repeatability = ss_repeatability / df_repeatability

    raw_variances = {
        "repeatability": ms_repeatability,
        "operator": (ms_operator - ms_interaction) / (part_count * replicates),
        "part_operator_interaction": (ms_interaction - ms_repeatability) / replicates,
        "part_to_part": (ms_part - ms_interaction) / (operator_count * replicates),
    }
    component_variances = {
        name: max(value, 0.0) for name, value in raw_variances.items()
    }
    component_variances["reproducibility"] = (
        component_variances["operator"]
        + component_variances["part_operator_interaction"]
    )
    component_variances["total_gage_rr"] = (
        component_variances["repeatability"] + component_variances["reproducibility"]
    )
    component_variances["total_variation"] = (
        component_variances["total_gage_rr"] + component_variances["part_to_part"]
    )
    total_variance = component_variances["total_variation"]
    if total_variance == 0.0:
        raise AnalysisInputError(
            "zero_total_variation",
            "Gage R&R is undefined when all estimated variation is zero.",
            "records",
        )

    total_standard_deviation = math.sqrt(total_variance)
    component_order = (
        "repeatability",
        "operator",
        "part_operator_interaction",
        "reproducibility",
        "total_gage_rr",
        "part_to_part",
        "total_variation",
    )
    variance_rows = []
    for name in component_order:
        variance = component_variances[name]
        standard_deviation = math.sqrt(variance)
        variance_rows.append(
            {
                "source": name,
                "variance": variance,
                "standard_deviation": standard_deviation,
                "study_variation": multiplier * standard_deviation,
                "contribution_percent": variance / total_variance * 100.0,
                "study_variation_percent": (
                    standard_deviation / total_standard_deviation * 100.0
                ),
                **({"tolerance_percent": multiplier * standard_deviation / tolerance_value * 100.0} if tolerance_value is not None else {}),
            }
        )
    variance_rows[0]["variance_confidence_interval"] = _repeatability_variance_ci(
        component_variances["repeatability"], df_repeatability
    )

    gage_standard_deviation = math.sqrt(component_variances["total_gage_rr"])
    part_standard_deviation = math.sqrt(component_variances["part_to_part"])
    ndc = (
        None
        if gage_standard_deviation == 0.0
        else max(1, math.floor(1.41 * part_standard_deviation / gage_standard_deviation))
    )
    warnings = [
        f"Negative {name} variance estimate was truncated to zero."
        for name, value in raw_variances.items()
        if value < 0.0
    ]
    warnings.append(
        "F tests use unpooled balanced random-effects ANOVA denominators; interaction pooling and REML estimation are not performed."
    )
    if ndc is None:
        warnings.append(
            "The number of distinct categories is unbounded because estimated total Gage R&R variation is zero."
        )

    payload: dict[str, object] = {
        "records": [asdict(record) for record in normalized],
        "study_variation_multiplier": multiplier,
    }
    if tolerance_value is not None:
        payload["tolerance"] = tolerance_value
    return ResultBundle(
        analysis_type="msa.gage_rr_crossed",
        engine_version=ENGINE_VERSION,
        input_digest=input_digest(payload),
        parameters={
            "study_variation_multiplier": multiplier,
            **({"tolerance": tolerance_value} if tolerance_value is not None else {}),
            "variance_estimation": "balanced_crossed_anova_method_of_moments",
            "negative_variance_policy": "truncate_to_zero",
            "significance_level": 0.05,
        },
        tables={
            "study": {
                "measurement_count": len(normalized),
                "part_count": part_count,
                "operator_count": operator_count,
                "replicates_per_cell": replicates,
                "grand_mean": grand_mean,
            },
            "anova": [
                _anova_f_row("part", df_part, ss_part, ms_part, denominator_source="part_operator_interaction", denominator_degrees_of_freedom=df_interaction, denominator_mean_square=ms_interaction),
                _anova_f_row("operator", df_operator, ss_operator, ms_operator, denominator_source="part_operator_interaction", denominator_degrees_of_freedom=df_interaction, denominator_mean_square=ms_interaction),
                _anova_f_row("part_operator_interaction", df_interaction, ss_interaction, ms_interaction, denominator_source="repeatability", denominator_degrees_of_freedom=df_repeatability, denominator_mean_square=ms_repeatability),
                _anova_f_row("repeatability", df_repeatability, ss_repeatability, ms_repeatability),
                _anova_f_row("total", df_total, ss_total, None),
            ],
            "variance_components": variance_rows,
        },
        plots={
            "measurement_variation": {
                "records": [asdict(record) for record in normalized],
                "part_means": part_means,
                "operator_means": operator_means,
            }
        },
        diagnostics={
            "balanced": True,
            "fully_crossed": True,
            "raw_variance_estimates": raw_variances,
            "anova_decomposition_error": ss_total
            - ss_part
            - ss_operator
            - ss_interaction
            - ss_repeatability,
            "negative_variance_policy": "truncate_to_zero",
            "number_of_distinct_categories": ndc,
            "number_of_distinct_categories_unbounded": ndc is None,
            **({"gage_tolerance_percent": variance_rows[4]["tolerance_percent"]} if tolerance_value is not None else {}),
        },
        assumptions=(
            "Parts, operators, and their interaction are random effects representative of use.",
            "Residuals are independent, approximately normal, and have constant variance.",
            "Every operator measures every part the same number of times.",
            "The measurement process is stable during the study.",
        ),
        warnings=tuple(warnings),
        provenance=(
            NIST_GAGE_SOURCE,
            NIST_TWO_WAY_ANOVA_SOURCE,
            NIST_VARIANCE_COMPONENTS_SOURCE,
            NDC_SOURCE,
        ),
    )


def _profile_variance_interval(result: object, name: str, estimate: float, confidence_level: float) -> dict[str, object]:
    """Return a bounded profile-likelihood interval for one MixedLM VC."""

    from scipy.stats import chi2

    if estimate <= 0.0:
        return {
            "method": "profile_likelihood",
            "confidence_level": confidence_level,
            "available": False,
            "reason": "The REML estimate is on the zero-variance boundary.",
        }
    try:
        profile = result.profile_re(  # type: ignore[attr-defined]
            name,
            "vc",
            num_low=8,
            num_high=8,
            dist_low=max(estimate * 0.95, 1e-9),
            dist_high=max(estimate * 4.0, 1e-9),
            method="lbfgs",
            maxiter=200,
        )
    except Exception as error:
        return {
            "method": "profile_likelihood",
            "confidence_level": confidence_level,
            "available": False,
            "reason": f"Profile likelihood did not converge: {type(error).__name__}.",
        }

    cutoff = float(max(profile[:, 1])) - float(chi2.ppf(confidence_level, 1)) / 2.0
    accepted = profile[profile[:, 1] >= cutoff, 0]
    if len(accepted) == 0:
        return {
            "method": "profile_likelihood",
            "confidence_level": confidence_level,
            "available": False,
            "reason": "The profile grid did not cover the confidence set.",
        }
    return {
        "method": "profile_likelihood",
        "confidence_level": confidence_level,
        "available": True,
        "lower": float(min(accepted)),
        "upper": float(max(accepted)),
        "grid_points": len(profile),
    }


def gage_rr_crossed_reml(
    records: Sequence[MeasurementRecord], *, study_variation_multiplier: float = 6.0, confidence_level: float = 0.95
) -> ResultBundle:
    """Fit an unbalanced, fully crossed random-effects Gage R&R study using REML.

    Every part/operator cell must exist and have at least two repeats; cells may
    contain different repeat counts.  Profile intervals are intentionally kept
    with the fitted components rather than applying balanced-ANOVA formulas.
    """

    normalized = _normalize_records(records)
    multiplier = finite_values([study_variation_multiplier], "study_variation_multiplier")[0]
    if multiplier <= 0.0:
        raise AnalysisInputError("invalid_study_variation_multiplier", "Study variation multiplier must be greater than zero.", "study_variation_multiplier")
    if not 0.0 < confidence_level < 1.0:
        raise AnalysisInputError("invalid_confidence_level", "Confidence level must be between zero and one.", "confidence_level")
    if len(normalized) > 10_000:
        raise AnalysisInputError("study_too_large", "REML Gage R&R supports at most 10,000 measurements.", "records")

    parts = sorted({record.part for record in normalized})
    operators = sorted({record.operator for record in normalized})
    if len(parts) < 2 or len(operators) < 2:
        raise AnalysisInputError("insufficient_crossed_levels", "REML Gage R&R requires at least two parts and two operators.", "records")
    cells: dict[tuple[str, str], list[float]] = defaultdict(list)
    for record in normalized:
        cells[(record.part, record.operator)].append(record.measurement)
    expected_cells = [(part, operator) for part in parts for operator in operators]
    if missing_cells := sorted(set(expected_cells) - set(cells)):
        raise AnalysisInputError("incomplete_crossed_design", "Every operator must measure every part; one or more cells are missing.", "records")
    if any(len(cells[cell]) < 2 for cell in expected_cells):
        raise AnalysisInputError("insufficient_replicates", "Each part-operator cell requires at least two repeated measurements.", "records")

    try:
        import pandas as pd
        from statsmodels.regression.mixed_linear_model import MixedLM
    except ImportError as error:
        raise AnalysisInputError("advanced_dependency_unavailable", "Install StatPro with the 'advanced' extra to use REML Gage R&R.", "environment") from error

    frame = pd.DataFrame(
        {
            "measurement": [record.measurement for record in normalized],
            "part": [record.part for record in normalized],
            "operator": [record.operator for record in normalized],
            "part_operator": [f"{record.part}\x1f{record.operator}" for record in normalized],
            "study": ["study"] * len(normalized),
        }
    )
    model = MixedLM.from_formula(
        "measurement ~ 1",
        groups="study",
        re_formula="0",
        vc_formula={
            "operator": "0 + C(operator)",
            "part": "0 + C(part)",
            "part_operator_interaction": "0 + C(part_operator)",
        },
        data=frame,
    )
    try:
        fitted = model.fit(
            reml=True,
            method=["lbfgs", "bfgs", "cg", "powell"],
            maxiter=500,
            disp=False,
        )
    except Exception as error:
        raise AnalysisInputError("reml_fit_failed", f"REML Gage R&R fit failed: {type(error).__name__}.", "records") from error
    if not fitted.converged:
        raise AnalysisInputError("reml_nonconvergence", "REML Gage R&R did not converge; review study design and variation.", "records")

    estimated = dict(zip(model.exog_vc.names, (float(value) for value in fitted.vcomp), strict=True))
    component_variances = {
        "repeatability": max(float(fitted.scale), 0.0),
        "operator": max(estimated["operator"], 0.0),
        "part_operator_interaction": max(estimated["part_operator_interaction"], 0.0),
        "part_to_part": max(estimated["part"], 0.0),
    }
    component_variances["reproducibility"] = component_variances["operator"] + component_variances["part_operator_interaction"]
    component_variances["total_gage_rr"] = component_variances["repeatability"] + component_variances["reproducibility"]
    component_variances["total_variation"] = component_variances["total_gage_rr"] + component_variances["part_to_part"]
    total_variance = component_variances["total_variation"]
    if total_variance <= 0.0:
        raise AnalysisInputError("zero_total_variation", "Gage R&R is undefined when all estimated variation is zero.", "records")
    total_standard_deviation = math.sqrt(total_variance)
    residual_df = max(1, len(normalized) - 1 - len(parts) - len(operators))
    intervals = {
        "repeatability": _repeatability_variance_ci(component_variances["repeatability"], residual_df, confidence_level),
        "operator": _profile_variance_interval(fitted, "operator", component_variances["operator"], confidence_level),
        "part_operator_interaction": _profile_variance_interval(fitted, "part_operator_interaction", component_variances["part_operator_interaction"], confidence_level),
        "part_to_part": _profile_variance_interval(fitted, "part", component_variances["part_to_part"], confidence_level),
    }
    component_order = ("repeatability", "operator", "part_operator_interaction", "reproducibility", "total_gage_rr", "part_to_part", "total_variation")
    rows = []
    for name in component_order:
        variance = component_variances[name]
        standard_deviation = math.sqrt(variance)
        row: dict[str, object] = {
            "source": name,
            "variance": variance,
            "standard_deviation": standard_deviation,
            "study_variation": multiplier * standard_deviation,
            "contribution_percent": variance / total_variance * 100.0,
            "study_variation_percent": standard_deviation / total_standard_deviation * 100.0,
        }
        if name in intervals:
            row["variance_confidence_interval"] = intervals[name]
        rows.append(row)
    gage_sd = math.sqrt(component_variances["total_gage_rr"])
    ndc = None if gage_sd == 0.0 else max(1, math.floor(1.41 * math.sqrt(component_variances["part_to_part"]) / gage_sd))
    replicate_counts = sorted({len(values) for values in cells.values()})
    payload = {"records": [asdict(record) for record in normalized], "study_variation_multiplier": multiplier, "confidence_level": confidence_level}
    return ResultBundle(
        analysis_type="msa.gage_rr_crossed_reml",
        engine_version=ENGINE_VERSION,
        input_digest=input_digest(payload),
        parameters={"study_variation_multiplier": multiplier, "confidence_level": confidence_level, "variance_estimation": "reml_mixed_linear_model", "interval_method": "profile_likelihood"},
        tables={"study": {"measurement_count": len(normalized), "part_count": len(parts), "operator_count": len(operators), "replicates_per_cell": replicate_counts, "grand_mean": float(fitted.fe_params.iloc[0])}, "variance_components": rows},
        plots={"measurement_variation": {"records": [asdict(record) for record in normalized]}},
        diagnostics={"balanced": len(replicate_counts) == 1, "fully_crossed": True, "reml_converged": True, "residual_degrees_of_freedom_approximation": residual_df, "number_of_distinct_categories": ndc},
        assumptions=("Parts, operators, and their interaction are random effects representative of use.", "Residuals are independent, approximately normal, and have constant variance.", "Every part-operator cell is observed at least twice; replicate counts may differ."),
        warnings=("Variance-component profile intervals can be unavailable at a zero boundary or if the likelihood profile does not converge.", "Repeatability uses a residual chi-square interval with approximate residual degrees of freedom."),
        provenance=(NIST_GAGE_SOURCE, NIST_VARIANCE_COMPONENTS_SOURCE, REML_SOURCE, NDC_SOURCE),
    )


def attribute_agreement(records: Sequence[AttributeAssessmentRecord]) -> ResultBundle:
    """Summarize nominal inspection agreement against a known reference standard."""

    if not records:
        raise AnalysisInputError(
            "insufficient_assessments",
            "Provide at least one attribute assessment.",
            "records",
        )
    if len(records) > 100_000:
        raise AnalysisInputError(
            "study_too_large",
            "Attribute agreement supports at most 100,000 assessments.",
            "records",
        )
    normalized: list[AttributeAssessmentRecord] = []
    for index, record in enumerate(records):
        item = record.item.strip()
        appraiser = record.appraiser.strip()
        rating = record.rating.strip()
        standard = record.standard.strip()
        if not item or not appraiser or not rating or not standard:
            raise AnalysisInputError(
                "empty_attribute_value",
                f"Record {index + 1} needs item, appraiser, rating, and standard.",
                "records",
            )
        if isinstance(record.trial, bool) or not isinstance(record.trial, int) or record.trial < 1:
            raise AnalysisInputError(
                "invalid_trial",
                f"Record {index + 1} needs a positive integer trial.",
                "records",
            )
        normalized.append(
            AttributeAssessmentRecord(item, appraiser, record.trial, rating, standard)
        )

    item_standards: dict[str, str] = {}
    by_item_appraiser: dict[tuple[str, str], list[AttributeAssessmentRecord]] = defaultdict(list)
    seen: set[tuple[str, str, int]] = set()
    for record in normalized:
        if record.item in item_standards and item_standards[record.item] != record.standard:
            raise AnalysisInputError("inconsistent_standard", "Each item must have one known reference standard.", "records")
        key = (record.item, record.appraiser, record.trial)
        if key in seen:
            raise AnalysisInputError("duplicate_assessment", "Each item, appraiser, and trial combination must be unique.", "records")
        seen.add(key)
        item_standards[record.item] = record.standard
        by_item_appraiser[(record.item, record.appraiser)].append(record)
    items, appraisers = sorted(item_standards), sorted({record.appraiser for record in normalized})
    if len(items) < 2 or len(appraisers) < 2:
        raise AnalysisInputError(
            "insufficient_attribute_design",
            "Attribute agreement requires at least two items and two appraisers.",
            "records",
        )
    if set(by_item_appraiser) != {(item, appraiser) for item in items for appraiser in appraisers}:
        raise AnalysisInputError(
            "incomplete_attribute_design",
            "Every appraiser must assess every item.",
            "records",
        )

    cells_by_appraiser = {
        appraiser: [
            sorted(by_item_appraiser[(item, appraiser)], key=lambda row: row.trial)
            for item in items
        ]
        for appraiser in appraisers
    }
    trial_counts = {
        len(cell) for cells in cells_by_appraiser.values() for cell in cells
    }
    if len(trial_counts) != 1:
        raise AnalysisInputError(
            "unbalanced_attribute_trials",
            "Every appraiser must assess every item the same number of trials.",
            "records",
        )
    trials_per_item = next(iter(trial_counts))
    rows = []
    for appraiser in appraisers:
        cells = cells_by_appraiser[appraiser]
        within = sum(len({row.rating for row in cell}) == 1 for cell in cells)
        standard = sum(all(row.rating == row.standard for row in cell) for cell in cells)
        flat = [row for cell in cells for row in cell]
        rows.append(
            {
                "appraiser": appraiser,
                "items_inspected": len(items),
                "trials_per_item": trials_per_item,
                "within_matched": within,
                "within_percent": within / len(items) * 100.0,
                "within_confidence_interval": _wilson_proportion_ci(within, len(items)),
                "standard_matched": standard,
                "standard_percent": standard / len(items) * 100.0,
                "standard_confidence_interval": _wilson_proportion_ci(standard, len(items)),
                "cohen_kappa_vs_standard": _cohen_kappa(
                    [row.rating for row in flat], [row.standard for row in flat]
                ),
            }
        )

    all_standard = sum(
        all(
            row.rating == row.standard
            for appraiser in appraisers
            for row in by_item_appraiser[(item, appraiser)]
        )
        for item in items
    )
    all_agree = sum(
        len(
            {
                row.rating
                for appraiser in appraisers
                for row in by_item_appraiser[(item, appraiser)]
            }
        )
        == 1
        for item in items
    )
    payload = {"records": [asdict(record) for record in normalized]}
    return ResultBundle(
        analysis_type="msa.attribute_agreement",
        engine_version=ENGINE_VERSION,
        input_digest=input_digest(payload),
        parameters={"known_standard": True, "rating_scale": "nominal"},
        tables={
            "study": {
                "item_count": len(items),
                "appraiser_count": len(appraisers),
                "trials_per_item": trials_per_item,
                "assessment_count": len(normalized),
                "categories": sorted(
                    {row.rating for row in normalized} | set(item_standards.values())
                ),
            },
            "appraiser_agreement": rows,
            "overall_agreement": {
                "items_inspected": len(items),
                "all_appraisers_match_standard": all_standard,
                "all_appraisers_standard_percent": all_standard / len(items) * 100.0,
                "all_appraisers_standard_confidence_interval": _wilson_proportion_ci(all_standard, len(items)),
                "all_appraisers_agree": all_agree,
                "all_appraisers_agree_percent": all_agree / len(items) * 100.0,
                "all_appraisers_agree_confidence_interval": _wilson_proportion_ci(all_agree, len(items)),
            },
        },
        plots={"agreement_by_appraiser": rows},
        diagnostics={"balanced_complete_design": True, "known_standard_provided": True, "kappa_method": "pooled_cohen_kappa_vs_known_standard"},
        assumptions=(
            "Ratings are nominal categories and the provided standard is the known correct classification.",
            "Each appraiser assesses every item the same number of trials.",
            "The study samples represent the inspection decisions that the measurement system will make.",
        ),
        warnings=(
            "Percent agreement includes agreement that can occur by chance; Cohen's kappa is shown as a complementary chance-corrected measure.",
            "Wilson 95% intervals describe the item-level complete-agreement proportions; they do not model dependencies among appraisers or repeated trials.",
            "This implementation does not calculate Fleiss' kappa or ordinal Kendall concordance.",
        ),
        provenance=(ATTRIBUTE_AGREEMENT_SOURCE, ATTRIBUTE_KAPPA_SOURCE, ATTRIBUTE_WILSON_SOURCE),
    )


def _cohen_kappa(ratings: Sequence[str], standards: Sequence[str]) -> float | None:
    total = len(ratings)
    if total == 0 or total != len(standards):
        return None
    observed = sum(rating == standard for rating, standard in zip(ratings, standards)) / total
    rating_counts, standard_counts = Counter(ratings), Counter(standards)
    expected = sum(
        rating_counts[category] / total * standard_counts[category] / total
        for category in set(rating_counts) | set(standard_counts)
    )
    return None if expected == 1.0 else (observed - expected) / (1.0 - expected)


def gage_bias_linearity(records: Sequence[BiasLinearityRecord]) -> ResultBundle:
    """Estimate gage bias and its linear change across known reference values."""

    if len(records) > 100_000:
        raise AnalysisInputError(
            "study_too_large",
            "Gage bias and linearity supports at most 100,000 measurements.",
            "records",
        )
    normalized = [
        BiasLinearityRecord(
            finite_values([record.reference], f"records[{index}].reference")[0],
            finite_values([record.measurement], f"records[{index}].measurement")[0],
        )
        for index, record in enumerate(records)
    ]
    by_reference: dict[float, list[float]] = defaultdict(list)
    for record in normalized:
        by_reference[record.reference].append(record.measurement)
    if len(by_reference) < 2:
        raise AnalysisInputError(
            "insufficient_reference_levels",
            "Gage bias and linearity requires at least two distinct reference values.",
            "records",
        )
    if any(len(values) < 2 for values in by_reference.values()):
        raise AnalysisInputError(
            "insufficient_reference_replicates",
            "Each reference value needs at least two repeated measurements.",
            "records",
        )

    references = [record.reference for record in normalized]
    biases = [record.measurement - record.reference for record in normalized]
    reference_mean = fmean(references)
    bias_mean = fmean(biases)
    reference_ss = sum((reference - reference_mean) ** 2 for reference in references)
    if reference_ss == 0.0:
        raise AnalysisInputError(
            "zero_reference_variation",
            "Reference values must vary to estimate gage linearity.",
            "records",
        )
    slope = sum(
        (reference - reference_mean) * (bias - bias_mean)
        for reference, bias in zip(references, biases)
    ) / reference_ss
    intercept = bias_mean - slope * reference_mean
    fitted = [intercept + slope * reference for reference in references]
    residual_ss = sum((bias - prediction) ** 2 for bias, prediction in zip(biases, fitted))
    total_ss = sum((bias - bias_mean) ** 2 for bias in biases)
    r_squared = None if total_ss == 0.0 else 1.0 - residual_ss / total_ss
    degrees_of_freedom = len(normalized) - 2
    residual_sigma = math.sqrt(residual_ss / degrees_of_freedom)
    t_critical = _two_sided_t_critical(0.05, degrees_of_freedom)
    mean_bias_standard_error = residual_sigma / math.sqrt(len(normalized))
    slope_standard_error = residual_sigma / math.sqrt(reference_ss)
    intercept_standard_error = residual_sigma * math.sqrt(
        1.0 / len(normalized) + reference_mean * reference_mean / reference_ss
    )
    level_rows = []
    for reference in sorted(by_reference):
        measurements = by_reference[reference]
        mean_measurement = fmean(measurements)
        mean_bias = mean_measurement - reference
        level_standard_deviation = math.sqrt(
            sum((value - mean_measurement) ** 2 for value in measurements)
            / (len(measurements) - 1)
        )
        level_standard_error = level_standard_deviation / math.sqrt(len(measurements))
        level_t_critical = _two_sided_t_critical(0.05, len(measurements) - 1)
        level_test = _two_sided_t_test(mean_bias, level_standard_error, len(measurements) - 1)
        level_rows.append(
            {
                "reference": reference,
                "measurement_count": len(measurements),
                "mean_measurement": mean_measurement,
                "mean_bias": mean_bias,
                "measurement_standard_deviation": level_standard_deviation,
                "bias_standard_error": level_standard_error,
                "bias_confidence_interval": {
                    "confidence_level": 0.95,
                    "lower": mean_bias - level_t_critical * level_standard_error,
                    "upper": mean_bias + level_t_critical * level_standard_error,
                },
                **level_test,
            }
        )

    payload = {"records": [asdict(record) for record in normalized]}
    warnings = [
        "Bias is defined here as observed measurement minus known reference value; positive values indicate the gage reads high.",
        "Bias and linearity tests are two-sided t tests at alpha=0.05; statistical significance does not establish engineering acceptability.",
    ]
    if r_squared is None:
        warnings.append(
            "R-squared is undefined because all observed bias values are identical."
        )
    return ResultBundle(
        analysis_type="msa.gage_bias_linearity",
        engine_version=ENGINE_VERSION,
        input_digest=input_digest(payload),
        parameters={"bias_definition": "measurement_minus_reference", "significance_level": 0.05, "confidence_level": 0.95},
        tables={
            "study": {
                "measurement_count": len(normalized),
                "reference_level_count": len(by_reference),
                "mean_bias": bias_mean,
                "mean_bias_standard_error": mean_bias_standard_error,
                "mean_bias_confidence_interval": {
                    "confidence_level": 0.95,
                    "lower": bias_mean - t_critical * mean_bias_standard_error,
                    "upper": bias_mean + t_critical * mean_bias_standard_error,
                },
                **_two_sided_t_test(bias_mean, mean_bias_standard_error, degrees_of_freedom),
            },
            "bias_by_reference": level_rows,
            "linearity_fit": {
                "slope": slope,
                "intercept": intercept,
                "r_squared": r_squared,
                "residual_standard_deviation": residual_sigma,
                "degrees_of_freedom": degrees_of_freedom,
                "slope_standard_error": slope_standard_error,
                "slope_confidence_interval": {
                    "confidence_level": 0.95,
                    "lower": slope - t_critical * slope_standard_error,
                    "upper": slope + t_critical * slope_standard_error,
                },
                "intercept_standard_error": intercept_standard_error,
                "intercept_confidence_interval": {
                    "confidence_level": 0.95,
                    "lower": intercept - t_critical * intercept_standard_error,
                    "upper": intercept + t_critical * intercept_standard_error,
                },
                "slope_test": _two_sided_t_test(slope, slope_standard_error, degrees_of_freedom),
                "intercept_test": _two_sided_t_test(intercept, intercept_standard_error, degrees_of_freedom),
            },
        },
        plots={
            "bias_vs_reference": {
                "points": [
                    {
                        "reference": record.reference,
                        "measurement": record.measurement,
                        "bias": record.measurement - record.reference,
                        "fitted_bias": prediction,
                    }
                    for record, prediction in zip(normalized, fitted)
                ],
                "slope": slope,
                "intercept": intercept,
            }
        },
        diagnostics={
            "reference_variation_sum_of_squares": reference_ss,
            "residual_sum_of_squares": residual_ss,
            "degrees_of_freedom": degrees_of_freedom,
        },
        assumptions=(
            "Reference values are traceable known standards that span the intended operating range.",
            "Repeated measurements are representative of normal gage use and independent of each other.",
            "A straight-line relationship is an appropriate descriptive approximation for bias across the reference range.",
        ),
        warnings=tuple(warnings),
        provenance=(GAGE_BIAS_SOURCE, GAGE_LINEARITY_SOURCE),
    )


def gage_rr_nested(
    records: Sequence[MeasurementRecord], *, study_variation_multiplier: float = 6.0
) -> ResultBundle:
    """Estimate balanced nested Gage R&R components for parts unique to operators."""

    normalized = _normalize_records(records)
    multiplier = finite_values([study_variation_multiplier], "study_variation_multiplier")[0]
    if multiplier <= 0.0:
        raise AnalysisInputError(
            "invalid_study_variation_multiplier",
            "Study variation multiplier must be greater than zero.",
            "study_variation_multiplier",
        )
    operators = sorted({record.operator for record in normalized})
    if len(operators) < 2:
        raise AnalysisInputError(
            "insufficient_operators", "Nested Gage R&R requires at least two operators.", "records"
        )
    part_operators: dict[str, set[str]] = defaultdict(set)
    cells: dict[tuple[str, str], list[float]] = defaultdict(list)
    for record in normalized:
        part_operators[record.part].add(record.operator)
        cells[(record.operator, record.part)].append(record.measurement)
    if any(len(part_operators[part]) != 1 for part in part_operators):
        raise AnalysisInputError(
            "part_not_nested",
            "Each part label must belong to exactly one operator in a nested study.",
            "records",
        )
    parts_by_operator = {
        operator: sorted(part for part, owners in part_operators.items() if operator in owners)
        for operator in operators
    }
    parts_per_operator = {len(parts) for parts in parts_by_operator.values()}
    if len(parts_per_operator) != 1 or next(iter(parts_per_operator)) < 2:
        raise AnalysisInputError(
            "unbalanced_nested_parts",
            "Every operator needs the same number of at least two unique parts.",
            "records",
        )
    replicates = {len(values) for values in cells.values()}
    if len(replicates) != 1 or next(iter(replicates)) < 2:
        raise AnalysisInputError(
            "unbalanced_nested_replicates",
            "Every operator-part cell needs the same number of at least two measurements.",
            "records",
        )
    part_count = next(iter(parts_per_operator))
    replicate_count = next(iter(replicates))
    grand_mean = fmean(record.measurement for record in normalized)
    operator_means = {
        operator: fmean(
            measurement
            for part in parts_by_operator[operator]
            for measurement in cells[(operator, part)]
        )
        for operator in operators
    }
    part_means = {
        (operator, part): fmean(cells[(operator, part)])
        for operator in operators
        for part in parts_by_operator[operator]
    }
    ss_operator = part_count * replicate_count * sum(
        (operator_means[operator] - grand_mean) ** 2 for operator in operators
    )
    ss_part_operator = replicate_count * sum(
        (part_means[(operator, part)] - operator_means[operator]) ** 2
        for operator in operators
        for part in parts_by_operator[operator]
    )
    ss_repeatability = sum(
        (measurement - part_means[(operator, part)]) ** 2
        for operator in operators
        for part in parts_by_operator[operator]
        for measurement in cells[(operator, part)]
    )
    ss_total = sum((record.measurement - grand_mean) ** 2 for record in normalized)
    df_operator = len(operators) - 1
    df_part_operator = len(operators) * (part_count - 1)
    df_repeatability = len(operators) * part_count * (replicate_count - 1)
    ms_operator = ss_operator / df_operator
    ms_part_operator = ss_part_operator / df_part_operator
    ms_repeatability = ss_repeatability / df_repeatability
    raw_variances = {
        "repeatability": ms_repeatability,
        "operator": (ms_operator - ms_part_operator) / (part_count * replicate_count),
        "part_to_part": (ms_part_operator - ms_repeatability) / replicate_count,
    }
    components = {name: max(value, 0.0) for name, value in raw_variances.items()}
    components["reproducibility"] = components["operator"]
    components["total_gage_rr"] = components["repeatability"] + components["reproducibility"]
    components["total_variation"] = components["total_gage_rr"] + components["part_to_part"]
    total_variance = components["total_variation"]
    if total_variance == 0.0:
        raise AnalysisInputError(
            "zero_total_variation",
            "Nested Gage R&R is undefined when all estimated variation is zero.",
            "records",
        )
    total_standard_deviation = math.sqrt(total_variance)
    variance_rows = []
    for name in (
        "repeatability",
        "operator",
        "reproducibility",
        "total_gage_rr",
        "part_to_part",
        "total_variation",
    ):
        variance = components[name]
        standard_deviation = math.sqrt(variance)
        variance_rows.append(
            {
                "source": name,
                "variance": variance,
                "standard_deviation": standard_deviation,
                "study_variation": multiplier * standard_deviation,
                "contribution_percent": variance / total_variance * 100.0,
                "study_variation_percent": standard_deviation / total_standard_deviation * 100.0,
            }
        )
    variance_rows[0]["variance_confidence_interval"] = _repeatability_variance_ci(
        components["repeatability"], df_repeatability
    )
    warnings = [
        f"Negative {name} variance estimate was truncated to zero."
        for name, value in raw_variances.items()
        if value < 0.0
    ]
    warnings.append(
        "F tests use unpooled balanced nested-ANOVA denominators; confidence intervals and mixed-effects estimation are not performed."
    )
    payload = {
        "records": [asdict(record) for record in normalized],
        "study_variation_multiplier": multiplier,
    }
    return ResultBundle(
        analysis_type="msa.gage_rr_nested",
        engine_version=ENGINE_VERSION,
        input_digest=input_digest(payload),
        parameters={
            "study_variation_multiplier": multiplier,
            "variance_estimation": "balanced_nested_anova_method_of_moments",
            "negative_variance_policy": "truncate_to_zero",
            "significance_level": 0.05,
        },
        tables={
            "study": {
                "measurement_count": len(normalized),
                "operator_count": len(operators),
                "parts_per_operator": part_count,
                "replicates_per_part": replicate_count,
                "grand_mean": grand_mean,
            },
            "anova": [
                _anova_f_row("operator", df_operator, ss_operator, ms_operator, denominator_source="part_operator", denominator_degrees_of_freedom=df_part_operator, denominator_mean_square=ms_part_operator),
                _anova_f_row("part_operator", df_part_operator, ss_part_operator, ms_part_operator, denominator_source="repeatability", denominator_degrees_of_freedom=df_repeatability, denominator_mean_square=ms_repeatability),
                _anova_f_row("repeatability", df_repeatability, ss_repeatability, ms_repeatability),
                _anova_f_row("total", len(normalized) - 1, ss_total, None),
            ],
            "variance_components": variance_rows,
        },
        plots={
            "measurement_variation": {
                "records": [asdict(record) for record in normalized],
                "operator_means": operator_means,
                "part_means": {f"{operator}:{part}": mean for (operator, part), mean in part_means.items()},
            }
        },
        diagnostics={
            "balanced": True,
            "nested": True,
            "raw_variance_estimates": raw_variances,
            "anova_decomposition_error": ss_total - ss_operator - ss_part_operator - ss_repeatability,
            "negative_variance_policy": "truncate_to_zero",
        },
        assumptions=(
            "Each part belongs to one operator and cannot be measured by every operator.",
            "Parts are representative within each operator and the nested design is balanced.",
            "Residuals are independent, approximately normal, and have constant variance.",
        ),
        warnings=tuple(warnings),
        provenance=(NESTED_GAGE_SOURCE, NIST_VARIANCE_COMPONENTS_SOURCE),
    )
