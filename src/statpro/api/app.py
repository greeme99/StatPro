"""FastAPI adapter over the StatPro statistical core and document seam."""

from __future__ import annotations

import base64
import binascii
import json
import re
from dataclasses import replace
from collections.abc import Mapping
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit

from fastapi import FastAPI, Header, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr, StrictInt

from statpro.analyses.capability import nonnormal_process_capability, normal_process_capability
from statpro.analyses.doe import (
    FactorDefinition,
    GeneratorDefinition,
    ResponseObjective,
    analyze_automatic_fractional_factorial_2level,
    analyze_box_behnken,
    analyze_central_composite,
    analyze_fractional_factorial_2level,
    analyze_full_factorial_2level,
    analyze_plackett_burman,
    automatic_fractional_factorial_2level,
    box_behnken_design,
    central_composite_design,
    explore_box_behnken_surface,
    explore_central_composite_surface,
    fractional_factorial_2level,
    full_factorial_2level,
    optimize_full_factorial_desirability,
    optimize_response_surface_desirability,
    plackett_burman_design,
    split_plot_factorial_2level,
)
from statpro.analyses.msa import (
    AttributeAssessmentRecord,
    BiasLinearityRecord,
    MeasurementRecord,
    attribute_agreement,
    gage_bias_linearity,
    gage_rr_crossed,
    gage_rr_crossed_reml,
    gage_rr_nested,
)
from statpro.analyses.normality import jarque_bera_normality
from statpro.analyses.descriptive import descriptive_statistics
from statpro.analyses.power import one_sample_proportion_sample_size, one_way_anova_sample_size, paired_mean_sample_size, two_sample_mean_sample_size, two_sample_proportion_sample_size
from statpro.analyses.proportion import one_sample_proportion_test
from statpro.analyses.proportion import two_sample_proportion_test
from statpro.analyses.hypothesis import independent_tost_equivalence, independent_welch_t_test, mann_whitney_u_test
from statpro.analyses.hypothesis import one_sample_t_test
from statpro.analyses.hypothesis import paired_t_test, wilcoxon_signed_rank_test
from statpro.analyses.hypothesis import chi_square_independence, kruskal_wallis_test, one_way_anova
from statpro.analyses.regression import best_subsets_ols, categorical_ols, interaction_ols, linear_ols, logistic_regression, negative_binomial_regression, poisson_regression, polynomial_ols, regularized_linear_regression, stepwise_ols, validate_ols
from statpro.analyses.spc import (
    c_chart,
    cusum_chart,
    ewma_chart,
    g_chart,
    individuals_moving_range,
    laney_p_prime,
    laney_u_prime,
    np_chart,
    p_chart,
    t_chart,
    u_chart,
    xbar_r,
    xbar_s,
)
from statpro.application.approval import (
    ApprovalAuthenticationError,
    ApprovalAuthorizationError,
    ApprovalConfigurationError,
    LocalApprovalAuthenticator,
)
from statpro.application.audit_ledger import ApiAuditLedger, digest_request_body
from statpro.application.copilot import (
    CopilotProvider,
    RuleFirstCopilotProvider,
    build_default_copilot_provider,
    copilot_runtime_status,
)
from statpro.application.copilot_rules import COPILOT_RULE_CATALOG
from statpro.application.documents import (
    AtomicJsonDocumentRepository,
    DocumentConflictError,
    DocumentNotFoundError,
    DocumentRepository,
    DocumentStoreError,
    InvalidDocumentKeyError,
    StoredDocument,
)
from statpro.application.dmaic_reports import build_dmaic_report, render_dmaic_report_docx
from statpro.application.enterprise_identity import (
    EnterpriseApprovalAuthenticator,
    QUALITY_EDIT_PERMISSION,
    QUALITY_EXPORT_PERMISSION,
    QUALITY_EXTERNAL_IMPORT_PERMISSION,
    QUALITY_VIEW_PERMISSION,
)
from statpro.application.fmea_reports import project_fmea_review_report
from statpro.application.reports import (
    build_doe_report,
    build_msa_report,
    export_doe_report_zip,
    render_doe_report_html,
    render_doe_report_figures,
    render_doe_report_pdf,
    render_doe_report_xlsx,
)
from statpro.defect_analysis import (
    DefectAnalysisInputError,
    DefectAnalysisSnapshot,
    DefectCategory,
    DefectSource,
    create_defect_analysis,
    revise_defect_analysis,
    summarize_defect_analysis,
)
from statpro.dmaic import (
    CostBenefitItem,
    DmaicCharter,
    DmaicCostBenefitAnalysis,
    DmaicControlHandoff,
    DmaicImplementationPlan,
    DmaicInputError,
    DmaicMeasurementPlan,
    DmaicPilotPlan,
    DmaicProblemDefinition,
    DmaicProject,
    DmaicRootCauseAnalysis,
    DmaicSipocMap,
    DmaicSolutionSelection,
    DmaicStakeholderAssessment,
    DmaicVoiceOfCustomerStudy,
    create_project,
    save_charter,
    save_cost_benefit_analysis,
    save_control_handoff,
    save_implementation_plan,
    save_measurement_plan,
    save_pilot_plan,
    save_problem_definition,
    save_root_cause_analysis,
    save_sipoc,
    save_solution_selection,
    save_stakeholder_assessment,
    save_voice_of_customer,
)
from statpro.domain.data import (
    DatasetSnapshot,
    DataType,
    WorksheetSnapshot,
    add_derived_numeric_column,
    create_worksheet,
    filter_worksheet_rows,
    import_csv_bytes,
    inner_join_worksheet,
    import_parquet_bytes,
    import_sqlite_bytes,
    import_xlsx_bytes,
    replace_worksheet_cell,
    rename_worksheet_column,
    select_worksheet_columns,
    sort_worksheet_rows,
)
from statpro.domain.errors import AnalysisInputError, DomainInputError
from statpro.domain.identity import input_digest
from statpro.domain.models import ResultBundle
from statpro.domain.schema import result_bundle_schema
from statpro.application.external_sql import PostgreSqlProfile, WindowsCredentialManager, import_approved_postgres_table
from statpro.fmea import (
    ActionPriorityEntry,
    ActionPriorityPolicy,
    AnalysisEvidenceRef,
    ApprovalSignature,
    CharacteristicType,
    ControlPlanPhase,
    FmeaInputError,
    FmeaStudySnapshot,
    RiskRatings,
    StudyType,
    add_control_plan_item,
    add_failure_analysis,
    add_process_characteristic,
    add_process_step,
    add_recommended_action,
    approve_study,
    attach_action_priority_policy,
    build_study_report,
    complete_action,
    create_fmea_study,
    link_control_plan_analysis_evidence,
    submit_for_review,
)
from statpro.quality_dashboard import create_quality_metric_snapshot
from statpro.quality_tools import (
    CheckSheetSnapshot,
    FishboneSnapshot,
    add_check_sheet_record,
    add_fishbone_cause,
    create_check_sheet,
    create_fishbone,
    pareto_analysis,
    summarize_check_sheet,
)
from statpro.version import ENGINE_VERSION


_LOOPBACK_HOSTS = frozenset({"127.0.0.1", "::1", "localhost"})


def _is_loopback_authority(value: str) -> bool:
    """Accept only a loopback host with an optional HTTP port."""

    authority = value.strip().casefold()
    if authority.startswith("["):
        host = authority[1:].partition("]")[0]
    elif authority.count(":") == 1:
        host = authority.rsplit(":", 1)[0]
    else:
        host = authority
    return host in _LOOPBACK_HOSTS


def _is_loopback_origin(value: str) -> bool:
    parsed = urlsplit(value)
    return parsed.scheme in {"http", "https"} and _is_loopback_authority(parsed.netloc)


def _required_api_permission(method: str, path: str) -> str:
    """Map an HTTP operation to the smallest shared quality permission."""

    if path in {"/v1/audit-ledger/verify", "/v1/audit-ledger/export"}:
        return "identity.audit"
    if path.startswith("/v1/external-sql/"):
        return QUALITY_EXTERNAL_IMPORT_PERMISSION
    if path.endswith("/export") or path.endswith("/export.xlsx") or path.endswith("/export.docx"):
        return QUALITY_EXPORT_PERMISSION
    if method in {"POST", "PUT", "PATCH", "DELETE"}:
        return QUALITY_EDIT_PERMISSION
    return QUALITY_VIEW_PERMISSION


def _secure_api_response(response: Response, path: str) -> Response:
    """Prevent browsers from retaining or embedding local quality API data."""

    if path.startswith("/v1/"):
        response.headers.setdefault("Cache-Control", "no-store")
        response.headers.setdefault("Pragma", "no-cache")
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response

ANALYSIS_RUNS = "analysis-runs"
DATASETS = "datasets"
WORKSHEETS = "worksheets"
FMEA_STUDIES = "fmea-studies"
FMEA_AP_POLICIES = "fmea-action-priority-policies"
DMAIC_PROJECTS = "dmaic-projects"
DMAIC_CHARTERS = "dmaic-charters"
DMAIC_VOICE_OF_CUSTOMER_STUDIES = "dmaic-voice-of-customer-studies"
DMAIC_SIPOC_MAPS = "dmaic-sipoc-maps"
DMAIC_STAKEHOLDER_ASSESSMENTS = "dmaic-stakeholder-assessments"
DMAIC_PROBLEM_DEFINITIONS = "dmaic-problem-definitions"
DMAIC_MEASUREMENT_PLANS = "dmaic-measurement-plans"
DMAIC_ROOT_CAUSE_ANALYSES = "dmaic-root-cause-analyses"
DMAIC_SOLUTION_SELECTIONS = "dmaic-solution-selections"
DMAIC_PILOT_PLANS = "dmaic-pilot-plans"
DMAIC_COST_BENEFIT_ANALYSES = "dmaic-cost-benefit-analyses"
DMAIC_IMPLEMENTATION_PLANS = "dmaic-implementation-plans"
DMAIC_CONTROL_HANDOFFS = "dmaic-control-handoffs"
SPC_CHECK_SHEETS = "spc-check-sheets"
SPC_FISHBONE_DIAGRAMS = "spc-fishbone-diagrams"
QUALITY_METRICS = "quality-metrics"
DEFECT_ANALYSES = "defect-analyses"
COPILOT_USER_RULES = "copilot-user-rules"
RunId = Annotated[str, Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")]


class ApiModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ImportExternalPostgresWorksheetRequest(ApiModel):
    profile_id: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
    worksheet_name: str = Field(min_length=1, max_length=255)
    type_hints: dict[str, DataType] = Field(default_factory=dict)
    missing_tokens: list[str] = Field(default_factory=lambda: [""], max_length=100)


class CopilotGuidanceRequest(ApiModel):
    question: str = Field(min_length=1, max_length=2000)
    pathname: str = Field(min_length=1, max_length=500)
    workspace: str = Field(min_length=1, max_length=200)
    evidence_context: str | None = Field(default=None, max_length=2000)
    model_preference: Literal["auto", "rulebase", "codex"] = "auto"


class CopilotSourceResponse(ApiModel):
    title: str
    reference: str
    evidence_kind: str


class CopilotActionResponse(ApiModel):
    label: str
    href: str


class CopilotFallbackStepResponse(ApiModel):
    stage: str
    status: Literal["answered", "unmatched", "failed", "unavailable", "skipped"]
    detail: str


class CopilotGuidanceResponse(ApiModel):
    answer: str
    provider: str
    sources: list[CopilotSourceResponse]
    limitations: list[str]
    action: CopilotActionResponse | None = None
    guidance_mode: Literal["rulebase", "llm_fallback", "manual_guidance", "unmatched"]
    rule_id: str | None = None
    recommended_tool: str | None = None
    menu_path: list[str]
    checklist: list[str]
    workflow_steps: list[str]
    fallback_steps: list[CopilotFallbackStepResponse]


class CopilotRuleResponse(ApiModel):
    rule_id: str
    domain: str
    situation: str
    recommended_tool: str
    menu_path: list[str]
    action: CopilotActionResponse
    checklist: list[str]
    workflow_steps: list[str]
    source_reference: str
    keywords: list[str] = []


class CopilotUserRuleRequest(ApiModel):
    rule_id: RunId
    domain: str = Field(min_length=1, max_length=80)
    situation: str = Field(min_length=1, max_length=500)
    answer: str | None = Field(default=None, min_length=1, max_length=2000)
    keywords: list[str] = Field(min_length=1, max_length=12)
    recommended_tool: str = Field(min_length=1, max_length=120)
    menu_path: list[str] = Field(min_length=1, max_length=8)
    checklist: list[str] = Field(min_length=1, max_length=12)
    workflow_steps: list[str] = Field(min_length=1, max_length=12)
    source_reference: str = Field(min_length=1, max_length=200)


class ImrRunRequest(ApiModel):
    run_id: RunId
    values: list[float]
    target: float | None = None
    sigma: float | None = None
    stage: Literal["phase_1", "phase_2"] = "phase_1"
    rules: Literal["basic", "western_electric", "nelson"] = "western_electric"


class XbarRRunRequest(ApiModel):
    run_id: RunId
    subgroups: list[list[float]]
    rules: Literal["basic", "nelson"] = "basic"


class EwmaRunRequest(ApiModel):
    run_id: RunId
    values: list[float]
    target: float | None = None
    sigma: float | None = None
    stage: Literal["phase_1", "phase_2"] = "phase_1"
    weight: float = 0.2
    limit_width: float = 3.0


class CusumRunRequest(ApiModel):
    run_id: RunId
    values: list[float]
    target: float | None = None
    sigma: float | None = None
    stage: Literal["phase_1", "phase_2"] = "phase_1"
    reference_value: float = 0.5
    decision_interval: float = 4.0
    fir_head_start: float = 0.0
    reset_after_signal: bool = False


class AttributeChartRunRequest(ApiModel):
    run_id: RunId
    nonconforming: list[StrictInt]
    sample_sizes: list[StrictInt]


class CChartRunRequest(ApiModel):
    run_id: RunId
    defects: list[StrictInt]
    inspection_units: list[float] | None = None


class UChartRunRequest(ApiModel):
    run_id: RunId
    defects: list[StrictInt]
    inspection_units: list[float]


class GChartRunRequest(ApiModel):
    run_id: RunId
    opportunities_between_events: list[StrictInt]
    alpha: float = Field(default=0.005, gt=0.0, lt=0.5)
    baseline_mean_interval: float | None = Field(default=None, ge=0.0)


class TChartRunRequest(ApiModel):
    run_id: RunId
    time_between_events: list[float]
    alpha: float = Field(default=0.005, gt=0.0, lt=0.5)
    baseline_mean_interval: float | None = Field(default=None, gt=0.0)


class WorksheetColumnSourceRequest(ApiModel):
    worksheet_id: RunId
    worksheet_digest: str = Field(pattern=r"^[0-9a-f]{64}$")
    worksheet_revision: int = Field(ge=1)
    column_name: str = Field(min_length=1, max_length=255)


class CapabilityRunRequest(ApiModel):
    run_id: RunId
    values: list[float] | None = None
    lsl: float | None = None
    usl: float | None = None
    target: float | None = None
    worksheet_source: WorksheetColumnSourceRequest | None = None


class JarqueBeraNormalityRunRequest(ApiModel):
    run_id: RunId
    values: list[float] = Field(min_length=3)
    alpha: float = Field(default=0.05, gt=0.0, lt=1.0)


class DescriptiveStatisticsRunRequest(ApiModel):
    run_id: RunId
    values: list[float] = Field(min_length=2)
    variable_name: str = Field(default="Measurement", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)

class TwoSamplePowerRunRequest(ApiModel):
    run_id: RunId
    difference: float = Field(gt=0)
    standard_deviation: float = Field(gt=0)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)
    target_power: float = Field(default=0.8, gt=0.5, lt=0.999)


class TwoSampleProportionPowerRunRequest(ApiModel):
    run_id: RunId
    proportion_a: float = Field(ge=0.0, le=1.0)
    proportion_b: float = Field(ge=0.0, le=1.0)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)
    target_power: float = Field(default=0.8, gt=0.5, lt=0.999)


class OneSampleProportionPowerRunRequest(ApiModel):
    run_id: RunId
    null_proportion: float = Field(gt=0.0, lt=1.0)
    expected_proportion: float = Field(gt=0.0, lt=1.0)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)
    target_power: float = Field(default=0.8, gt=0.5, lt=0.999)


class PairedMeanPowerRunRequest(ApiModel):
    run_id: RunId
    difference: float = Field(gt=0)
    difference_standard_deviation: float = Field(gt=0)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)
    target_power: float = Field(default=0.8, gt=0.5, lt=0.999)


class OneWayAnovaPowerRunRequest(ApiModel):
    run_id: RunId
    group_count: int = Field(ge=3, le=100)
    effect_size: float = Field(gt=0, le=10)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)
    target_power: float = Field(default=0.8, gt=0.5, lt=0.999)

class OneSampleTRunRequest(ApiModel):
    run_id: RunId
    values: list[float] = Field(min_length=2)
    target: float
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)
    variable_name: str = Field(default="Measurement", min_length=1, max_length=255)

class OneSampleProportionRunRequest(ApiModel):
    run_id: RunId
    defects: int = Field(ge=0)
    opportunities: int = Field(gt=0)
    target: float = Field(gt=0, lt=1)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)

class TwoSampleProportionRunRequest(ApiModel):
    run_id: RunId
    defects_a: int = Field(ge=0)
    opportunities_a: int = Field(gt=0)
    defects_b: int = Field(ge=0)
    opportunities_b: int = Field(gt=0)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class MannWhitneyRunRequest(ApiModel):
    run_id: RunId
    group_a: list[float] = Field(min_length=2)
    group_b: list[float] = Field(min_length=2)
    group_a_name: str = Field(default="Group A", min_length=1, max_length=255)
    group_b_name: str = Field(default="Group B", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class LinearOlsRunRequest(ApiModel):
    run_id: RunId
    response: list[float] = Field(min_length=3)
    predictors: dict[str, list[float]] = Field(min_length=1, max_length=20)
    response_name: str = Field(default="Response", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class LinearOlsPredictionRunRequest(LinearOlsRunRequest):
    prediction_points: list[dict[str, float]] | None = Field(default=None, max_length=20)


class PolynomialOlsRunRequest(LinearOlsRunRequest):
    degree: StrictInt = Field(default=2, ge=2, le=3)


class InteractionOlsRunRequest(LinearOlsRunRequest):
    predictors: dict[str, list[float]] = Field(min_length=2, max_length=5)


class StepwiseOlsRunRequest(LinearOlsRunRequest):
    interaction_terms: bool = False
    method: str = "stepwise"
    criterion: str = "aicc"
    alpha_enter: float = Field(default=0.05, ge=0.001, le=0.5)
    alpha_remove: float = Field(default=0.10, ge=0.001, le=0.5)


class OlsValidationRunRequest(LinearOlsRunRequest):
    method: str = "k_fold"
    folds: StrictInt = Field(default=5, ge=2, le=20)
    holdout_fraction: float = Field(default=0.2, ge=0.1, le=0.5)


class BestSubsetsOlsRunRequest(LinearOlsRunRequest):
    predictors: dict[str, list[float]] = Field(min_length=1, max_length=15)
    top_models_per_size: StrictInt = Field(default=1, ge=1, le=10)


class RegularizedLinearRunRequest(LinearOlsRunRequest):
    method: Literal["ridge", "lasso", "elastic_net"] = "elastic_net"
    folds: StrictInt = Field(default=5, ge=2, le=10)


class PoissonRegressionRunRequest(LinearOlsRunRequest):
    response_name: str = Field(default="Count", min_length=1, max_length=255)


class NegativeBinomialRegressionRunRequest(PoissonRegressionRunRequest):
    pass


class CategoricalOlsRunRequest(ApiModel):
    run_id: RunId
    response: list[float] = Field(min_length=3)
    predictors: dict[str, list[str]] = Field(min_length=1, max_length=20)
    reference_levels: dict[str, str] = Field(min_length=1, max_length=20)
    response_name: str = Field(default="Response", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class LogisticRegressionRunRequest(ApiModel):
    run_id: RunId
    response: list[int] = Field(min_length=4)
    predictors: dict[str, list[float]] = Field(min_length=1, max_length=20)
    response_name: str = Field(default="Outcome", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class IndependentWelchTRunRequest(ApiModel):
    run_id: RunId
    group_a: list[float] = Field(min_length=2)
    group_b: list[float] = Field(min_length=2)
    group_a_name: str = Field(default="Group A", min_length=1, max_length=255)
    group_b_name: str = Field(default="Group B", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)

class IndependentTostRunRequest(IndependentWelchTRunRequest):
    lower_margin: float
    upper_margin: float

class PairedTRunRequest(ApiModel):
    run_id: RunId
    before: list[float] = Field(min_length=2)
    after: list[float] = Field(min_length=2)
    before_name: str = Field(default="Before", min_length=1, max_length=255)
    after_name: str = Field(default="After", min_length=1, max_length=255)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)

class WilcoxonSignedRankRunRequest(PairedTRunRequest):
    pass

class OneWayAnovaRunRequest(ApiModel):
    run_id: RunId
    groups: dict[str, list[float]] = Field(min_length=2)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)

class KruskalWallisRunRequest(OneWayAnovaRunRequest):
    pass


class ChiSquareIndependenceRunRequest(ApiModel):
    run_id: RunId
    rows: list[str] = Field(min_length=2)
    columns: list[str] = Field(min_length=2)
    counts: list[list[int]] = Field(min_length=2)
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class FactorRequest(ApiModel):
    name: str
    low: float
    high: float


class FullFactorialRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest]
    replicates: int = 1
    center_points: int = 0
    blocks: Literal[1, 2, 4, 8, 16] = 1
    randomize: bool = True
    seed: int = 0


class SplitPlotFactorialRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest] = Field(min_length=2, max_length=10)
    whole_plot_factors: list[str] = Field(min_length=1)
    covariates: dict[str, list[float]] = Field(default_factory=dict)
    randomize: bool = True
    seed: int = 0


class GeneratorRequest(ApiModel):
    factor: str
    terms: list[str] = Field(min_length=2)


class FractionalFactorialRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest]
    generators: list[GeneratorRequest] = Field(min_length=1, max_length=8)
    block_generators: list[list[str]] = Field(default_factory=list, max_length=4)
    replicates: int = 1
    foldover: bool = False
    foldover_factor: str | None = None
    randomize: bool = True
    seed: int = 0


class FractionalFactorialAnalysisRunRequest(FractionalFactorialRunRequest):
    responses: list[float]
    response_name: str = "Response"
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class AutomaticFractionalFactorialRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest] = Field(min_length=3, max_length=10)
    runs: StrictInt | None = Field(default=None, ge=4, le=512)
    minimum_resolution: StrictInt = Field(default=3, ge=3, le=10)
    block_generators: list[list[str]] = Field(default_factory=list, max_length=4)
    replicates: StrictInt = Field(default=1, ge=1)
    foldover: bool = False
    foldover_factor: str | None = None
    randomize: bool = True
    seed: int = 0


class AutomaticFractionalFactorialAnalysisRunRequest(
    AutomaticFractionalFactorialRunRequest
):
    responses: list[float]
    response_name: str = "Response"
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class PlackettBurmanRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest] = Field(min_length=2, max_length=47)
    runs: Literal[12, 20, 24, 28, 32, 36, 40, 44, 48] | None = None
    replicates: int = 1
    center_points: int = 0
    randomize: bool = True
    seed: int = 0


class PlackettBurmanAnalysisRunRequest(PlackettBurmanRunRequest):
    responses: list[float]
    response_name: str = "Response"
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class FullFactorialAnalysisRunRequest(FullFactorialRunRequest):
    responses: list[float]
    response_name: str = "Response"
    interaction_order: int = Field(default=2, ge=1)
    prediction_points: list[dict[str, float]] = Field(default_factory=list, max_length=100)
    optimization_goal: Literal["maximize", "minimize"] | None = None


class CentralCompositeRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest] = Field(min_length=2, max_length=6)
    design_type: Literal["rotatable", "face_centered"] = "rotatable"
    center_points: int = Field(default=5, ge=1)
    replicates: int = Field(default=1, ge=1)
    randomize: bool = True
    seed: int = 0


class BoxBehnkenRunRequest(ApiModel):
    run_id: RunId
    factors: list[FactorRequest] = Field(min_length=3, max_length=5)
    center_points: int | None = Field(default=None, ge=1)
    replicates: int = Field(default=1, ge=1)
    randomize: bool = True
    seed: int = 0


class BoxBehnkenAnalysisRunRequest(BoxBehnkenRunRequest):
    responses: list[float]
    response_name: str = "Response"
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class BoxBehnkenSurfaceRunRequest(BoxBehnkenAnalysisRunRequest):
    plot_factors: list[str] | None = Field(default=None, min_length=2, max_length=2)
    hold_values: dict[str, float] = Field(default_factory=dict)
    grid_size: int = Field(default=21, ge=5, le=51)
    contour_levels: int = Field(default=7, ge=1, le=12)


class CentralCompositeAnalysisRunRequest(CentralCompositeRunRequest):
    responses: list[float]
    response_name: str = "Response"
    alpha: float = Field(default=0.05, ge=0.001, le=0.5)


class CentralCompositeSurfaceRunRequest(CentralCompositeAnalysisRunRequest):
    plot_factors: list[str] | None = Field(default=None, min_length=2, max_length=2)
    hold_values: dict[str, float] = Field(default_factory=dict)
    grid_size: int = Field(default=21, ge=5, le=51)
    contour_levels: int = Field(default=7, ge=1, le=12)


class ResponseObjectiveRequest(ApiModel):
    name: str
    responses: list[float]
    goal: Literal["maximize", "minimize", "target"]
    target: float
    lower: float | None = None
    upper: float | None = None
    weight: float = 1.0
    importance: float = 1.0


class FactorConstraintRequest(ApiModel):
    lower: float
    upper: float


class FullFactorialOptimizerRunRequest(FullFactorialRunRequest):
    objectives: list[ResponseObjectiveRequest] = Field(min_length=1, max_length=10)
    interaction_order: int = Field(default=2, ge=1)
    factor_constraints: dict[str, FactorConstraintRequest] = Field(default_factory=dict)


class ResponseSurfaceOptimizerRunRequest(ApiModel):
    run_id: RunId
    design: Literal["box_behnken", "central_composite"]
    factors: list[FactorRequest] = Field(min_length=2, max_length=6)
    design_type: Literal["rotatable", "face_centered"] = "rotatable"
    center_points: int | None = Field(default=None, ge=1)
    replicates: int = Field(default=1, ge=1)
    randomize: bool = True
    seed: int = 0
    objectives: list[ResponseObjectiveRequest] = Field(min_length=1, max_length=10)
    factor_constraints: dict[str, FactorConstraintRequest] = Field(default_factory=dict)


class MeasurementRequest(ApiModel):
    part: str
    operator: str
    measurement: float


class GageRrRunRequest(ApiModel):
    run_id: RunId
    records: list[MeasurementRequest]
    study_variation_multiplier: float = 6.0


class GageRrCrossedRunRequest(GageRrRunRequest):
    tolerance: float | None = Field(default=None, gt=0)


class GageRrRemlRunRequest(GageRrRunRequest):
    confidence_level: float = Field(default=0.95, gt=0.0, lt=1.0)


class NestedGageRrRunRequest(ApiModel):
    run_id: RunId
    records: list[MeasurementRequest]
    study_variation_multiplier: float = 6.0


class AttributeAssessmentRequest(ApiModel):
    item: str
    appraiser: str
    trial: StrictInt
    rating: str
    standard: str


class AttributeAgreementRunRequest(ApiModel):
    run_id: RunId
    records: list[AttributeAssessmentRequest]


class BiasLinearityMeasurementRequest(ApiModel):
    reference: float
    measurement: float


class BiasLinearityRunRequest(ApiModel):
    run_id: RunId
    records: list[BiasLinearityMeasurementRequest]


class CreateQualityMetricRequest(ApiModel):
    metric_id: RunId
    name: str = Field(min_length=1, max_length=160)
    unit: str = Field(default="", max_length=32)
    run_id: RunId
    value_path: str = Field(min_length=3, max_length=256)
    refresh_cycle: str = Field(min_length=1, max_length=80)
    owner_ref: str = Field(min_length=1, max_length=128)
    lower_warning: float | None = None
    lower_critical: float | None = None
    upper_warning: float | None = None
    upper_critical: float | None = None


class DefectCategoryRequest(ApiModel):
    category: str = Field(min_length=1, max_length=160)
    defect_count: int = Field(ge=0)
    opportunity_count: int = Field(ge=1)
    unit_loss: float = Field(default=0.0, ge=0.0)
    severity: int = Field(default=1, ge=1, le=10)


class CreateDefectAnalysisRequest(ApiModel):
    analysis_id: RunId
    title: str = Field(min_length=1, max_length=200)
    process_name: str = Field(min_length=1, max_length=200)
    period: str = Field(min_length=1, max_length=80)
    owner_ref: str = Field(min_length=1, max_length=128)
    source_check_sheet_id: RunId | None = None
    categories: list[DefectCategoryRequest] = Field(min_length=1, max_length=200)


class ReviseDefectAnalysisRequest(CreateDefectAnalysisRequest):
    analysis_id: RunId | None = None
    expected_storage_version: int = Field(ge=1)


class StoredRunResponse(ApiModel):
    run_id: str
    storage_version: int
    etag: str
    result: dict[str, Any]


class DoeReportRunResponse(ApiModel):
    run_id: str
    storage_version: int
    etag: str


class DoeReportAnalysisResponse(ApiModel):
    analysis_type: str
    engine_version: str
    input_digest: str
    result_digest: str


class DoeReportTableResponse(ApiModel):
    name: str
    columns: list[str]
    row_count: int
    rows: list[dict[str, Any]]


class DoeAnalysisReportResponse(ApiModel):
    report_type: str
    run: DoeReportRunResponse
    analysis: DoeReportAnalysisResponse
    parameters: dict[str, Any]
    diagnostics: dict[str, Any]
    tables: list[DoeReportTableResponse]
    plots: dict[str, Any]
    figures: list[dict[str, str]]
    template: dict[str, Any]
    assumptions: list[str]
    warnings: list[str]
    provenance: list[dict[str, Any]]
    limitations: list[str]
    report_digest: str


class RiskRatingsRequest(ApiModel):
    severity: int = Field(ge=1, le=10)
    occurrence: int = Field(ge=1, le=10)
    detection: int = Field(ge=1, le=10)


class CreateFmeaStudyRequest(ApiModel):
    study_id: RunId
    name: str
    study_type: StudyType
    standard_version: str
    actor: str
    occurred_at: str


class AddFailureAnalysisRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    item_id: RunId
    structure_element: str
    function: str
    requirement: str
    failure_mode: str
    effect: str
    cause: str
    prevention_control: str
    detection_control: str
    ratings: RiskRatingsRequest
    process_step_id: RunId | None = None
    characteristic_ids: list[RunId] = Field(default_factory=list)
    actor: str
    occurred_at: str


class AddProcessStepRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    step_id: RunId
    sequence: StrictInt = Field(ge=1)
    name: str
    operation: str
    actor: str
    occurred_at: str


class AddProcessCharacteristicRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    characteristic_id: RunId
    process_step_id: RunId
    name: str
    characteristic_type: CharacteristicType
    specification: str
    special_classification: str | None = None
    actor: str
    occurred_at: str


class AddControlPlanItemRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    control_id: RunId
    phase: ControlPlanPhase
    characteristic_id: RunId
    failure_item_ids: list[RunId] = Field(min_length=1)
    measurement_method: str
    sample_size: StrictInt = Field(ge=1)
    frequency: str
    control_method: str
    reaction_plan: str
    reaction_owner: str
    actor: str
    occurred_at: str


class LinkControlPlanAnalysisEvidenceRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    run_id: RunId
    actor: str
    occurred_at: str


class ActionPriorityEntryRequest(ApiModel):
    severity: StrictInt = Field(ge=1, le=10)
    occurrence: StrictInt = Field(ge=1, le=10)
    detection: StrictInt = Field(ge=1, le=10)
    priority: str = Field(min_length=1, max_length=32)


class CreateActionPriorityPolicyRequest(ApiModel):
    policy_id: RunId
    standard_version: str = Field(min_length=1, max_length=128)
    entries: list[ActionPriorityEntryRequest] = Field(min_length=1, max_length=1000)


class AddRecommendedActionRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    action_id: RunId
    item_id: RunId
    description: str
    owner: str
    due_date: str
    actor: str
    occurred_at: str


class CompleteRecommendedActionRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    result: str
    evidence_refs: list[str] = Field(default_factory=list)
    revised_ratings: RiskRatingsRequest
    actor: str
    occurred_at: str


class FmeaTransitionRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    actor: str
    occurred_at: str


class ApproveFmeaStudyRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    user_id: RunId
    password: SecretStr = Field(min_length=1, max_length=1024)
    meaning: Literal["approval"] = "approval"


class EnterpriseApproveFmeaStudyRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    meaning: Literal["approval"] = "approval"


class AttachActionPriorityPolicyRequest(FmeaTransitionRequest):
    policy_key: RunId


class StoredFmeaStudyResponse(ApiModel):
    study_id: str
    storage_version: int
    etag: str
    study: dict[str, Any]


class CreateDmaicProjectRequest(ApiModel):
    project_id: RunId
    title: str
    owner_ref: str
    sponsor_ref: str | None = None
    champion_ref: str | None = None
    department: str | None = None
    start_date: str | None = None
    target_end_date: str | None = None


class SaveDmaicCharterRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    business_case: str
    problem_statement: str
    scope_in: list[str] = Field(min_length=1)
    scope_out: list[str] = Field(min_length=1)
    success_metrics: list[str] = Field(min_length=1)
    team_refs: list[str] = Field(min_length=1)
    budget: str | None = None
    milestones: list[str] = Field(min_length=1)
    risk_refs: list[str] = Field(min_length=1)
    assumptions_constraints: list[str] = Field(min_length=1)
    actor: str
    occurred_at: str


class SaveDmaicVoiceOfCustomerRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    collection_plan: str
    data_points: list[str] = Field(min_length=1)
    requirements: list[str] = Field(min_length=1)
    pain_points: list[str] = Field(min_length=1)
    opportunities: list[str] = Field(min_length=1)
    actions: list[str] = Field(min_length=1)
    recommendations: list[str] = Field(min_length=1)
    next_steps: list[str] = Field(min_length=1)
    actor: str
    occurred_at: str


class SaveDmaicSipocRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    process_start_boundary: str
    process_end_boundary: str
    suppliers: list[str] = Field(min_length=1)
    inputs: list[str] = Field(min_length=1)
    process_steps: list[str] = Field(min_length=1)
    outputs: list[str] = Field(min_length=1)
    customers: list[str] = Field(min_length=1)
    actor: str
    occurred_at: str


class DmaicStakeholderRequest(ApiModel):
    stakeholder_id: str
    name: str
    role: str
    department: str | None = None
    influence: int = Field(ge=1, le=5)
    interest: int = Field(ge=1, le=5)
    attitude: str
    communication: str
    concerns: list[str] = Field(default_factory=list)
    expectations: list[str] = Field(default_factory=list)


class SaveDmaicStakeholderAssessmentRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    stakeholders: list[DmaicStakeholderRequest] = Field(min_length=1)
    actor: str
    occurred_at: str


class SaveDmaicProblemDefinitionRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    problem_statement: str
    impact: str
    current_state: str
    target_state: str
    timeframe: str
    location_scope: str
    severity: Literal["low", "medium", "high"]
    urgency: Literal["low", "medium", "high"]
    objectives: list[str] = Field(min_length=1)
    actor: str
    occurred_at: str


class SaveDmaicMeasurementPlanRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    primary_metric: str
    baseline_value: float | None = None
    target_value: float | None = None
    data_source: str
    collection_method: str
    collection_frequency: str
    sampling_method: str
    population_size: int | None = Field(default=None, ge=1)
    sample_size: int | None = Field(default=None, ge=1)
    sampling_rationale: str | None = None
    measurement_instrument: str | None = None
    measurement_unit: str | None = None
    measurement_precision: str | None = None
    calibration_required: bool = False
    msa_required: bool = False
    analysis_run_ids: list[RunId] = Field(default_factory=list)
    actor: str
    occurred_at: str


class SaveDmaicRootCauseAnalysisRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    problem_statement: str
    method: Literal["fishbone_pareto", "five_whys", "data_analysis"]
    candidate_causes: list[str] = Field(min_length=1)
    verified_causes: list[str] = Field(min_length=1)
    next_actions: list[str] = Field(min_length=1)
    analysis_run_ids: list[RunId] = Field(default_factory=list)
    actor: str
    occurred_at: str
    why_chain: list[str] = Field(default_factory=list, max_length=5)


class SaveDmaicSolutionSelectionRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    problem_statement: str
    candidate_solutions: list[str] = Field(min_length=1)
    selected_solution: str
    decision_rationale: str
    validation_plan: str
    analysis_run_ids: list[RunId] = Field(default_factory=list)
    actor: str
    occurred_at: str


class SaveDmaicPilotPlanRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    pilot_type: Literal["before_after", "controlled_trial", "doe_confirmation"]
    scope: str
    study_design: str
    sample_plan: str
    duration: str
    success_metrics: list[str] = Field(min_length=1)
    stop_criteria: list[str] = Field(min_length=1)
    risk_responses: list[str] = Field(min_length=1)
    analysis_run_ids: list[RunId] = Field(default_factory=list)
    actor: str
    occurred_at: str


class DmaicCostBenefitItemRequest(ApiModel):
    name: str = Field(min_length=1)
    amount: float = Field(ge=0)
    recurrence: Literal["one_time", "monthly", "annual"]


class SaveDmaicCostBenefitAnalysisRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    currency: str = Field(pattern=r"^[A-Za-z]{3}$")
    analysis_months: int = Field(ge=1, le=600)
    costs: list[DmaicCostBenefitItemRequest] = Field(min_length=1)
    benefits: list[DmaicCostBenefitItemRequest] = Field(min_length=1)
    assumptions: list[str] = Field(min_length=1)
    actor: str
    occurred_at: str


class DmaicImplementationPhaseRequest(ApiModel):
    phase_id: RunId
    name: str = Field(min_length=1)
    owner_ref: str = Field(min_length=1)
    target_date: str | None = None
    completion_criteria: list[str] = Field(min_length=1)


class SaveDmaicImplementationPlanRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    strategy: str = Field(min_length=1)
    phases: list[DmaicImplementationPhaseRequest] = Field(min_length=1)
    communication_plan: str = Field(min_length=1)
    quality_plan: str = Field(min_length=1)
    training_plan: str = Field(min_length=1)
    completion_criteria: list[str] = Field(min_length=1)
    actor: str = Field(min_length=1)
    occurred_at: str = Field(min_length=1)


class DmaicReactionPlanRequest(ApiModel):
    trigger: str
    action: str
    owner_ref: str
    escalation_ref: str | None = None
    response_time: str


class SaveDmaicControlHandoffRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    monitoring_plan: str
    review_frequency: str
    effectiveness_criteria: list[str] = Field(min_length=1)
    reaction_plans: list[DmaicReactionPlanRequest] = Field(min_length=1)
    fmea_study_id: RunId
    fmea_control_ids: list[RunId] = Field(min_length=1)
    analysis_run_ids: list[RunId] = Field(min_length=1)
    actor: str
    occurred_at: str


class StoredDmaicProjectResponse(ApiModel):
    project_id: str
    storage_version: int
    etag: str
    project: dict[str, Any]


class StoredDmaicCharterResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    charter: dict[str, Any]


class StoredDmaicVoiceOfCustomerResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    study: dict[str, Any]


class StoredDmaicSipocResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    sipoc: dict[str, Any]


class StoredDmaicStakeholderAssessmentResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    assessment: dict[str, Any]


class StoredDmaicProblemDefinitionResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    problem_definition: dict[str, Any]


class StoredDmaicMeasurementPlanResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    measurement_plan: dict[str, Any]


class StoredDmaicRootCauseAnalysisResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    root_cause_analysis: dict[str, Any]


class StoredDmaicSolutionSelectionResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    solution_selection: dict[str, Any]


class StoredDmaicPilotPlanResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    pilot_plan: dict[str, Any]


class StoredDmaicCostBenefitAnalysisResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    cost_benefit_analysis: dict[str, Any]


class StoredDmaicImplementationPlanResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    implementation_plan: dict[str, Any]


class StoredDmaicControlHandoffResponse(ApiModel):
    document_id: str
    storage_version: int
    etag: str
    control_handoff: dict[str, Any]


class StoredActionPriorityPolicyResponse(ApiModel):
    policy_key: str
    storage_version: int
    etag: str
    policy: dict[str, Any]


class ImportCsvWorksheetRequest(ApiModel):
    file_name: str = Field(min_length=1, max_length=255)
    worksheet_name: str = Field(min_length=1, max_length=255)
    content_base64: str = Field(min_length=1, max_length=28_000_000)
    type_hints: dict[str, DataType] = Field(default_factory=dict)
    missing_tokens: list[str] = Field(default_factory=lambda: [""])


class ImportXlsxWorksheetRequest(ImportCsvWorksheetRequest):
    sheet_name: str | None = Field(default=None, min_length=1, max_length=255)


class ImportParquetWorksheetRequest(ApiModel):
    file_name: str = Field(min_length=1, max_length=255)
    worksheet_name: str = Field(min_length=1, max_length=255)
    content_base64: str = Field(min_length=1, max_length=28_000_000)
    type_hints: dict[str, DataType] = Field(default_factory=dict)


class ImportSqliteWorksheetRequest(ApiModel):
    file_name: str = Field(min_length=1, max_length=255)
    worksheet_name: str = Field(min_length=1, max_length=255)
    content_base64: str = Field(min_length=1, max_length=28_000_000)
    table_name: str = Field(min_length=1, max_length=255)
    type_hints: dict[str, DataType] = Field(default_factory=dict)


class ReplaceWorksheetCellRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    row_index: int = Field(ge=0)
    column_name: str = Field(min_length=1)
    value: str | float | bool | None


class FilterWorksheetRowsRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    column_name: str = Field(min_length=1)
    operator: Literal[
        "equals", "not_equals", "greater_than", "greater_or_equal", "less_than", "less_or_equal", "contains", "is_missing", "is_not_missing"
    ]
    value: str | float | bool | None = None


class SortWorksheetRowsRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    column_name: str = Field(min_length=1)
    descending: bool = False


class SelectWorksheetColumnsRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    column_names: list[str] = Field(min_length=1, max_length=16_384)


class RenameWorksheetColumnRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    column_name: str = Field(min_length=1)
    new_column_name: str = Field(min_length=1, max_length=255)


class AddDerivedNumericColumnRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    column_name: str = Field(min_length=1, max_length=255)
    source_column: str = Field(min_length=1)
    operation: Literal["copy", "add", "subtract", "multiply", "divide"]
    operand_column: str | None = Field(default=None, min_length=1)
    operand_constant: float | None = None


class InnerJoinWorksheetRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    right_worksheet_id: RunId
    left_column: str = Field(min_length=1)
    right_column: str = Field(min_length=1)


class StoredWorksheetResponse(ApiModel):
    worksheet_id: str
    storage_version: int
    etag: str
    worksheet: dict[str, Any]
    dataset: dict[str, Any] | None = None


class CreateCheckSheetRequest(ApiModel):
    sheet_id: RunId
    title: str = Field(min_length=1)
    process_name: str = Field(min_length=1)
    category_label: str = Field(min_length=1)


class AddCheckSheetRecordRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    record_id: RunId
    category: str = Field(min_length=1)
    count: int = Field(ge=1)
    observed_at: str | None = None
    location: str | None = None
    shift: str | None = None
    lot: str | None = None
    note: str | None = None


class StoredCheckSheetResponse(ApiModel):
    sheet_id: str
    storage_version: int
    etag: str
    sheet: dict[str, Any]
    summary: dict[str, Any]


class ParetoItemRequest(ApiModel):
    category: str = Field(min_length=1)
    value: float = Field(ge=0.0)


class ParetoRunRequest(ApiModel):
    run_id: RunId
    subject: str = Field(default="품질 문제", min_length=1)
    metric_kind: Literal["frequency", "cost", "loss"] = "frequency"
    threshold_percentage: float = Field(default=80.0, gt=0.0, le=100.0)
    items: list[ParetoItemRequest] = Field(min_length=1)
    source_sheet_id: RunId | None = None
    source_snapshot_digest: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


class FishboneCategoryRequest(ApiModel):
    category_id: RunId
    name: str = Field(min_length=1, max_length=80)


class CreateFishboneRequest(ApiModel):
    diagram_id: RunId
    title: str = Field(min_length=1, max_length=200)
    process_name: str = Field(min_length=1, max_length=200)
    problem_statement: str = Field(min_length=1, max_length=1000)
    categories: list[FishboneCategoryRequest] = Field(min_length=2, max_length=12)


class AddFishboneCauseRequest(ApiModel):
    expected_storage_version: int = Field(ge=1)
    category_id: RunId
    cause_id: RunId
    text: str = Field(min_length=1, max_length=500)
    evidence_refs: list[str] = Field(default_factory=list, max_length=50)
    selected_for_verification: bool = False


class StoredFishboneResponse(ApiModel):
    diagram_id: str
    storage_version: int
    etag: str
    diagram: dict[str, Any]


def _response(stored: StoredDocument) -> StoredRunResponse:
    return StoredRunResponse(
        run_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        result=stored.document["result"],
    )


def _fmea_response(stored: StoredDocument) -> StoredFmeaStudyResponse:
    study = _deserialize_fmea_study(stored)
    return StoredFmeaStudyResponse(
        study_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        study=study.to_dict(),
    )


def _deserialize_action_priority_policy(stored: StoredDocument) -> ActionPriorityPolicy:
    try:
        return ActionPriorityPolicy.from_dict(stored.document["policy"])
    except (KeyError, TypeError, ValueError, FmeaInputError) as error:
        raise DocumentStoreError(
            f"Stored Action Priority policy {stored.key} does not match its owned format."
        ) from error


def _action_priority_policy_response(
    stored: StoredDocument,
) -> StoredActionPriorityPolicyResponse:
    policy = _deserialize_action_priority_policy(stored)
    return StoredActionPriorityPolicyResponse(
        policy_key=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        policy=policy.to_dict(),
    )


def _load_action_priority_policy(
    repository: DocumentRepository, policy_key: str
) -> tuple[StoredDocument, ActionPriorityPolicy]:
    stored = repository.load(FMEA_AP_POLICIES, policy_key)
    policy = _deserialize_action_priority_policy(stored)
    if policy.policy_key != stored.key:
        raise DocumentStoreError(
            f"Stored Action Priority policy {stored.key} has a mismatched identity."
        )
    return stored, policy


def _load_attached_action_priority_policy(
    repository: DocumentRepository, study: FmeaStudySnapshot
) -> ActionPriorityPolicy | None:
    if study.action_priority_policy_digest is None:
        if (
            study.action_priority_policy_id is not None
            or study.action_priority_policy_key is not None
        ):
            raise DocumentStoreError(
                "FMEA Study has an incomplete Action Priority policy identity."
            )
        return None
    if study.action_priority_policy_key is None:
        raise DocumentStoreError(
            "Attached Action Priority policy has no lookup key; reattach an imported policy."
        )
    _stored, policy = _load_action_priority_policy(
        repository, study.action_priority_policy_key
    )
    if (
        policy.policy_id != study.action_priority_policy_id
        or policy.digest != study.action_priority_policy_digest
    ):
        raise DocumentStoreError(
            "Attached Action Priority policy identity does not match the FMEA Study."
        )
    return policy


def _deserialize_fmea_study(stored: StoredDocument) -> FmeaStudySnapshot:
    try:
        return FmeaStudySnapshot.from_dict(stored.document["study"])
    except (KeyError, TypeError, ValueError) as error:
        raise DocumentStoreError(
            f"Stored FMEA study {stored.key} does not match its owned format."
        ) from error


def _load_fmea_study(repository: DocumentRepository, study_id: str) -> tuple[StoredDocument, FmeaStudySnapshot]:
    stored = repository.load(FMEA_STUDIES, study_id)
    study = _deserialize_fmea_study(stored)
    return stored, study


def _save_fmea_study(
    repository: DocumentRepository,
    study: FmeaStudySnapshot,
    *,
    expected_version: int,
) -> StoredDocument:
    return repository.save(
        FMEA_STUDIES,
        study.study_id,
        {"kind": "fmea_study", "study_id": study.study_id, "study": study.to_dict()},
        expected_version=expected_version,
    )


def _deserialize_dmaic_project(stored: StoredDocument) -> DmaicProject:
    try:
        return DmaicProject.from_dict(stored.document["project"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC project {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_charter(stored: StoredDocument) -> DmaicCharter:
    try:
        return DmaicCharter.from_dict(stored.document["charter"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC charter {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_voice_of_customer(
    stored: StoredDocument,
) -> DmaicVoiceOfCustomerStudy:
    try:
        return DmaicVoiceOfCustomerStudy.from_dict(stored.document["study"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC Voice of Customer study {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_sipoc(stored: StoredDocument) -> DmaicSipocMap:
    try:
        return DmaicSipocMap.from_dict(stored.document["sipoc"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC SIPOC map {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_stakeholder_assessment(
    stored: StoredDocument,
) -> DmaicStakeholderAssessment:
    try:
        return DmaicStakeholderAssessment.from_dict(stored.document["assessment"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC stakeholder assessment {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_problem_definition(
    stored: StoredDocument,
) -> DmaicProblemDefinition:
    try:
        return DmaicProblemDefinition.from_dict(stored.document["problem_definition"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC problem definition {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_measurement_plan(stored: StoredDocument) -> DmaicMeasurementPlan:
    try:
        return DmaicMeasurementPlan.from_dict(stored.document["measurement_plan"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC measurement plan {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_root_cause_analysis(stored: StoredDocument) -> DmaicRootCauseAnalysis:
    try:
        return DmaicRootCauseAnalysis.from_dict(stored.document["root_cause_analysis"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC root cause analysis {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_solution_selection(stored: StoredDocument) -> DmaicSolutionSelection:
    try:
        return DmaicSolutionSelection.from_dict(stored.document["solution_selection"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC solution selection {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_pilot_plan(stored: StoredDocument) -> DmaicPilotPlan:
    try:
        return DmaicPilotPlan.from_dict(stored.document["pilot_plan"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC pilot plan {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_cost_benefit_analysis(
    stored: StoredDocument,
) -> DmaicCostBenefitAnalysis:
    try:
        return DmaicCostBenefitAnalysis.from_dict(stored.document["cost_benefit_analysis"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC cost-benefit analysis {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_implementation_plan(stored: StoredDocument) -> DmaicImplementationPlan:
    try:
        return DmaicImplementationPlan.from_dict(stored.document["implementation_plan"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC implementation plan {stored.key} does not match its owned format."
        ) from error


def _deserialize_dmaic_control_handoff(stored: StoredDocument) -> DmaicControlHandoff:
    try:
        return DmaicControlHandoff.from_dict(stored.document["control_handoff"])
    except (KeyError, TypeError, ValueError, DmaicInputError) as error:
        raise DocumentStoreError(
            f"Stored DMAIC control handoff {stored.key} does not match its owned format."
        ) from error


def _dmaic_project_response(stored: StoredDocument) -> StoredDmaicProjectResponse:
    project = _deserialize_dmaic_project(stored)
    return StoredDmaicProjectResponse(
        project_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        project=project.to_dict(),
    )


def _dmaic_charter_response(stored: StoredDocument) -> StoredDmaicCharterResponse:
    charter = _deserialize_dmaic_charter(stored)
    return StoredDmaicCharterResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        charter=charter.to_dict(),
    )


def _dmaic_voice_of_customer_response(
    stored: StoredDocument,
) -> StoredDmaicVoiceOfCustomerResponse:
    study = _deserialize_dmaic_voice_of_customer(stored)
    return StoredDmaicVoiceOfCustomerResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        study=study.to_dict(),
    )


def _dmaic_sipoc_response(stored: StoredDocument) -> StoredDmaicSipocResponse:
    sipoc = _deserialize_dmaic_sipoc(stored)
    return StoredDmaicSipocResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        sipoc=sipoc.to_dict(),
    )


def _dmaic_stakeholder_assessment_response(
    stored: StoredDocument,
) -> StoredDmaicStakeholderAssessmentResponse:
    assessment = _deserialize_dmaic_stakeholder_assessment(stored)
    return StoredDmaicStakeholderAssessmentResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        assessment=assessment.to_dict(),
    )


def _dmaic_problem_definition_response(
    stored: StoredDocument,
) -> StoredDmaicProblemDefinitionResponse:
    definition = _deserialize_dmaic_problem_definition(stored)
    return StoredDmaicProblemDefinitionResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        problem_definition=definition.to_dict(),
    )


def _dmaic_measurement_plan_response(
    stored: StoredDocument,
) -> StoredDmaicMeasurementPlanResponse:
    plan = _deserialize_dmaic_measurement_plan(stored)
    return StoredDmaicMeasurementPlanResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        measurement_plan=plan.to_dict(),
    )


def _dmaic_root_cause_analysis_response(
    stored: StoredDocument,
) -> StoredDmaicRootCauseAnalysisResponse:
    analysis = _deserialize_dmaic_root_cause_analysis(stored)
    return StoredDmaicRootCauseAnalysisResponse(
        document_id=stored.key, storage_version=stored.storage_version, etag=stored.etag,
        root_cause_analysis=analysis.to_dict(),
    )


def _dmaic_solution_selection_response(
    stored: StoredDocument,
) -> StoredDmaicSolutionSelectionResponse:
    selection = _deserialize_dmaic_solution_selection(stored)
    return StoredDmaicSolutionSelectionResponse(
        document_id=stored.key, storage_version=stored.storage_version, etag=stored.etag,
        solution_selection=selection.to_dict(),
    )


def _dmaic_pilot_plan_response(stored: StoredDocument) -> StoredDmaicPilotPlanResponse:
    plan = _deserialize_dmaic_pilot_plan(stored)
    return StoredDmaicPilotPlanResponse(
        document_id=stored.key, storage_version=stored.storage_version, etag=stored.etag,
        pilot_plan=plan.to_dict(),
    )


def _dmaic_cost_benefit_analysis_response(
    stored: StoredDocument,
) -> StoredDmaicCostBenefitAnalysisResponse:
    analysis = _deserialize_dmaic_cost_benefit_analysis(stored)
    return StoredDmaicCostBenefitAnalysisResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        cost_benefit_analysis=analysis.to_dict(),
    )


def _dmaic_implementation_plan_response(
    stored: StoredDocument,
) -> StoredDmaicImplementationPlanResponse:
    plan = _deserialize_dmaic_implementation_plan(stored)
    return StoredDmaicImplementationPlanResponse(
        document_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        implementation_plan=plan.to_dict(),
    )


def _dmaic_control_handoff_response(
    stored: StoredDocument,
) -> StoredDmaicControlHandoffResponse:
    handoff = _deserialize_dmaic_control_handoff(stored)
    return StoredDmaicControlHandoffResponse(
        document_id=stored.key, storage_version=stored.storage_version, etag=stored.etag,
        control_handoff=handoff.to_dict(),
    )


def _load_dmaic_project(
    repository: DocumentRepository, project_id: str
) -> tuple[StoredDocument, DmaicProject]:
    stored = repository.load(DMAIC_PROJECTS, project_id)
    return stored, _deserialize_dmaic_project(stored)


def _save_dmaic_project(
    repository: DocumentRepository, project: DmaicProject, *, expected_version: int
) -> StoredDocument:
    return repository.save(
        DMAIC_PROJECTS,
        project.project_id,
        {"kind": "dmaic_project", "project_id": project.project_id, "project": project.to_dict()},
        expected_version=expected_version,
    )


def _save_dmaic_charter(
    repository: DocumentRepository, charter: DmaicCharter
) -> StoredDocument:
    return repository.save(
        DMAIC_CHARTERS,
        charter.document_id,
        {"kind": "dmaic_project_charter", "document_id": charter.document_id, "charter": charter.to_dict()},
        expected_version=0,
    )


def _save_dmaic_voice_of_customer(
    repository: DocumentRepository, study: DmaicVoiceOfCustomerStudy
) -> StoredDocument:
    return repository.save(
        DMAIC_VOICE_OF_CUSTOMER_STUDIES,
        study.document_id,
        {
            "kind": "dmaic_voice_of_customer_study",
            "document_id": study.document_id,
            "study": study.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_sipoc(repository: DocumentRepository, sipoc: DmaicSipocMap) -> StoredDocument:
    return repository.save(
        DMAIC_SIPOC_MAPS,
        sipoc.document_id,
        {
            "kind": "dmaic_sipoc_map",
            "document_id": sipoc.document_id,
            "sipoc": sipoc.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_stakeholder_assessment(
    repository: DocumentRepository, assessment: DmaicStakeholderAssessment
) -> StoredDocument:
    return repository.save(
        DMAIC_STAKEHOLDER_ASSESSMENTS,
        assessment.document_id,
        {
            "kind": "dmaic_stakeholder_assessment",
            "document_id": assessment.document_id,
            "assessment": assessment.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_problem_definition(
    repository: DocumentRepository, definition: DmaicProblemDefinition
) -> StoredDocument:
    return repository.save(
        DMAIC_PROBLEM_DEFINITIONS,
        definition.document_id,
        {
            "kind": "dmaic_problem_definition",
            "document_id": definition.document_id,
            "problem_definition": definition.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_measurement_plan(
    repository: DocumentRepository, plan: DmaicMeasurementPlan
) -> StoredDocument:
    return repository.save(
        DMAIC_MEASUREMENT_PLANS,
        plan.document_id,
        {
            "kind": "dmaic_measurement_plan",
            "document_id": plan.document_id,
            "measurement_plan": plan.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_root_cause_analysis(
    repository: DocumentRepository, analysis: DmaicRootCauseAnalysis
) -> StoredDocument:
    return repository.save(
        DMAIC_ROOT_CAUSE_ANALYSES,
        analysis.document_id,
        {"kind": "dmaic_root_cause_analysis", "document_id": analysis.document_id,
         "root_cause_analysis": analysis.to_dict()},
        expected_version=0,
    )


def _save_dmaic_solution_selection(
    repository: DocumentRepository, selection: DmaicSolutionSelection
) -> StoredDocument:
    return repository.save(
        DMAIC_SOLUTION_SELECTIONS,
        selection.document_id,
        {"kind": "dmaic_solution_selection", "document_id": selection.document_id,
         "solution_selection": selection.to_dict()},
        expected_version=0,
    )


def _save_dmaic_pilot_plan(
    repository: DocumentRepository, plan: DmaicPilotPlan
) -> StoredDocument:
    return repository.save(
        DMAIC_PILOT_PLANS,
        plan.document_id,
        {"kind": "dmaic_pilot_plan", "document_id": plan.document_id, "pilot_plan": plan.to_dict()},
        expected_version=0,
    )


def _save_dmaic_cost_benefit_analysis(
    repository: DocumentRepository, analysis: DmaicCostBenefitAnalysis
) -> StoredDocument:
    return repository.save(
        DMAIC_COST_BENEFIT_ANALYSES,
        analysis.document_id,
        {
            "kind": "dmaic_cost_benefit_analysis",
            "document_id": analysis.document_id,
            "cost_benefit_analysis": analysis.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_implementation_plan(
    repository: DocumentRepository, plan: DmaicImplementationPlan
) -> StoredDocument:
    return repository.save(
        DMAIC_IMPLEMENTATION_PLANS,
        plan.document_id,
        {
            "kind": "dmaic_implementation_plan",
            "document_id": plan.document_id,
            "implementation_plan": plan.to_dict(),
        },
        expected_version=0,
    )


def _save_dmaic_control_handoff(
    repository: DocumentRepository, handoff: DmaicControlHandoff
) -> StoredDocument:
    return repository.save(
        DMAIC_CONTROL_HANDOFFS,
        handoff.document_id,
        {"kind": "dmaic_control_handoff", "document_id": handoff.document_id,
         "control_handoff": handoff.to_dict()},
        expected_version=0,
    )


def _worksheet_response(
    stored: StoredDocument,
    *,
    dataset: DatasetSnapshot | None = None,
) -> StoredWorksheetResponse:
    return StoredWorksheetResponse(
        worksheet_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        worksheet=stored.document["worksheet"],
        dataset=None if dataset is None else dataset.to_dict(),
    )


def _load_worksheet(
    repository: DocumentRepository, worksheet_id: str
) -> tuple[StoredDocument, WorksheetSnapshot]:
    stored = repository.load(WORKSHEETS, worksheet_id)
    try:
        worksheet = WorksheetSnapshot.from_dict(stored.document["worksheet"])
    except (KeyError, TypeError, ValueError) as error:
        raise DocumentStoreError(
            f"Stored worksheet {worksheet_id} does not match its owned format."
        ) from error
    return stored, worksheet


def _save_worksheet(
    repository: DocumentRepository,
    worksheet: WorksheetSnapshot,
    *,
    expected_version: int,
) -> StoredDocument:
    return repository.save(
        WORKSHEETS,
        worksheet.worksheet_id,
        {
            "kind": "worksheet",
            "worksheet_id": worksheet.worksheet_id,
            "worksheet": worksheet.to_dict(),
        },
        expected_version=expected_version,
    )


def _load_check_sheet(
    repository: DocumentRepository, sheet_id: str
) -> tuple[StoredDocument, CheckSheetSnapshot]:
    stored = repository.load(SPC_CHECK_SHEETS, sheet_id)
    try:
        sheet = CheckSheetSnapshot.from_dict(stored.document["sheet"])
    except (KeyError, TypeError, ValueError, DomainInputError) as error:
        raise DocumentStoreError(
            f"Stored Check Sheet {sheet_id} does not match its owned format."
        ) from error
    return stored, sheet


def _save_check_sheet(
    repository: DocumentRepository, sheet: CheckSheetSnapshot, *, expected_version: int
) -> StoredDocument:
    return repository.save(
        SPC_CHECK_SHEETS,
        sheet.sheet_id,
        {"kind": "spc_check_sheet", "sheet_id": sheet.sheet_id, "sheet": sheet.to_dict()},
        expected_version=expected_version,
    )


def _check_sheet_response(
    stored: StoredDocument, sheet: CheckSheetSnapshot
) -> StoredCheckSheetResponse:
    return StoredCheckSheetResponse(
        sheet_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        sheet=sheet.to_dict(),
        summary=summarize_check_sheet(sheet).to_dict(),
    )


def _load_defect_analysis(
    repository: DocumentRepository, analysis_id: str
) -> tuple[StoredDocument, DefectAnalysisSnapshot]:
    stored = repository.load(DEFECT_ANALYSES, analysis_id)
    try:
        analysis = DefectAnalysisSnapshot.from_dict(stored.document["analysis"])
    except (KeyError, TypeError, ValueError, DomainInputError) as error:
        raise DocumentStoreError(
            f"Stored defect analysis {analysis_id} does not match its owned format."
        ) from error
    return stored, analysis


def _save_defect_analysis(
    repository: DocumentRepository,
    analysis: DefectAnalysisSnapshot,
    *,
    expected_version: int,
) -> StoredDocument:
    return repository.save(
        DEFECT_ANALYSES,
        analysis.analysis_id,
        {"kind": "defect_analysis", "analysis_id": analysis.analysis_id,
         "analysis": analysis.to_dict()},
        expected_version=expected_version,
    )


def _defect_response(stored: StoredDocument, analysis: DefectAnalysisSnapshot) -> dict[str, Any]:
    return {
        "analysis_id": stored.key,
        "storage_version": stored.storage_version,
        "etag": stored.etag,
        "analysis": analysis.to_dict(),
        "summary": summarize_defect_analysis(analysis),
    }


def _defect_source_and_categories(
    repository: DocumentRepository,
    source_sheet_id: str | None,
    category_requests: list[DefectCategoryRequest],
) -> tuple[DefectSource | None, tuple[DefectCategory, ...]]:
    categories = tuple(
        DefectCategory(
            category=item.category, defect_count=item.defect_count,
            opportunity_count=item.opportunity_count, unit_loss=item.unit_loss,
            severity=item.severity,
        ) for item in category_requests
    )
    if source_sheet_id is None:
        return None, categories
    stored, sheet = _load_check_sheet(repository, source_sheet_id)
    expected = {
        row["category"]: row["count"]
        for row in summarize_check_sheet(sheet).tables["frequencies"]
    }
    supplied = {item.category.strip(): item.defect_count for item in categories}
    if supplied != expected:
        raise DefectAnalysisInputError(
            "source_count_mismatch",
            "Category defect counts must exactly match the referenced Check Sheet revision.",
            "categories",
        )
    return DefectSource(sheet.sheet_id, stored.etag, sheet.digest), categories


def _load_fishbone(
    repository: DocumentRepository, diagram_id: str
) -> tuple[StoredDocument, FishboneSnapshot]:
    stored = repository.load(SPC_FISHBONE_DIAGRAMS, diagram_id)
    try:
        diagram = FishboneSnapshot.from_dict(stored.document["diagram"])
    except (KeyError, TypeError, ValueError, DomainInputError) as error:
        raise DocumentStoreError(
            f"Stored Fishbone {diagram_id} does not match its owned format."
        ) from error
    return stored, diagram


def _save_fishbone(
    repository: DocumentRepository,
    diagram: FishboneSnapshot,
    *,
    expected_version: int,
) -> StoredDocument:
    return repository.save(
        SPC_FISHBONE_DIAGRAMS,
        diagram.diagram_id,
        {
            "kind": "spc_fishbone",
            "diagram_id": diagram.diagram_id,
            "diagram": diagram.to_dict(),
        },
        expected_version=expected_version,
    )


def _fishbone_response(
    stored: StoredDocument, diagram: FishboneSnapshot
) -> StoredFishboneResponse:
    return StoredFishboneResponse(
        diagram_id=stored.key,
        storage_version=stored.storage_version,
        etag=stored.etag,
        diagram=diagram.to_dict(),
    )


def _ensure_dataset(
    repository: DocumentRepository, dataset: DatasetSnapshot
) -> StoredDocument:
    document = {
        "kind": "dataset",
        "dataset_id": dataset.dataset_id,
        "dataset": dataset.to_dict(),
    }
    try:
        stored = repository.load(DATASETS, dataset.dataset_id)
    except DocumentNotFoundError:
        return repository.save(DATASETS, dataset.dataset_id, document, expected_version=0)
    if stored.document != document:
        raise DocumentStoreError(
            f"Stored Dataset {dataset.dataset_id} conflicts with its content identity."
        )
    return stored


def _save_run(
    repository: DocumentRepository, run_id: str, result: ResultBundle
) -> StoredDocument:
    return repository.save(
        ANALYSIS_RUNS,
        run_id,
        {
            "kind": "analysis_run",
            "run_id": run_id,
            "result": result.to_dict(),
        },
        expected_version=0,
    )


def _capability_values(
    repository: DocumentRepository, request: CapabilityRunRequest
) -> tuple[list[float], dict[str, Any] | None]:
    """Resolve selected worksheet values at the source-owning boundary."""
    if request.worksheet_source is None:
        if request.values is None:
            raise AnalysisInputError("missing_measurements", "Provide measurement values or select a worksheet numeric column.", "values")
        return request.values, None
    if request.values is not None:
        raise AnalysisInputError("ambiguous_measurements", "Provide either manual values or a worksheet source, not both.", "values")

    source = request.worksheet_source
    _stored, worksheet = _load_worksheet(repository, source.worksheet_id)
    if worksheet.revision != source.worksheet_revision or worksheet.digest != source.worksheet_digest:
        raise AnalysisInputError("stale_worksheet_source", "The selected worksheet revision no longer matches the requested source. Return to the worksheet and select it again.", "worksheet_source")
    column = next((item for item in worksheet.columns if item.name == source.column_name), None)
    if column is None or column.data_type is not DataType.NUMERIC:
        raise AnalysisInputError("invalid_worksheet_column", "Select an existing numeric worksheet column for capability analysis.", "worksheet_source.column_name")
    if column.missing_count:
        raise AnalysisInputError("worksheet_column_has_missing_values", "The selected worksheet column contains missing values. Create a reviewed revision before capability analysis.", "worksheet_source.column_name")
    values = [value for value in column.values if isinstance(value, float)]
    return values, {"worksheet_id": worksheet.worksheet_id, "worksheet_revision": worksheet.revision, "worksheet_digest": worksheet.digest, "column_name": column.name}


def _with_worksheet_source(result: ResultBundle, source: dict[str, Any] | None) -> ResultBundle:
    if source is None:
        return result
    return replace(result, input_digest=input_digest({"analysis_input_digest": result.input_digest, "worksheet_source": source}), parameters={**result.parameters, "worksheet_source": source})


def _load_analysis_evidence_reference(
    repository: DocumentRepository, run_id: str
) -> AnalysisEvidenceRef:
    """Parse a stored Run's owned identity once for linking and report checks."""

    stored = repository.load(ANALYSIS_RUNS, run_id)
    result = stored.document.get("result")
    if (
        stored.key != run_id
        or stored.document.get("kind") != "analysis_run"
        or stored.document.get("run_id") != run_id
        or not isinstance(result, dict)
        or not isinstance(result.get("analysis_type"), str)
        or not result["analysis_type"]
        or not isinstance(result.get("input_digest"), str)
        or re.fullmatch(r"[0-9a-f]{64}", result["input_digest"]) is None
    ):
        raise DocumentStoreError("Stored analysis Run has an invalid owned format.")
    return AnalysisEvidenceRef(
        run_id=run_id,
        analysis_type=result["analysis_type"],
        run_etag=stored.etag,
        input_digest=result["input_digest"],
    )


def _check_fmea_analysis_evidence(
    repository: DocumentRepository, study: FmeaStudySnapshot
) -> list[dict[str, str]]:
    """Report each reference without treating missing or unreadable Runs as verified."""

    checks: list[dict[str, str]] = []
    observed: dict[str, AnalysisEvidenceRef | str] = {}
    for control in study.control_plan_items:
        for reference in control.analysis_evidence:
            if reference.run_id not in observed:
                try:
                    observed[reference.run_id] = _load_analysis_evidence_reference(
                        repository, reference.run_id
                    )
                except DocumentNotFoundError:
                    observed[reference.run_id] = "missing"
                except DocumentStoreError:
                    observed[reference.run_id] = "unavailable"
            current = observed[reference.run_id]
            checks.append({
                "control_id": control.control_id,
                "run_id": reference.run_id,
                "status": (
                    current if isinstance(current, str)
                    else "verified" if current == reference else "mismatch"
                ),
            })
    return checks


def create_app(
    repository: DocumentRepository,
    approval_authenticator: LocalApprovalAuthenticator | None = None,
    enterprise_approval_authenticator: EnterpriseApprovalAuthenticator | None = None,
    enterprise_api_authenticator: EnterpriseApprovalAuthenticator | None = None,
    copilot_provider: CopilotProvider | None = None,
    external_sql_profiles: Mapping[str, PostgreSqlProfile] | None = None,
    allowed_origins: frozenset[str] = frozenset(),
) -> FastAPI:
    """Create a testable API with a local-only default boundary."""

    active_copilot_provider = copilot_provider or build_default_copilot_provider()
    approved_external_sql_profiles = dict(external_sql_profiles or {})
    audit_ledger = ApiAuditLedger(repository) if enterprise_api_authenticator is not None else None
    app = FastAPI(
        title="StatPro Local API",
        version=ENGINE_VERSION,
        docs_url="/docs",
        redoc_url=None,
    )
    if allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=sorted(allowed_origins),
            allow_credentials=False,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", "If-Match"],
        )

    @app.middleware("http")
    async def enforce_loopback_request_boundary(request: Request, call_next: Any) -> Response:
        host = request.headers.get("host", "")
        if not allowed_origins and not _is_loopback_authority(host):
            return JSONResponse(
                status_code=400,
                content={
                    "ok": False,
                    "error": {
                        "code": "local_host_required",
                        "message": "StatPro API accepts loopback hosts only.",
                    },
                },
            )
        origin = request.headers.get("origin")
        origin_allowed = (
            _is_loopback_origin(origin)
            if not allowed_origins
            else origin in allowed_origins
        )
        if origin is not None and not origin_allowed:
            local_only = not allowed_origins
            return JSONResponse(
                status_code=403,
                content={
                    "ok": False,
                    "error": {
                        "code": "local_origin_required" if local_only else "origin_not_allowed",
                        "message": (
                            "StatPro API accepts loopback origins only."
                            if local_only
                            else "StatPro API does not allow this browser origin."
                        ),
                    },
                },
            )
        if enterprise_api_authenticator is not None and request.url.path.startswith("/v1/"):
            required_permission = _required_api_permission(request.method, request.url.path)
            try:
                principal = enterprise_api_authenticator.authorize_api(
                    request.headers.get("authorization"),
                    required_permission,
                )
            except ApprovalAuthenticationError:
                return JSONResponse(
                    status_code=401,
                    content={
                        "ok": False,
                        "error": {
                            "code": "enterprise_authentication_required",
                            "message": "A verified enterprise bearer token is required.",
                        },
                    },
                )
            except ApprovalAuthorizationError as error:
                return JSONResponse(
                    status_code=403,
                    content={
                        "ok": False,
                        "error": {"code": "enterprise_authorization_denied", "message": str(error)},
                    },
                )
            request.state.enterprise_principal = principal
            request_body = await request.body()
            if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
                try:
                    payload = json.loads(request_body or b"null")
                except (UnicodeDecodeError, json.JSONDecodeError):
                    payload = None
                if isinstance(payload, dict) and "actor" in payload and payload["actor"] != principal.user_id:
                    return JSONResponse(
                        status_code=403,
                        content={
                            "ok": False,
                            "error": {
                                "code": "actor_identity_mismatch",
                                "message": "The request actor must match the verified enterprise identity.",
                            },
                        },
                    )
            response = await call_next(request)
            should_audit = (
                request.method in {"POST", "PUT", "PATCH", "DELETE"}
                or required_permission in {QUALITY_EXPORT_PERMISSION, QUALITY_EXTERNAL_IMPORT_PERMISSION}
            )
            if audit_ledger is not None and should_audit and response.status_code < 400:
                try:
                    audit_ledger.append(
                        actor=principal.user_id,
                        permission=required_permission,
                        method=request.method,
                        path=request.url.path,
                        request_digest=digest_request_body(request_body),
                        response_status=response.status_code,
                        response_etag=response.headers.get("etag"),
                    )
                except DocumentStoreError as error:
                    return JSONResponse(
                        status_code=503,
                        content={
                            "ok": False,
                            "error": {
                                "code": "audit_ledger_unavailable",
                                "message": "The authenticated operation could not be recorded in the audit ledger.",
                            },
                        },
                    )
            return _secure_api_response(response, request.url.path)
        response = await call_next(request)
        if (
            _required_api_permission(request.method, request.url.path) == QUALITY_EXPORT_PERMISSION
            and response.status_code < 400
        ):
            response.headers["Cache-Control"] = "no-store"
            response.headers["X-StatPro-Export-Classification"] = "controlled-quality-record"
        return _secure_api_response(response, request.url.path)

    @app.exception_handler(DomainInputError)
    async def domain_error_handler(_request: object, error: DomainInputError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"ok": False, "error": error.to_dict()})

    @app.exception_handler(ApprovalAuthenticationError)
    async def approval_authentication_handler(
        _request: object, _error: ApprovalAuthenticationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=401,
            content={"ok": False, "error": {
                "code": "approval_authentication_failed",
                "message": "Approval credentials are invalid.",
            }},
        )

    @app.exception_handler(ApprovalAuthorizationError)
    async def approval_authorization_handler(
        _request: object, error: ApprovalAuthorizationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=403,
            content={"ok": False, "error": {
                "code": "approval_not_authorized", "message": str(error),
            }},
        )

    @app.exception_handler(ApprovalConfigurationError)
    async def approval_configuration_handler(
        _request: object, error: ApprovalConfigurationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=503,
            content={"ok": False, "error": {
                "code": "approval_authentication_unavailable", "message": str(error),
            }},
        )

    @app.exception_handler(RequestValidationError)
    async def request_error_handler(
        _request: object, error: RequestValidationError
    ) -> JSONResponse:
        details = [
            {
                key: value
                for key, value in issue.items()
                if key in {"type", "loc", "msg"}
            }
            for issue in error.errors()
        ]
        return JSONResponse(
            status_code=422,
            content={
                "ok": False,
                "error": {
                    "code": "invalid_request",
                    "message": "Request does not match the declared contract.",
                    "details": jsonable_encoder(details),
                },
            },
        )

    @app.exception_handler(DocumentNotFoundError)
    async def not_found_handler(_request: object, error: DocumentNotFoundError) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={"ok": False, "error": {"code": "not_found", "message": str(error)}},
        )

    @app.exception_handler(DocumentConflictError)
    async def conflict_handler(_request: object, error: DocumentConflictError) -> JSONResponse:
        return JSONResponse(
            status_code=409,
            content={"ok": False, "error": {"code": "storage_conflict", "message": str(error)}},
        )

    @app.exception_handler(InvalidDocumentKeyError)
    async def key_error_handler(_request: object, error: InvalidDocumentKeyError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={"ok": False, "error": {"code": "invalid_identifier", "message": str(error)}},
        )

    @app.exception_handler(DocumentStoreError)
    async def store_error_handler(_request: object, _error: DocumentStoreError) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={
                "ok": False,
                "error": {
                    "code": "storage_failure",
                    "message": "The local document store could not complete the request.",
                },
            },
        )

    @app.get("/health")
    def health() -> dict[str, object]:
        return {
            "ok": True,
            "engine_version": ENGINE_VERSION,
            "local_only": not bool(allowed_origins),
        }

    @app.get("/v1/audit-ledger/verify")
    def verify_audit_ledger() -> dict[str, object]:
        if audit_ledger is None:
            return {"configured": False, "valid": None}
        return {"configured": True, **audit_ledger.verify()}

    @app.get("/v1/audit-ledger/export")
    def export_audit_ledger(response: Response) -> dict[str, Any]:
        if audit_ledger is None:
            return {"configured": False, "events": []}
        response.headers["Content-Disposition"] = 'attachment; filename="statpro-api-audit-ledger.json"'
        response.headers["X-StatPro-Export-Classification"] = "controlled-audit-record"
        return audit_ledger.export()

    @app.get("/v1/schemas/result-bundle")
    def get_result_bundle_schema() -> dict[str, Any]:
        return result_bundle_schema()

    @app.post("/v1/copilot/guidance", response_model=CopilotGuidanceResponse)
    def get_copilot_guidance(request: CopilotGuidanceRequest) -> CopilotGuidanceResponse:
        question_text = request.question.casefold()
        for stored in repository.list_documents(COPILOT_USER_RULES, after=None, limit=200):
            rule = stored.document.get("rule", {})
            keywords = rule.get("keywords", [])
            if keywords and all(isinstance(keyword, str) and keyword.casefold() in question_text for keyword in keywords):
                return CopilotGuidanceResponse(
                    answer=rule.get("answer") or rule["situation"], provider="statpro-user-rulebase",
                    sources=[CopilotSourceResponse(title="사용자 보완 Rule", reference=rule["source_reference"], evidence_kind="user_document")],
                    limitations=["사용자 문서에서 저장한 Rule입니다. 현장 적용 전 근거를 검토하세요."],
                    action=CopilotActionResponse(label="사용자 Rule 보기", href="/home"), guidance_mode="rulebase", rule_id=rule["rule_id"],
                    recommended_tool=rule["recommended_tool"], menu_path=rule["menu_path"], checklist=rule["checklist"], workflow_steps=rule["workflow_steps"],
                    fallback_steps=[CopilotFallbackStepResponse(stage="Rulebase", status="answered", detail="사용자 보완 Rule로 답변했습니다."), CopilotFallbackStepResponse(stage="Codex SDK", status="skipped", detail="사용자 Rule이 매칭되었습니다.")],
                )
        if request.model_preference != "auto" and isinstance(active_copilot_provider, RuleFirstCopilotProvider):
            guidance = active_copilot_provider.answer_selected_model(
                model_preference=request.model_preference,
                question=request.question,
                pathname=request.pathname,
                workspace=request.workspace,
                evidence_context=request.evidence_context,
            )
        else:
            guidance = active_copilot_provider.answer(
                question=request.question,
                pathname=request.pathname,
                workspace=request.workspace,
                evidence_context=request.evidence_context,
            )
        return CopilotGuidanceResponse(
            answer=guidance.answer,
            provider=guidance.provider,
            sources=[
                CopilotSourceResponse(
                    title=source.title,
                    reference=source.reference,
                    evidence_kind=source.evidence_kind,
                )
                for source in guidance.sources
            ],
            limitations=list(guidance.limitations),
            action=(
                CopilotActionResponse(label=guidance.action.label, href=guidance.action.href)
                if guidance.action
                else None
            ),
            guidance_mode=guidance.guidance_mode,
            rule_id=guidance.rule_id,
            recommended_tool=guidance.recommended_tool,
            menu_path=list(guidance.menu_path),
            checklist=list(guidance.checklist),
            workflow_steps=list(guidance.workflow_steps),
            fallback_steps=[
                CopilotFallbackStepResponse(stage=step.stage, status=step.status, detail=step.detail)
                for step in guidance.fallback_steps
            ],
        )

    @app.get("/v1/copilot/status")
    def get_copilot_status() -> dict[str, object]:
        """Return non-secret readiness evidence for the Rulebase fallback chain."""

        return copilot_runtime_status()

    @app.post("/v1/copilot/rules", status_code=201, response_model=CopilotRuleResponse)
    def create_copilot_user_rule(request: CopilotUserRuleRequest) -> CopilotRuleResponse:
        document = {"kind": "copilot_user_rule", "rule": request.model_dump()}
        stored = repository.save(COPILOT_USER_RULES, request.rule_id, document, expected_version=0)
        rule = stored.document["rule"]
        return CopilotRuleResponse(
            rule_id=rule["rule_id"], domain=rule["domain"], situation=rule["situation"],
            recommended_tool=rule["recommended_tool"], menu_path=rule["menu_path"],
            action=CopilotActionResponse(label="사용자 Rule 보기", href="/home"),
            checklist=rule["checklist"], workflow_steps=rule["workflow_steps"],
            source_reference=rule["source_reference"], keywords=rule["keywords"],
        )

    @app.get("/v1/copilot/rules", response_model=list[CopilotRuleResponse])
    def list_copilot_rules(
        domain: str | None = Query(default=None, min_length=1, max_length=80),
        q: str | None = Query(default=None, min_length=1, max_length=160),
        limit: int = Query(default=200, ge=1, le=200),
    ) -> list[CopilotRuleResponse]:
        """List reviewed local rules, optionally narrowed for a workspace."""

        normalized_domain = domain.casefold().strip() if domain else None
        normalized_query = q.casefold().strip() if q else None

        def matches(rule: Any) -> bool:
            if normalized_domain and rule.domain.casefold() != normalized_domain:
                return False
            if normalized_query:
                searchable = " ".join((
                    rule.rule_id,
                    rule.domain,
                    rule.situation,
                    rule.recommended_tool, " ".join(getattr(rule, "keywords", ())),
                    " ".join(rule.menu_path),
                )).casefold()
                if normalized_query not in searchable:
                    return False
            return True

        catalog_rules = [
            CopilotRuleResponse(
                rule_id=rule.rule_id,
                domain=rule.domain,
                situation=rule.situation,
                recommended_tool=rule.recommended_tool,
                menu_path=list(rule.menu_path),
                action=CopilotActionResponse(
                    label=rule.action_label,
                    href=rule.action_href,
                ),
                checklist=list(rule.checklist),
                workflow_steps=list(rule.workflow_steps),
                source_reference=rule.source_reference,
                keywords=[],
            )
            for rule in COPILOT_RULE_CATALOG
            if matches(rule)
        ]
        user_rules = []
        for stored in repository.list_documents(COPILOT_USER_RULES, after=None, limit=200):
            rule = stored.document.get("rule", {})
            try:
                candidate = CopilotRuleResponse(
                    rule_id=rule["rule_id"], domain=rule["domain"], situation=rule["situation"],
                    recommended_tool=rule["recommended_tool"], menu_path=rule["menu_path"],
                    action=CopilotActionResponse(label="사용자 Rule 보기", href="/home"),
                    checklist=rule["checklist"], workflow_steps=rule["workflow_steps"], source_reference=rule["source_reference"], keywords=rule.get("keywords", []),
                )
            except (KeyError, TypeError, ValueError):
                continue
            if not normalized_domain or candidate.domain.casefold() == normalized_domain:
                if not normalized_query or normalized_query in " ".join((candidate.rule_id, candidate.domain, candidate.situation, candidate.recommended_tool, *candidate.menu_path, *candidate.keywords)).casefold():
                    user_rules.append(candidate)
        return (catalog_rules + user_rules)[:limit]

    @app.post("/v1/analysis-runs/imr", status_code=201, response_model=StoredRunResponse)
    def run_imr(request: ImrRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            individuals_moving_range(
                request.values,
                target=request.target,
                sigma=request.sigma,
                stage=request.stage,
                rules=request.rules,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/pareto", status_code=201, response_model=StoredRunResponse)
    def run_pareto(request: ParetoRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            pareto_analysis(
                ((item.category, item.value) for item in request.items),
                metric_kind=request.metric_kind,
                threshold_percentage=request.threshold_percentage,
                subject=request.subject,
                source_sheet_id=request.source_sheet_id,
                source_snapshot_digest=request.source_snapshot_digest,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/xbar-r", status_code=201, response_model=StoredRunResponse)
    def run_xbar_r(request: XbarRRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            xbar_r(request.subgroups, rules=request.rules),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/xbar-s", status_code=201, response_model=StoredRunResponse)
    def run_xbar_s(request: XbarRRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            xbar_s(request.subgroups, rules=request.rules),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/ewma", status_code=201, response_model=StoredRunResponse)
    def run_ewma(request: EwmaRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            ewma_chart(
                request.values,
                target=request.target,
                sigma=request.sigma,
                stage=request.stage,
                weight=request.weight,
                limit_width=request.limit_width,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/cusum", status_code=201, response_model=StoredRunResponse)
    def run_cusum(request: CusumRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            cusum_chart(
                request.values,
                target=request.target,
                sigma=request.sigma,
                stage=request.stage,
                reference_value=request.reference_value,
                decision_interval=request.decision_interval,
                fir_head_start=request.fir_head_start,
                reset_after_signal=request.reset_after_signal,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/laney-p-prime", status_code=201, response_model=StoredRunResponse)
    def run_laney_p_prime(request: AttributeChartRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            laney_p_prime(request.nonconforming, request.sample_sizes),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/laney-u-prime", status_code=201, response_model=StoredRunResponse)
    def run_laney_u_prime(request: UChartRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            laney_u_prime(request.defects, request.inspection_units),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/p-chart", status_code=201, response_model=StoredRunResponse)
    def run_p_chart(
        request: AttributeChartRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            p_chart(request.nonconforming, request.sample_sizes),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/np-chart", status_code=201, response_model=StoredRunResponse)
    def run_np_chart(
        request: AttributeChartRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            np_chart(request.nonconforming, request.sample_sizes),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/c-chart", status_code=201, response_model=StoredRunResponse)
    def run_c_chart(request: CChartRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            c_chart(request.defects, request.inspection_units),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/u-chart", status_code=201, response_model=StoredRunResponse)
    def run_u_chart(request: UChartRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            u_chart(request.defects, request.inspection_units),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/g-chart", status_code=201, response_model=StoredRunResponse)
    def run_g_chart(request: GChartRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            g_chart(
                request.opportunities_between_events,
                alpha=request.alpha,
                baseline_mean_interval=request.baseline_mean_interval,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/t-chart", status_code=201, response_model=StoredRunResponse)
    def run_t_chart(request: TChartRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            t_chart(
                request.time_between_events,
                alpha=request.alpha,
                baseline_mean_interval=request.baseline_mean_interval,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/capability-normal",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_capability(
        request: CapabilityRunRequest, response: Response
    ) -> StoredRunResponse:
        values, source = _capability_values(repository, request)
        stored = _save_run(
            repository,
            request.run_id,
            _with_worksheet_source(normal_process_capability(
                values, lsl=request.lsl, usl=request.usl, target=request.target
            ), source),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/capability-nonnormal",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_nonnormal_capability(
        request: CapabilityRunRequest, response: Response
    ) -> StoredRunResponse:
        values, source = _capability_values(repository, request)
        stored = _save_run(
            repository,
            request.run_id,
            _with_worksheet_source(nonnormal_process_capability(
                values, lsl=request.lsl, usl=request.usl, target=request.target
            ), source),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/normality-jarque-bera",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_jarque_bera_normality(
        request: JarqueBeraNormalityRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            jarque_bera_normality(request.values, alpha=request.alpha),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/descriptive-statistics", status_code=201, response_model=StoredRunResponse)
    def run_descriptive_statistics(request: DescriptiveStatisticsRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, descriptive_statistics(request.values, variable_name=request.variable_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/power-two-sample-mean", status_code=201, response_model=StoredRunResponse)
    def run_two_sample_power(request: TwoSamplePowerRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, two_sample_mean_sample_size(difference=request.difference, standard_deviation=request.standard_deviation, alpha=request.alpha, target_power=request.target_power))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/power-two-sample-proportion", status_code=201, response_model=StoredRunResponse)
    def run_two_sample_proportion_power(request: TwoSampleProportionPowerRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, two_sample_proportion_sample_size(proportion_a=request.proportion_a, proportion_b=request.proportion_b, alpha=request.alpha, target_power=request.target_power))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/power-one-sample-proportion", status_code=201, response_model=StoredRunResponse)
    def run_one_sample_proportion_power(request: OneSampleProportionPowerRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, one_sample_proportion_sample_size(null_proportion=request.null_proportion, expected_proportion=request.expected_proportion, alpha=request.alpha, target_power=request.target_power))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/power-paired-mean", status_code=201, response_model=StoredRunResponse)
    def run_paired_mean_power(request: PairedMeanPowerRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, paired_mean_sample_size(difference=request.difference, difference_standard_deviation=request.difference_standard_deviation, alpha=request.alpha, target_power=request.target_power))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/power-one-way-anova", status_code=201, response_model=StoredRunResponse)
    def run_one_way_anova_power(request: OneWayAnovaPowerRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, one_way_anova_sample_size(group_count=request.group_count, effect_size=request.effect_size, alpha=request.alpha, target_power=request.target_power))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/one-sample-t", status_code=201, response_model=StoredRunResponse)
    def run_one_sample_t(request: OneSampleTRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, one_sample_t_test(request.values, target=request.target, alpha=request.alpha, variable_name=request.variable_name))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/one-sample-proportion", status_code=201, response_model=StoredRunResponse)
    def run_one_sample_proportion(request: OneSampleProportionRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, one_sample_proportion_test(defects=request.defects, opportunities=request.opportunities, target=request.target, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/two-sample-proportion", status_code=201, response_model=StoredRunResponse)
    def run_two_sample_proportion(request: TwoSampleProportionRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, two_sample_proportion_test(defects_a=request.defects_a, opportunities_a=request.opportunities_a, defects_b=request.defects_b, opportunities_b=request.opportunities_b, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/mann-whitney-u", status_code=201, response_model=StoredRunResponse)
    def run_mann_whitney_u(request: MannWhitneyRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, mann_whitney_u_test(request.group_a, request.group_b, group_a_name=request.group_a_name, group_b_name=request.group_b_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/regression-linear-ols",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_linear_ols(
        request: LinearOlsPredictionRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            linear_ols(
                request.response,
                request.predictors,
                response_name=request.response_name,
                alpha=request.alpha,
                prediction_points=request.prediction_points,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/regression-polynomial-ols",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_polynomial_ols(
        request: PolynomialOlsRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            polynomial_ols(
                request.response,
                request.predictors,
                response_name=request.response_name,
                degree=request.degree,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/regression-interaction-ols",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_interaction_ols(
        request: InteractionOlsRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            interaction_ols(
                request.response,
                request.predictors,
                response_name=request.response_name,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-stepwise-ols", status_code=201, response_model=StoredRunResponse)
    def run_stepwise_ols(request: StepwiseOlsRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, stepwise_ols(request.response, request.predictors, response_name=request.response_name, interaction_terms=request.interaction_terms, method=request.method, criterion=request.criterion, alpha_enter=request.alpha_enter, alpha_remove=request.alpha_remove, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-ols-validation", status_code=201, response_model=StoredRunResponse)
    def run_ols_validation(request: OlsValidationRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, validate_ols(request.response, request.predictors, response_name=request.response_name, method=request.method, folds=request.folds, holdout_fraction=request.holdout_fraction, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-best-subsets-ols", status_code=201, response_model=StoredRunResponse)
    def run_best_subsets_ols(request: BestSubsetsOlsRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, best_subsets_ols(request.response, request.predictors, response_name=request.response_name, top_models_per_size=request.top_models_per_size, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-regularized-linear", status_code=201, response_model=StoredRunResponse)
    def run_regularized_linear_regression(request: RegularizedLinearRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, regularized_linear_regression(request.response, request.predictors, response_name=request.response_name, method=request.method, folds=request.folds))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-poisson", status_code=201, response_model=StoredRunResponse)
    def run_poisson_regression(request: PoissonRegressionRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, poisson_regression(request.response, request.predictors, response_name=request.response_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-negative-binomial", status_code=201, response_model=StoredRunResponse)
    def run_negative_binomial_regression(request: NegativeBinomialRegressionRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, negative_binomial_regression(request.response, request.predictors, response_name=request.response_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-categorical-ols", status_code=201, response_model=StoredRunResponse)
    def run_categorical_ols(request: CategoricalOlsRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, categorical_ols(request.response, request.predictors, reference_levels=request.reference_levels, response_name=request.response_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/regression-logistic", status_code=201, response_model=StoredRunResponse)
    def run_logistic_regression(request: LogisticRegressionRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, logistic_regression(request.response, request.predictors, response_name=request.response_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/independent-welch-t",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_independent_welch_t(
        request: IndependentWelchTRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            independent_welch_t_test(
                request.group_a,
                request.group_b,
                group_a_name=request.group_a_name,
                group_b_name=request.group_b_name,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/paired-t", status_code=201, response_model=StoredRunResponse)
    def run_paired_t(request: PairedTRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, paired_t_test(request.before, request.after, before_name=request.before_name, after_name=request.after_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/independent-tost-equivalence", status_code=201, response_model=StoredRunResponse)
    def run_independent_tost_equivalence(request: IndependentTostRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, independent_tost_equivalence(request.group_a, request.group_b, lower_margin=request.lower_margin, upper_margin=request.upper_margin, group_a_name=request.group_a_name, group_b_name=request.group_b_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/wilcoxon-signed-rank", status_code=201, response_model=StoredRunResponse)
    def run_wilcoxon_signed_rank(request: WilcoxonSignedRankRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, wilcoxon_signed_rank_test(request.before, request.after, before_name=request.before_name, after_name=request.after_name, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/one-way-anova", status_code=201, response_model=StoredRunResponse)
    def run_one_way_anova(request: OneWayAnovaRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, one_way_anova(request.groups, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/kruskal-wallis", status_code=201, response_model=StoredRunResponse)
    def run_kruskal_wallis(request: KruskalWallisRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, kruskal_wallis_test(request.groups, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post("/v1/analysis-runs/chi-square-independence", status_code=201, response_model=StoredRunResponse)
    def run_chi_square_independence(request: ChiSquareIndependenceRunRequest, response: Response) -> StoredRunResponse:
        stored = _save_run(repository, request.run_id, chi_square_independence(request.rows, request.columns, request.counts, alpha=request.alpha))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-full-factorial",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_doe(request: FullFactorialRunRequest, response: Response) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            full_factorial_2level(
                factors,
                replicates=request.replicates,
                center_points=request.center_points,
                blocks=request.blocks,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-split-plot-factorial",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_split_plot_doe(
        request: SplitPlotFactorialRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            split_plot_factorial_2level(
                factors,
                whole_plot_factors=request.whole_plot_factors,
                covariates=request.covariates,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-full-factorial-analysis",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def analyze_doe(
        request: FullFactorialAnalysisRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            analyze_full_factorial_2level(
                factors,
                request.responses,
                response_name=request.response_name,
                replicates=request.replicates,
                center_points=request.center_points,
                blocks=request.blocks,
                randomize=request.randomize,
                seed=request.seed,
                interaction_order=request.interaction_order,
                prediction_points=request.prediction_points,
                optimization_goal=request.optimization_goal,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-fractional-factorial",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_fractional_doe(
        request: FractionalFactorialRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        generators = [
            GeneratorDefinition(**generator.model_dump()) for generator in request.generators
        ]
        stored = _save_run(
            repository,
            request.run_id,
            fractional_factorial_2level(
                factors,
                generators,
                block_generators=request.block_generators,
                replicates=request.replicates,
                foldover=request.foldover,
                foldover_factor=request.foldover_factor,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-fractional-factorial-auto",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_automatic_fractional_doe(
        request: AutomaticFractionalFactorialRunRequest,
        response: Response,
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            automatic_fractional_factorial_2level(
                factors,
                runs=request.runs,
                minimum_resolution=request.minimum_resolution,
                block_generators=request.block_generators,
                replicates=request.replicates,
                foldover=request.foldover,
                foldover_factor=request.foldover_factor,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-box-behnken",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_box_behnken_doe(
        request: BoxBehnkenRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            box_behnken_design(
                factors,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-box-behnken-analysis",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def analyze_box_behnken_doe(
        request: BoxBehnkenAnalysisRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            analyze_box_behnken(
                factors,
                request.responses,
                response_name=request.response_name,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-box-behnken-surface",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def explore_box_behnken_doe_surface(
        request: BoxBehnkenSurfaceRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            explore_box_behnken_surface(
                factors,
                request.responses,
                response_name=request.response_name,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
                plot_factors=request.plot_factors,
                hold_values=request.hold_values,
                grid_size=request.grid_size,
                contour_levels=request.contour_levels,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-central-composite",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_central_composite_doe(
        request: CentralCompositeRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            central_composite_design(
                factors,
                design_type=request.design_type,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-central-composite-analysis",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def analyze_central_composite_doe(
        request: CentralCompositeAnalysisRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            analyze_central_composite(
                factors,
                request.responses,
                response_name=request.response_name,
                design_type=request.design_type,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-central-composite-surface",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def explore_central_composite_doe_surface(
        request: CentralCompositeSurfaceRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            explore_central_composite_surface(
                factors,
                request.responses,
                response_name=request.response_name,
                design_type=request.design_type,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
                plot_factors=request.plot_factors,
                hold_values=request.hold_values,
                grid_size=request.grid_size,
                contour_levels=request.contour_levels,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-fractional-factorial-analysis",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def analyze_fractional_doe(
        request: FractionalFactorialAnalysisRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        generators = [
            GeneratorDefinition(**generator.model_dump()) for generator in request.generators
        ]
        stored = _save_run(
            repository,
            request.run_id,
            analyze_fractional_factorial_2level(
                factors,
                generators,
                request.responses,
                response_name=request.response_name,
                block_generators=request.block_generators,
                replicates=request.replicates,
                foldover=request.foldover,
                foldover_factor=request.foldover_factor,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-fractional-factorial-auto-analysis",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def analyze_automatic_fractional_doe(
        request: AutomaticFractionalFactorialAnalysisRunRequest,
        response: Response,
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            analyze_automatic_fractional_factorial_2level(
                factors,
                request.responses,
                response_name=request.response_name,
                runs=request.runs,
                minimum_resolution=request.minimum_resolution,
                block_generators=request.block_generators,
                replicates=request.replicates,
                foldover=request.foldover,
                foldover_factor=request.foldover_factor,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-plackett-burman",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_plackett_burman_doe(
        request: PlackettBurmanRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            plackett_burman_design(
                factors,
                runs=request.runs,
                replicates=request.replicates,
                center_points=request.center_points,
                randomize=request.randomize,
                seed=request.seed,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-plackett-burman-analysis",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def analyze_plackett_burman_doe(
        request: PlackettBurmanAnalysisRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        stored = _save_run(
            repository,
            request.run_id,
            analyze_plackett_burman(
                factors,
                request.responses,
                response_name=request.response_name,
                runs=request.runs,
                replicates=request.replicates,
                center_points=request.center_points,
                randomize=request.randomize,
                seed=request.seed,
                alpha=request.alpha,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-response-surface-optimizer",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def optimize_response_surface(
        request: ResponseSurfaceOptimizerRunRequest, response: Response
    ) -> StoredRunResponse:
        stored = _save_run(
            repository,
            request.run_id,
            optimize_response_surface_desirability(
                [FactorDefinition(**factor.model_dump()) for factor in request.factors],
                [ResponseObjective(**objective.model_dump()) for objective in request.objectives],
                design_kind=request.design,
                design_type=request.design_type,
                center_points=request.center_points,
                replicates=request.replicates,
                randomize=request.randomize,
                seed=request.seed,
                factor_constraints={name: constraint.model_dump() for name, constraint in request.factor_constraints.items()},
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/doe-response-optimizer",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def optimize_doe_responses(
        request: FullFactorialOptimizerRunRequest, response: Response
    ) -> StoredRunResponse:
        factors = [FactorDefinition(**factor.model_dump()) for factor in request.factors]
        objectives = [
            ResponseObjective(**objective.model_dump())
            for objective in request.objectives
        ]
        stored = _save_run(
            repository,
            request.run_id,
            optimize_full_factorial_desirability(
                factors,
                objectives,
                replicates=request.replicates,
                center_points=request.center_points,
                randomize=request.randomize,
                seed=request.seed,
                interaction_order=request.interaction_order,
                factor_constraints={
                    name: constraint.model_dump()
                    for name, constraint in request.factor_constraints.items()
                },
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/gage-rr-crossed",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_gage_rr(request: GageRrCrossedRunRequest, response: Response) -> StoredRunResponse:
        records = [MeasurementRecord(**record.model_dump()) for record in request.records]
        stored = _save_run(
            repository,
            request.run_id,
            gage_rr_crossed(
                records, study_variation_multiplier=request.study_variation_multiplier, tolerance=request.tolerance
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/gage-rr-crossed-reml",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_gage_rr_reml(
        request: GageRrRemlRunRequest, response: Response
    ) -> StoredRunResponse:
        records = [MeasurementRecord(**record.model_dump()) for record in request.records]
        stored = _save_run(
            repository,
            request.run_id,
            gage_rr_crossed_reml(
                records,
                study_variation_multiplier=request.study_variation_multiplier,
                confidence_level=request.confidence_level,
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/gage-rr-nested",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_nested_gage_rr(
        request: NestedGageRrRunRequest, response: Response
    ) -> StoredRunResponse:
        records = [MeasurementRecord(**record.model_dump()) for record in request.records]
        stored = _save_run(
            repository,
            request.run_id,
            gage_rr_nested(
                records, study_variation_multiplier=request.study_variation_multiplier
            ),
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/attribute-agreement",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_attribute_agreement(request: AttributeAgreementRunRequest, response: Response) -> StoredRunResponse:
        records = [AttributeAssessmentRecord(**record.model_dump()) for record in request.records]
        stored = _save_run(repository, request.run_id, attribute_agreement(records))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.post(
        "/v1/analysis-runs/gage-bias-linearity",
        status_code=201,
        response_model=StoredRunResponse,
    )
    def run_gage_bias_linearity(
        request: BiasLinearityRunRequest, response: Response
    ) -> StoredRunResponse:
        records = [BiasLinearityRecord(**record.model_dump()) for record in request.records]
        stored = _save_run(repository, request.run_id, gage_bias_linearity(records))
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.get("/v1/analysis-runs/{run_id}", response_model=StoredRunResponse)
    def get_run(run_id: RunId, response: Response) -> StoredRunResponse:
        stored = repository.load(ANALYSIS_RUNS, run_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _response(stored)

    @app.get(
        "/v1/analysis-runs/{run_id}/report",
        response_model=DoeAnalysisReportResponse,
    )
    def get_doe_report(
        run_id: RunId,
        response: Response,
        template_id: Annotated[str, Query(pattern=r"^(standard|customer_review|regulatory_review)$")] = "standard",
    ) -> dict[str, Any]:
        report = build_doe_report(repository.load(ANALYSIS_RUNS, run_id), template_id=template_id)
        response.headers["ETag"] = f'"{report["report_digest"]}"'
        return report

    @app.get("/v1/analysis-runs/{run_id}/msa-report", response_model=DoeAnalysisReportResponse)
    def get_msa_report(
        run_id: RunId,
        response: Response,
        template_id: Annotated[str, Query(pattern=r"^(standard|customer_review|regulatory_review)$")] = "standard",
    ) -> dict[str, Any]:
        report = build_msa_report(repository.load(ANALYSIS_RUNS, run_id), template_id=template_id)
        response.headers["ETag"] = f'"{report["report_digest"]}"'
        return report

    @app.get("/v1/analysis-runs/{run_id}/msa-report.html")
    def get_msa_report_html(run_id: RunId) -> Response:
        report = build_msa_report(repository.load(ANALYSIS_RUNS, run_id))
        return Response(content=render_doe_report_html(report), media_type="text/html", headers={"Content-Disposition": f'attachment; filename="{run_id}-msa-report.html"', "ETag": f'"{report["report_digest"]}"'})

    @app.get("/v1/analysis-runs/{run_id}/msa-report.xlsx")
    def get_msa_report_xlsx(run_id: RunId) -> Response:
        report = build_msa_report(repository.load(ANALYSIS_RUNS, run_id))
        return Response(content=render_doe_report_xlsx(report), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="{run_id}-msa-report.xlsx"', "ETag": f'"{report["report_digest"]}"'})

    @app.get("/v1/analysis-runs/{run_id}/msa-report.pdf")
    def get_msa_report_pdf(run_id: RunId) -> Response:
        report = build_msa_report(repository.load(ANALYSIS_RUNS, run_id))
        return Response(content=render_doe_report_pdf(report), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{run_id}-msa-report.pdf"', "ETag": f'"{report["report_digest"]}"'})

    @app.get("/v1/analysis-runs/{run_id}/msa-report.svg")
    def get_msa_report_svg(run_id: RunId) -> Response:
        report = build_msa_report(repository.load(ANALYSIS_RUNS, run_id))
        figures = render_doe_report_figures(report)
        if not figures:
            raise AnalysisInputError("msa_figure_unavailable", "This MSA result has no SVG-compatible figure data.", "run_id")
        name, content = next(iter(sorted(figures.items())))
        return Response(content=content, media_type="image/svg+xml", headers={"Content-Disposition": f'attachment; filename="{run_id}-{name.rsplit('/', 1)[-1]}"', "ETag": f'"{report["report_digest"]}"'})

    @app.get("/v1/analysis-runs/{run_id}/report.html")
    def get_doe_report_html(
        run_id: RunId,
        template_id: Annotated[str, Query(pattern=r"^(standard|customer_review|regulatory_review)$")] = "standard",
    ) -> Response:
        report = build_doe_report(repository.load(ANALYSIS_RUNS, run_id), template_id=template_id)
        return Response(
            content=render_doe_report_html(report),
            media_type="text/html",
            headers={
                "Content-Disposition": f'attachment; filename="{run_id}-doe-report.html"',
                "ETag": f'"{report["report_digest"]}"',
            },
        )

    @app.get("/v1/analysis-runs/{run_id}/report.xlsx")
    def get_doe_report_xlsx(
        run_id: RunId,
        template_id: Annotated[str, Query(pattern=r"^(standard|customer_review|regulatory_review)$")] = "standard",
    ) -> Response:
        report = build_doe_report(repository.load(ANALYSIS_RUNS, run_id), template_id=template_id)
        return Response(
            content=render_doe_report_xlsx(report),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f'attachment; filename="{run_id}-doe-report.xlsx"',
                "ETag": f'"{report["report_digest"]}"',
            },
        )

    @app.get("/v1/analysis-runs/{run_id}/report.pdf")
    def get_doe_report_pdf(
        run_id: RunId,
        template_id: Annotated[str, Query(pattern=r"^(standard|customer_review|regulatory_review)$")] = "standard",
    ) -> Response:
        report = build_doe_report(repository.load(ANALYSIS_RUNS, run_id), template_id=template_id)
        return Response(content=render_doe_report_pdf(report), media_type="application/pdf", headers={
            "Content-Disposition": f'attachment; filename="{run_id}-doe-report.pdf"', "ETag": f'"{report["report_digest"]}"',
        })

    @app.get("/v1/analysis-runs/{run_id}/export")
    def export_doe_report(
        run_id: RunId,
        template_id: Annotated[str, Query(pattern=r"^(standard|customer_review|regulatory_review)$")] = "standard",
    ) -> Response:
        report = build_doe_report(repository.load(ANALYSIS_RUNS, run_id), template_id=template_id)
        return Response(
            content=export_doe_report_zip(report),
            media_type="application/zip",
            headers={
                "Content-Disposition": f'attachment; filename="{run_id}-doe-export.zip"',
                "ETag": f'"{report["report_digest"]}"',
            },
        )

    @app.get("/v1/analysis-runs")
    def list_runs(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[str | None, Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(
            ANALYSIS_RUNS, after=after, limit=limit + 1
        )
        has_more = len(stored) > limit
        page = stored[:limit]
        return {
            "items": [_response(item).model_dump() for item in page],
            "next_after": page[-1].key if has_more and page else None,
        }

    @app.post("/v1/quality-metrics", status_code=201)
    def create_quality_metric(
        request: CreateQualityMetricRequest, response: Response
    ) -> dict[str, Any]:
        run = repository.load(ANALYSIS_RUNS, request.run_id)
        result = run.document.get("result")
        if not isinstance(result, dict):
            raise DocumentStoreError(
                f"Stored analysis Run {request.run_id} does not match its owned format."
            )
        metric = create_quality_metric_snapshot(
            metric_id=request.metric_id,
            name=request.name,
            unit=request.unit,
            run_id=run.key,
            run_etag=run.etag,
            result=result,
            value_path=request.value_path,
            refresh_cycle=request.refresh_cycle,
            owner_ref=request.owner_ref,
            captured_at=datetime.now(UTC).isoformat(),
            lower_warning=request.lower_warning,
            lower_critical=request.lower_critical,
            upper_warning=request.upper_warning,
            upper_critical=request.upper_critical,
        )
        stored = repository.save(
            QUALITY_METRICS,
            request.metric_id,
            {"kind": "quality_metric_snapshot", "metric_id": request.metric_id,
             "metric": metric.to_dict()},
            expected_version=0,
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return {
            "metric_id": stored.key,
            "storage_version": stored.storage_version,
            "etag": stored.etag,
            "metric": stored.document["metric"],
        }

    @app.get("/v1/quality-metrics")
    def list_quality_metrics(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[str | None, Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(QUALITY_METRICS, after=after, limit=limit + 1)
        has_more = len(stored) > limit
        page = stored[:limit]
        return {
            "items": [{
                "metric_id": item.key,
                "storage_version": item.storage_version,
                "etag": item.etag,
                "metric": item.document["metric"],
            } for item in page],
            "next_after": page[-1].key if has_more and page else None,
        }

    @app.post("/v1/defect-analyses", status_code=201)
    def create_defect_analysis_document(
        request: CreateDefectAnalysisRequest, response: Response
    ) -> dict[str, Any]:
        source, categories = _defect_source_and_categories(
            repository, request.source_check_sheet_id, request.categories
        )
        analysis = create_defect_analysis(
            analysis_id=request.analysis_id, title=request.title,
            process_name=request.process_name, period=request.period,
            owner_ref=request.owner_ref, categories=categories, source=source,
        )
        stored = _save_defect_analysis(repository, analysis, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _defect_response(stored, analysis)

    @app.get("/v1/defect-analyses/{analysis_id}")
    def get_defect_analysis_document(
        analysis_id: RunId, response: Response
    ) -> dict[str, Any]:
        stored, analysis = _load_defect_analysis(repository, analysis_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _defect_response(stored, analysis)

    @app.put("/v1/defect-analyses/{analysis_id}")
    def revise_defect_analysis_document(
        analysis_id: RunId,
        request: ReviseDefectAnalysisRequest,
        response: Response,
    ) -> dict[str, Any]:
        _stored, previous = _load_defect_analysis(repository, analysis_id)
        if request.analysis_id is not None and request.analysis_id != analysis_id:
            raise DefectAnalysisInputError(
                "analysis_id_mismatch", "Body analysis_id must match the path.", "analysis_id"
            )
        source, categories = _defect_source_and_categories(
            repository, request.source_check_sheet_id, request.categories
        )
        analysis = revise_defect_analysis(
            previous, title=request.title, process_name=request.process_name,
            period=request.period, owner_ref=request.owner_ref,
            categories=categories, source=source,
        )
        stored = _save_defect_analysis(
            repository, analysis, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _defect_response(stored, analysis)

    @app.get("/v1/defect-analyses")
    def list_defect_analyses(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[str | None, Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(DEFECT_ANALYSES, after=after, limit=limit + 1)
        has_more = len(stored) > limit
        page = stored[:limit]
        items = []
        for item in page:
            analysis = DefectAnalysisSnapshot.from_dict(item.document["analysis"])
            items.append(_defect_response(item, analysis))
        return {"items": items, "next_after": page[-1].key if has_more and page else None}

    @app.post(
        "/v1/worksheets/import-csv",
        status_code=201,
        response_model=StoredWorksheetResponse,
    )
    def import_worksheet_csv(
        request: ImportCsvWorksheetRequest, response: Response
    ) -> StoredWorksheetResponse:
        try:
            source_bytes = base64.b64decode(request.content_base64, validate=True)
        except (binascii.Error, ValueError) as error:
            raise AnalysisInputError(
                "invalid_base64", "CSV content is not valid base64.", "content_base64"
            ) from error
        if len(source_bytes) > 20_000_000:
            raise AnalysisInputError(
                "dataset_too_large",
                "CSV upload supports at most 20,000,000 bytes.",
                "content_base64",
            )
        dataset = import_csv_bytes(
            source_bytes,
            location=request.file_name,
            type_hints=request.type_hints,
            missing_tokens=request.missing_tokens,
        )
        _ensure_dataset(repository, dataset)
        worksheet = create_worksheet(dataset, name=request.worksheet_name)
        stored = _save_worksheet(repository, worksheet, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _worksheet_response(stored, dataset=dataset)

    @app.get("/v1/external-sql/profiles")
    def list_external_sql_profiles() -> dict[str, object]:
        return {
            "items": [
                profile.to_public_dict()
                for _, profile in sorted(approved_external_sql_profiles.items())
            ]
        }

    @app.post("/v1/worksheets/import-external-postgres", status_code=201, response_model=StoredWorksheetResponse)
    def import_approved_postgres_worksheet(request: ImportExternalPostgresWorksheetRequest, response: Response) -> StoredWorksheetResponse:
        profile = approved_external_sql_profiles.get(request.profile_id)
        if profile is None:
            raise AnalysisInputError("external_sql_profile_not_found", "The requested external SQL profile is not approved.", "profile_id")
        dataset = import_approved_postgres_table(profile, WindowsCredentialManager(), type_hints=request.type_hints, missing_tokens=request.missing_tokens)
        _ensure_dataset(repository, dataset)
        worksheet = create_worksheet(dataset, name=request.worksheet_name)
        stored = _save_worksheet(repository, worksheet, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _worksheet_response(stored, dataset=dataset)

    @app.post(
        "/v1/worksheets/import-xlsx",
        status_code=201,
        response_model=StoredWorksheetResponse,
    )
    def import_worksheet_xlsx(
        request: ImportXlsxWorksheetRequest, response: Response
    ) -> StoredWorksheetResponse:
        try:
            source_bytes = base64.b64decode(request.content_base64, validate=True)
        except (binascii.Error, ValueError) as error:
            raise AnalysisInputError(
                "invalid_base64", "XLSX content is not valid base64.", "content_base64"
            ) from error
        if len(source_bytes) > 20_000_000:
            raise AnalysisInputError(
                "dataset_too_large",
                "XLSX upload supports at most 20,000,000 bytes.",
                "content_base64",
            )
        dataset = import_xlsx_bytes(
            source_bytes,
            location=request.file_name,
            sheet_name=request.sheet_name,
            type_hints=request.type_hints,
            missing_tokens=request.missing_tokens,
        )
        _ensure_dataset(repository, dataset)
        worksheet = create_worksheet(dataset, name=request.worksheet_name)
        stored = _save_worksheet(repository, worksheet, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _worksheet_response(stored, dataset=dataset)

    @app.post(
        "/v1/worksheets/import-parquet",
        status_code=201,
        response_model=StoredWorksheetResponse,
    )
    def import_worksheet_parquet(
        request: ImportParquetWorksheetRequest, response: Response
    ) -> StoredWorksheetResponse:
        try:
            source_bytes = base64.b64decode(request.content_base64, validate=True)
        except (binascii.Error, ValueError) as error:
            raise AnalysisInputError(
                "invalid_base64", "Parquet content is not valid base64.", "content_base64"
            ) from error
        dataset = import_parquet_bytes(
            source_bytes,
            location=request.file_name,
            type_hints=request.type_hints,
        )
        _ensure_dataset(repository, dataset)
        worksheet = create_worksheet(dataset, name=request.worksheet_name)
        stored = _save_worksheet(repository, worksheet, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _worksheet_response(stored, dataset=dataset)

    @app.post(
        "/v1/worksheets/import-sqlite",
        status_code=201,
        response_model=StoredWorksheetResponse,
    )
    def import_worksheet_sqlite(
        request: ImportSqliteWorksheetRequest, response: Response
    ) -> StoredWorksheetResponse:
        try:
            source_bytes = base64.b64decode(request.content_base64, validate=True)
        except (binascii.Error, ValueError) as error:
            raise AnalysisInputError(
                "invalid_base64", "SQLite content is not valid base64.", "content_base64"
            ) from error
        dataset = import_sqlite_bytes(
            source_bytes,
            location=request.file_name,
            table_name=request.table_name,
            type_hints=request.type_hints,
        )
        _ensure_dataset(repository, dataset)
        worksheet = create_worksheet(dataset, name=request.worksheet_name)
        stored = _save_worksheet(repository, worksheet, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _worksheet_response(stored, dataset=dataset)

    @app.get("/v1/worksheets")
    def list_worksheets(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[
            str | None,
            Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$"),
        ] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(WORKSHEETS, after=after, limit=limit + 1)
        has_more = len(stored) > limit
        page = stored[:limit]
        return {
            "items": [_worksheet_response(item).model_dump() for item in page],
            "next_after": page[-1].key if has_more and page else None,
        }

    @app.get("/v1/worksheets/{worksheet_id}", response_model=StoredWorksheetResponse)
    def get_worksheet(
        worksheet_id: RunId, response: Response
    ) -> StoredWorksheetResponse:
        stored, _worksheet = _load_worksheet(repository, worksheet_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _worksheet_response(stored)

    @app.patch(
        "/v1/worksheets/{worksheet_id}/cells",
        response_model=StoredWorksheetResponse,
    )
    def replace_cell(
        worksheet_id: RunId,
        request: ReplaceWorksheetCellRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        revised = replace_worksheet_cell(
            worksheet,
            row_index=request.row_index,
            column_name=request.column_name,
            value=request.value,
        )
        saved = _save_worksheet(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/worksheets/{worksheet_id}/filter-rows",
        response_model=StoredWorksheetResponse,
    )
    def filter_rows(
        worksheet_id: RunId,
        request: FilterWorksheetRowsRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        revised = filter_worksheet_rows(
            worksheet,
            column_name=request.column_name,
            operator=request.operator,
            value=request.value,
        )
        saved = _save_worksheet(repository, revised, expected_version=request.expected_storage_version)
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/worksheets/{worksheet_id}/sort-rows",
        response_model=StoredWorksheetResponse,
    )
    def sort_rows(
        worksheet_id: RunId,
        request: SortWorksheetRowsRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        revised = sort_worksheet_rows(
            worksheet,
            column_name=request.column_name,
            descending=request.descending,
        )
        saved = _save_worksheet(repository, revised, expected_version=request.expected_storage_version)
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/worksheets/{worksheet_id}/select-columns",
        response_model=StoredWorksheetResponse,
    )
    def select_columns(
        worksheet_id: RunId,
        request: SelectWorksheetColumnsRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        revised = select_worksheet_columns(worksheet, column_names=request.column_names)
        saved = _save_worksheet(repository, revised, expected_version=request.expected_storage_version)
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/worksheets/{worksheet_id}/rename-column",
        response_model=StoredWorksheetResponse,
    )
    def rename_column(
        worksheet_id: RunId,
        request: RenameWorksheetColumnRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        revised = rename_worksheet_column(
            worksheet,
            column_name=request.column_name,
            new_column_name=request.new_column_name,
        )
        saved = _save_worksheet(repository, revised, expected_version=request.expected_storage_version)
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/worksheets/{worksheet_id}/derived-columns",
        response_model=StoredWorksheetResponse,
    )
    def add_derived_column(
        worksheet_id: RunId,
        request: AddDerivedNumericColumnRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        revised = add_derived_numeric_column(
            worksheet,
            column_name=request.column_name,
            source_column=request.source_column,
            operation=request.operation,
            operand_column=request.operand_column,
            operand_constant=request.operand_constant,
        )
        saved = _save_worksheet(repository, revised, expected_version=request.expected_storage_version)
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/worksheets/{worksheet_id}/inner-join",
        response_model=StoredWorksheetResponse,
    )
    def inner_join_rows(
        worksheet_id: RunId,
        request: InnerJoinWorksheetRequest,
        response: Response,
    ) -> StoredWorksheetResponse:
        _stored, worksheet = _load_worksheet(repository, worksheet_id)
        _right_stored, right_worksheet = _load_worksheet(repository, request.right_worksheet_id)
        revised = inner_join_worksheet(
            worksheet,
            right_worksheet=right_worksheet,
            left_column=request.left_column,
            right_column=request.right_column,
        )
        saved = _save_worksheet(repository, revised, expected_version=request.expected_storage_version)
        response.headers["ETag"] = f'"{saved.etag}"'
        return _worksheet_response(saved)

    @app.post(
        "/v1/spc/check-sheets",
        status_code=201,
        response_model=StoredCheckSheetResponse,
    )
    def create_spc_check_sheet(
        request: CreateCheckSheetRequest, response: Response
    ) -> StoredCheckSheetResponse:
        sheet = create_check_sheet(
            sheet_id=request.sheet_id,
            title=request.title,
            process_name=request.process_name,
            category_label=request.category_label,
        )
        stored = _save_check_sheet(repository, sheet, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _check_sheet_response(stored, sheet)

    @app.get(
        "/v1/spc/check-sheets/{sheet_id}", response_model=StoredCheckSheetResponse
    )
    def get_spc_check_sheet(
        sheet_id: RunId, response: Response
    ) -> StoredCheckSheetResponse:
        stored, sheet = _load_check_sheet(repository, sheet_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _check_sheet_response(stored, sheet)

    @app.post(
        "/v1/spc/check-sheets/{sheet_id}/records",
        response_model=StoredCheckSheetResponse,
    )
    def add_spc_check_sheet_record(
        sheet_id: RunId,
        request: AddCheckSheetRecordRequest,
        response: Response,
    ) -> StoredCheckSheetResponse:
        _stored, sheet = _load_check_sheet(repository, sheet_id)
        revised = add_check_sheet_record(
            sheet,
            record_id=request.record_id,
            category=request.category,
            count=request.count,
            observed_at=request.observed_at,
            location=request.location,
            shift=request.shift,
            lot=request.lot,
            note=request.note,
        )
        saved = _save_check_sheet(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _check_sheet_response(saved, revised)

    @app.post(
        "/v1/spc/fishbone-diagrams",
        status_code=201,
        response_model=StoredFishboneResponse,
    )
    def create_spc_fishbone(
        request: CreateFishboneRequest, response: Response
    ) -> StoredFishboneResponse:
        diagram = create_fishbone(
            diagram_id=request.diagram_id,
            title=request.title,
            process_name=request.process_name,
            problem_statement=request.problem_statement,
            categories=tuple(
                (category.category_id, category.name)
                for category in request.categories
            ),
        )
        stored = _save_fishbone(repository, diagram, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _fishbone_response(stored, diagram)

    @app.get(
        "/v1/spc/fishbone-diagrams/{diagram_id}",
        response_model=StoredFishboneResponse,
    )
    def get_spc_fishbone(
        diagram_id: RunId, response: Response
    ) -> StoredFishboneResponse:
        stored, diagram = _load_fishbone(repository, diagram_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _fishbone_response(stored, diagram)

    @app.post(
        "/v1/spc/fishbone-diagrams/{diagram_id}/causes",
        response_model=StoredFishboneResponse,
    )
    def add_spc_fishbone_cause(
        diagram_id: RunId,
        request: AddFishboneCauseRequest,
        response: Response,
    ) -> StoredFishboneResponse:
        _stored, diagram = _load_fishbone(repository, diagram_id)
        revised = add_fishbone_cause(
            diagram,
            category_id=request.category_id,
            cause_id=request.cause_id,
            text=request.text,
            evidence_refs=request.evidence_refs,
            selected_for_verification=request.selected_for_verification,
        )
        saved = _save_fishbone(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fishbone_response(saved, revised)

    @app.post(
        "/v1/fmea-action-priority-policies",
        status_code=201,
        response_model=StoredActionPriorityPolicyResponse,
    )
    def create_action_priority_policy(
        request: CreateActionPriorityPolicyRequest,
        response: Response,
    ) -> StoredActionPriorityPolicyResponse:
        policy = ActionPriorityPolicy(
            policy_id=request.policy_id,
            standard_version=request.standard_version,
            entries=tuple(
                ActionPriorityEntry(**entry.model_dump()) for entry in request.entries
            ),
        )
        stored = repository.save(
            FMEA_AP_POLICIES,
            policy.policy_key,
            {"kind": "fmea_action_priority_policy", "policy": policy.to_dict()},
            expected_version=0,
        )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _action_priority_policy_response(stored)

    @app.get("/v1/fmea-action-priority-policies")
    def list_action_priority_policies(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[str | None, Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(
            FMEA_AP_POLICIES, after=after, limit=limit + 1
        )
        has_more = len(stored) > limit
        page = stored[:limit]
        return {
            "items": [
                _action_priority_policy_response(item).model_dump() for item in page
            ],
            "next_after": page[-1].key if has_more and page else None,
        }

    @app.get(
        "/v1/fmea-action-priority-policies/{policy_key}",
        response_model=StoredActionPriorityPolicyResponse,
    )
    def get_action_priority_policy(
        policy_key: RunId, response: Response
    ) -> StoredActionPriorityPolicyResponse:
        stored, _policy = _load_action_priority_policy(repository, policy_key)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _action_priority_policy_response(stored)

    @app.post("/v1/dmaic-projects", status_code=201, response_model=StoredDmaicProjectResponse)
    def create_dmaic_project(
        request: CreateDmaicProjectRequest, response: Response
    ) -> StoredDmaicProjectResponse:
        project = create_project(**request.model_dump())
        stored = _save_dmaic_project(repository, project, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_project_response(stored)

    @app.get("/v1/dmaic-projects")
    def list_dmaic_projects(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[str | None, Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(DMAIC_PROJECTS, after=after, limit=limit + 1)
        has_more = len(stored) > limit
        page = stored[:limit]
        return {
            "items": [_dmaic_project_response(item).model_dump() for item in page],
            "next_after": page[-1].key if has_more and page else None,
        }

    @app.get("/v1/dmaic-projects/{project_id}", response_model=StoredDmaicProjectResponse)
    def get_dmaic_project(project_id: RunId, response: Response) -> StoredDmaicProjectResponse:
        stored, _project = _load_dmaic_project(repository, project_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_project_response(stored)

    @app.get("/v1/dmaic-projects/{project_id}/report.docx")
    def get_dmaic_project_docx(project_id: RunId) -> Response:
        stored, project = _load_dmaic_project(repository, project_id)
        report = build_dmaic_report(
            project=project.to_dict(), storage_version=stored.storage_version, etag=stored.etag
        )
        return Response(
            content=render_dmaic_report_docx(report),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{project_id}-dmaic-report.docx"', "ETag": f'"{report["report_digest"]}"'},
        )

    @app.get("/v1/dmaic-projects/{project_id}/report.pdf")
    def get_dmaic_project_pdf(project_id: RunId) -> Response:
        stored, project = _load_dmaic_project(repository, project_id)
        report = build_dmaic_report(
            project=project.to_dict(), storage_version=stored.storage_version, etag=stored.etag
        )
        pdf_report = {
            "run": {"run_id": project_id},
            "analysis": {"analysis_type": "dmaic.project", "engine_version": "document", "input_digest": project.digest},
            "template": {"name": "DMAIC 프로젝트 검토", "intended_use": "프로젝트 개정과 근거를 검토합니다.", "review_fields": []},
            "parameters": {"project_revision": report["project_revision"], "storage_version": stored.storage_version},
            "diagnostics": {"evidence_reference_count": len(report["evidence_references"])},
            "tables": [{"name": "evidence_references", "columns": ["path", "run_id", "etag_or_digest"], "row_count": len(report["evidence_references"]), "rows": [dict(zip(("path", "run_id", "etag_or_digest"), row, strict=True)) for row in report["evidence_references"]]}],
            "plots": {}, "figures": [], "assumptions": [], "warnings": [], "provenance": [], "limitations": report["limitations"], "report_digest": report["report_digest"],
        }
        return Response(content=render_doe_report_pdf(pdf_report), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{project_id}-dmaic-report.pdf"', "ETag": f'"{report["report_digest"]}"'})

    @app.post(
        "/v1/dmaic-projects/{project_id}/charters",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_charter(
        project_id: RunId, request: SaveDmaicCharterRequest, response: Response
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, charter = save_charter(
            project,
            business_case=request.business_case,
            problem_statement=request.problem_statement,
            scope_in=tuple(request.scope_in),
            scope_out=tuple(request.scope_out),
            success_metrics=tuple(request.success_metrics),
            team_refs=tuple(request.team_refs),
            budget=request.budget,
            milestones=tuple(request.milestones),
            risk_refs=tuple(request.risk_refs),
            assumptions_constraints=tuple(request.assumptions_constraints),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_charter(repository, charter)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/charters/{document_id}",
        response_model=StoredDmaicCharterResponse,
    )
    def get_dmaic_charter(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicCharterResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_CHARTERS, document_id)
        charter = _deserialize_dmaic_charter(stored)
        if charter.project_id != project.project_id:
            raise DocumentNotFoundError(f"Document {DMAIC_CHARTERS}/{document_id} does not exist.")
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_charter_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/voice-of-customer-studies",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_voice_of_customer_study(
        project_id: RunId,
        request: SaveDmaicVoiceOfCustomerRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, study = save_voice_of_customer(
            project,
            collection_plan=request.collection_plan,
            data_points=tuple(request.data_points),
            requirements=tuple(request.requirements),
            pain_points=tuple(request.pain_points),
            opportunities=tuple(request.opportunities),
            actions=tuple(request.actions),
            recommendations=tuple(request.recommendations),
            next_steps=tuple(request.next_steps),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_voice_of_customer(repository, study)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/voice-of-customer-studies/{document_id}",
        response_model=StoredDmaicVoiceOfCustomerResponse,
    )
    def get_dmaic_voice_of_customer_study(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicVoiceOfCustomerResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_VOICE_OF_CUSTOMER_STUDIES, document_id)
        study = _deserialize_dmaic_voice_of_customer(stored)
        if study.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_VOICE_OF_CUSTOMER_STUDIES}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_voice_of_customer_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/sipoc-maps",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_sipoc(
        project_id: RunId, request: SaveDmaicSipocRequest, response: Response
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, sipoc = save_sipoc(
            project,
            process_start_boundary=request.process_start_boundary,
            process_end_boundary=request.process_end_boundary,
            suppliers=tuple(request.suppliers),
            inputs=tuple(request.inputs),
            process_steps=tuple(request.process_steps),
            outputs=tuple(request.outputs),
            customers=tuple(request.customers),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_sipoc(repository, sipoc)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/sipoc-maps/{document_id}",
        response_model=StoredDmaicSipocResponse,
    )
    def get_dmaic_sipoc(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicSipocResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_SIPOC_MAPS, document_id)
        sipoc = _deserialize_dmaic_sipoc(stored)
        if sipoc.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_SIPOC_MAPS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_sipoc_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/stakeholder-assessments",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_stakeholder_assessment(
        project_id: RunId,
        request: SaveDmaicStakeholderAssessmentRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, assessment = save_stakeholder_assessment(
            project,
            stakeholders=tuple(item.model_dump() for item in request.stakeholders),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_stakeholder_assessment(repository, assessment)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/stakeholder-assessments/{document_id}",
        response_model=StoredDmaicStakeholderAssessmentResponse,
    )
    def get_dmaic_stakeholder_assessment(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicStakeholderAssessmentResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_STAKEHOLDER_ASSESSMENTS, document_id)
        assessment = _deserialize_dmaic_stakeholder_assessment(stored)
        if assessment.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_STAKEHOLDER_ASSESSMENTS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_stakeholder_assessment_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/problem-definitions",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_problem_definition(
        project_id: RunId,
        request: SaveDmaicProblemDefinitionRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, definition = save_problem_definition(
            project,
            problem_statement=request.problem_statement,
            impact=request.impact,
            current_state=request.current_state,
            target_state=request.target_state,
            timeframe=request.timeframe,
            location_scope=request.location_scope,
            severity=request.severity,
            urgency=request.urgency,
            objectives=tuple(request.objectives),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_problem_definition(repository, definition)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/problem-definitions/{document_id}",
        response_model=StoredDmaicProblemDefinitionResponse,
    )
    def get_dmaic_problem_definition(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicProblemDefinitionResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_PROBLEM_DEFINITIONS, document_id)
        definition = _deserialize_dmaic_problem_definition(stored)
        if definition.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_PROBLEM_DEFINITIONS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_problem_definition_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/measurement-plans",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_measurement_plan(
        project_id: RunId,
        request: SaveDmaicMeasurementPlanRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        evidence = tuple(
            _load_analysis_evidence_reference(repository, run_id).to_dict()
            for run_id in request.analysis_run_ids
        )
        revised, plan = save_measurement_plan(
            project,
            primary_metric=request.primary_metric,
            baseline_value=request.baseline_value,
            target_value=request.target_value,
            data_source=request.data_source,
            collection_method=request.collection_method,
            collection_frequency=request.collection_frequency,
            sampling_method=request.sampling_method,
            population_size=request.population_size,
            sample_size=request.sample_size,
            sampling_rationale=request.sampling_rationale,
            measurement_instrument=request.measurement_instrument,
            measurement_unit=request.measurement_unit,
            measurement_precision=request.measurement_precision,
            calibration_required=request.calibration_required,
            msa_required=request.msa_required,
            analysis_evidence=evidence,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_measurement_plan(repository, plan)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/measurement-plans/{document_id}",
        response_model=StoredDmaicMeasurementPlanResponse,
    )
    def get_dmaic_measurement_plan(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicMeasurementPlanResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_MEASUREMENT_PLANS, document_id)
        plan = _deserialize_dmaic_measurement_plan(stored)
        if plan.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_MEASUREMENT_PLANS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_measurement_plan_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/root-cause-analyses",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_root_cause_analysis(
        project_id: RunId,
        request: SaveDmaicRootCauseAnalysisRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        evidence = tuple(
            _load_analysis_evidence_reference(repository, run_id).to_dict()
            for run_id in request.analysis_run_ids
        )
        revised, analysis = save_root_cause_analysis(
            project,
            problem_statement=request.problem_statement,
            method=request.method,
            candidate_causes=tuple(request.candidate_causes),
            verified_causes=tuple(request.verified_causes),
            next_actions=tuple(request.next_actions),
            analysis_evidence=evidence,
            actor=request.actor,
            occurred_at=request.occurred_at,
            why_chain=tuple(request.why_chain),
        )
        _save_dmaic_root_cause_analysis(repository, analysis)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/root-cause-analyses/{document_id}",
        response_model=StoredDmaicRootCauseAnalysisResponse,
    )
    def get_dmaic_root_cause_analysis(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicRootCauseAnalysisResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_ROOT_CAUSE_ANALYSES, document_id)
        analysis = _deserialize_dmaic_root_cause_analysis(stored)
        if analysis.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_ROOT_CAUSE_ANALYSES}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_root_cause_analysis_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/solution-selections",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_solution_selection(
        project_id: RunId,
        request: SaveDmaicSolutionSelectionRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        evidence = tuple(
            _load_analysis_evidence_reference(repository, run_id).to_dict()
            for run_id in request.analysis_run_ids
        )
        revised, selection = save_solution_selection(
            project,
            problem_statement=request.problem_statement,
            candidate_solutions=tuple(request.candidate_solutions),
            selected_solution=request.selected_solution,
            decision_rationale=request.decision_rationale,
            validation_plan=request.validation_plan,
            analysis_evidence=evidence,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_solution_selection(repository, selection)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/solution-selections/{document_id}",
        response_model=StoredDmaicSolutionSelectionResponse,
    )
    def get_dmaic_solution_selection(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicSolutionSelectionResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_SOLUTION_SELECTIONS, document_id)
        selection = _deserialize_dmaic_solution_selection(stored)
        if selection.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_SOLUTION_SELECTIONS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_solution_selection_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/pilot-plans",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_pilot_plan(
        project_id: RunId,
        request: SaveDmaicPilotPlanRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        evidence = tuple(
            _load_analysis_evidence_reference(repository, run_id).to_dict()
            for run_id in request.analysis_run_ids
        )
        revised, plan = save_pilot_plan(
            project,
            pilot_type=request.pilot_type,
            scope=request.scope,
            study_design=request.study_design,
            sample_plan=request.sample_plan,
            duration=request.duration,
            success_metrics=tuple(request.success_metrics),
            stop_criteria=tuple(request.stop_criteria),
            risk_responses=tuple(request.risk_responses),
            analysis_evidence=evidence,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_pilot_plan(repository, plan)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/pilot-plans/{document_id}",
        response_model=StoredDmaicPilotPlanResponse,
    )
    def get_dmaic_pilot_plan(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicPilotPlanResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_PILOT_PLANS, document_id)
        plan = _deserialize_dmaic_pilot_plan(stored)
        if plan.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_PILOT_PLANS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_pilot_plan_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/cost-benefit-analyses",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_cost_benefit_analysis(
        project_id: RunId,
        request: SaveDmaicCostBenefitAnalysisRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, analysis = save_cost_benefit_analysis(
            project,
            currency=request.currency,
            analysis_months=request.analysis_months,
            costs=tuple(CostBenefitItem(**item.model_dump()) for item in request.costs),
            benefits=tuple(CostBenefitItem(**item.model_dump()) for item in request.benefits),
            assumptions=tuple(request.assumptions),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_cost_benefit_analysis(repository, analysis)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/cost-benefit-analyses/{document_id}",
        response_model=StoredDmaicCostBenefitAnalysisResponse,
    )
    def get_dmaic_cost_benefit_analysis(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicCostBenefitAnalysisResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_COST_BENEFIT_ANALYSES, document_id)
        analysis = _deserialize_dmaic_cost_benefit_analysis(stored)
        if analysis.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_COST_BENEFIT_ANALYSES}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_cost_benefit_analysis_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/implementation-plans",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_implementation_plan(
        project_id: RunId,
        request: SaveDmaicImplementationPlanRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        revised, plan = save_implementation_plan(
            project,
            strategy=request.strategy,
            phases=tuple(item.model_dump() for item in request.phases),
            communication_plan=request.communication_plan,
            quality_plan=request.quality_plan,
            training_plan=request.training_plan,
            completion_criteria=tuple(request.completion_criteria),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_implementation_plan(repository, plan)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/implementation-plans/{document_id}",
        response_model=StoredDmaicImplementationPlanResponse,
    )
    def get_dmaic_implementation_plan(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicImplementationPlanResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_IMPLEMENTATION_PLANS, document_id)
        plan = _deserialize_dmaic_implementation_plan(stored)
        if plan.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_IMPLEMENTATION_PLANS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_implementation_plan_response(stored)

    @app.post(
        "/v1/dmaic-projects/{project_id}/control-handoffs",
        status_code=201,
        response_model=StoredDmaicProjectResponse,
    )
    def create_dmaic_control_handoff(
        project_id: RunId,
        request: SaveDmaicControlHandoffRequest,
        response: Response,
    ) -> StoredDmaicProjectResponse:
        stored, project = _load_dmaic_project(repository, project_id)
        if stored.storage_version != request.expected_storage_version:
            raise DocumentConflictError(
                f"Expected storage version {request.expected_storage_version}; found {stored.storage_version}."
            )
        run_evidence = tuple(
            _load_analysis_evidence_reference(repository, run_id)
            for run_id in request.analysis_run_ids
        )
        unsupported = [
            item.analysis_type for item in run_evidence
            if not (
                item.analysis_type.startswith("spc.")
                or item.analysis_type.startswith("capability.")
            )
        ]
        if unsupported:
            raise DmaicInputError(
                "unsupported_control_evidence",
                "Control handoff accepts only SPC or capability analysis Runs.",
                "analysis_run_ids",
            )
        fmea_stored, fmea_study = _load_fmea_study(repository, request.fmea_study_id)
        available_control_ids = {item.control_id for item in fmea_study.control_plan_items}
        missing_control_ids = [
            control_id for control_id in request.fmea_control_ids
            if control_id not in available_control_ids
        ]
        if missing_control_ids:
            raise DmaicInputError(
                "fmea_control_not_found",
                "One or more selected FMEA control-plan items do not exist in the stored study.",
                "fmea_control_ids",
            )
        revised, handoff = save_control_handoff(
            project,
            monitoring_plan=request.monitoring_plan,
            review_frequency=request.review_frequency,
            effectiveness_criteria=tuple(request.effectiveness_criteria),
            reaction_plans=tuple(item.model_dump() for item in request.reaction_plans),
            fmea_control_plan={
                "study_id": fmea_study.study_id,
                "study_etag": fmea_stored.etag,
                "study_digest": fmea_study.digest,
                "control_ids": tuple(request.fmea_control_ids),
            },
            analysis_evidence=tuple(item.to_dict() for item in run_evidence),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        _save_dmaic_control_handoff(repository, handoff)
        saved = _save_dmaic_project(
            repository, revised, expected_version=request.expected_storage_version
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _dmaic_project_response(saved)

    @app.get(
        "/v1/dmaic-projects/{project_id}/control-handoffs/{document_id}",
        response_model=StoredDmaicControlHandoffResponse,
    )
    def get_dmaic_control_handoff(
        project_id: RunId, document_id: RunId, response: Response
    ) -> StoredDmaicControlHandoffResponse:
        _stored_project, project = _load_dmaic_project(repository, project_id)
        stored = repository.load(DMAIC_CONTROL_HANDOFFS, document_id)
        handoff = _deserialize_dmaic_control_handoff(stored)
        if handoff.project_id != project.project_id:
            raise DocumentNotFoundError(
                f"Document {DMAIC_CONTROL_HANDOFFS}/{document_id} does not exist."
            )
        response.headers["ETag"] = f'"{stored.etag}"'
        return _dmaic_control_handoff_response(stored)

    @app.post("/v1/fmea-studies", status_code=201, response_model=StoredFmeaStudyResponse)
    def create_study(
        request: CreateFmeaStudyRequest, response: Response
    ) -> StoredFmeaStudyResponse:
        study = create_fmea_study(
            study_id=request.study_id,
            name=request.name,
            study_type=request.study_type,
            standard_version=request.standard_version,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        stored = _save_fmea_study(repository, study, expected_version=0)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _fmea_response(stored)

    @app.get("/v1/fmea-studies")
    def list_fmea_studies(
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        after: Annotated[str | None, Query(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")] = None,
    ) -> dict[str, Any]:
        stored = repository.list_documents(FMEA_STUDIES, after=after, limit=limit + 1)
        has_more = len(stored) > limit
        page = stored[:limit]
        return {
            "items": [_fmea_response(item).model_dump() for item in page],
            "next_after": page[-1].key if has_more and page else None,
        }

    @app.get("/v1/fmea-studies/{study_id}", response_model=StoredFmeaStudyResponse)
    def get_fmea_study(study_id: RunId, response: Response) -> StoredFmeaStudyResponse:
        stored, _study = _load_fmea_study(repository, study_id)
        response.headers["ETag"] = f'"{stored.etag}"'
        return _fmea_response(stored)

    @app.get("/v1/fmea-studies/{study_id}/report")
    def get_fmea_study_report(study_id: RunId, response: Response) -> dict[str, Any]:
        _stored, study = _load_fmea_study(repository, study_id)
        report = build_study_report(
            study, evidence_checks=_check_fmea_analysis_evidence(repository, study)
        )
        response.headers["ETag"] = f'"{input_digest(report)}"'
        return report

    def _fmea_export_report(study_id: RunId) -> dict[str, Any]:
        _stored, study = _load_fmea_study(repository, study_id)
        review = build_study_report(study, evidence_checks=_check_fmea_analysis_evidence(repository, study))
        return project_fmea_review_report(review)

    @app.get("/v1/fmea-studies/{study_id}/report.html")
    def get_fmea_study_report_html(study_id: RunId) -> Response:
        report = _fmea_export_report(study_id)
        return Response(content=render_doe_report_html(report), media_type="text/html", headers={"Content-Disposition": f'attachment; filename="{study_id}-fmea-report.html"', "ETag": f'"{report["report_digest"]}"'})

    @app.get("/v1/fmea-studies/{study_id}/report.xlsx")
    def get_fmea_study_report_xlsx(study_id: RunId) -> Response:
        report = _fmea_export_report(study_id)
        return Response(content=render_doe_report_xlsx(report), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="{study_id}-fmea-report.xlsx"', "ETag": f'"{report["report_digest"]}"'})

    @app.get("/v1/fmea-studies/{study_id}/report.pdf")
    def get_fmea_study_report_pdf(study_id: RunId) -> Response:
        report = _fmea_export_report(study_id)
        return Response(content=render_doe_report_pdf(report), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{study_id}-fmea-report.pdf"', "ETag": f'"{report["report_digest"]}"'})

    @app.post(
        "/v1/fmea-studies/{study_id}/action-priority-policy",
        response_model=StoredFmeaStudyResponse,
    )
    def attach_fmea_action_priority_policy(
        study_id: RunId,
        request: AttachActionPriorityPolicyRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        _policy_document, policy = _load_action_priority_policy(
            repository, request.policy_key
        )
        revised = attach_action_priority_policy(
            study,
            policy=policy,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/process-steps",
        response_model=StoredFmeaStudyResponse,
    )
    def add_fmea_process_step(
        study_id: RunId,
        request: AddProcessStepRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        revised = add_process_step(
            study,
            step_id=request.step_id,
            sequence=request.sequence,
            name=request.name,
            operation=request.operation,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/process-characteristics",
        response_model=StoredFmeaStudyResponse,
    )
    def add_fmea_process_characteristic(
        study_id: RunId,
        request: AddProcessCharacteristicRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        revised = add_process_characteristic(
            study,
            characteristic_id=request.characteristic_id,
            process_step_id=request.process_step_id,
            name=request.name,
            characteristic_type=request.characteristic_type,
            specification=request.specification,
            special_classification=request.special_classification,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/failure-analyses",
        response_model=StoredFmeaStudyResponse,
    )
    def add_fmea_failure(
        study_id: RunId,
        request: AddFailureAnalysisRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        policy = _load_attached_action_priority_policy(repository, study)
        revised = add_failure_analysis(
            study,
            item_id=request.item_id,
            structure_element=request.structure_element,
            function=request.function,
            requirement=request.requirement,
            failure_mode=request.failure_mode,
            effect=request.effect,
            cause=request.cause,
            prevention_control=request.prevention_control,
            detection_control=request.detection_control,
            ratings=RiskRatings(**request.ratings.model_dump()),
            actor=request.actor,
            occurred_at=request.occurred_at,
            policy=policy,
            process_step_id=request.process_step_id,
            characteristic_ids=tuple(request.characteristic_ids),
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/control-plan-items",
        response_model=StoredFmeaStudyResponse,
    )
    def add_fmea_control_plan_item(
        study_id: RunId,
        request: AddControlPlanItemRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        revised = add_control_plan_item(
            study,
            control_id=request.control_id,
            phase=request.phase,
            characteristic_id=request.characteristic_id,
            failure_item_ids=tuple(request.failure_item_ids),
            measurement_method=request.measurement_method,
            sample_size=request.sample_size,
            frequency=request.frequency,
            control_method=request.control_method,
            reaction_plan=request.reaction_plan,
            reaction_owner=request.reaction_owner,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/control-plan-items/{control_id}/analysis-evidence",
        response_model=StoredFmeaStudyResponse,
    )
    def link_fmea_control_plan_analysis_evidence(
        study_id: RunId,
        control_id: RunId,
        request: LinkControlPlanAnalysisEvidenceRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        revised = link_control_plan_analysis_evidence(
            study,
            control_id=control_id,
            reference=_load_analysis_evidence_reference(repository, request.run_id),
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/recommended-actions",
        response_model=StoredFmeaStudyResponse,
    )
    def add_fmea_action(
        study_id: RunId,
        request: AddRecommendedActionRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        revised = add_recommended_action(
            study,
            action_id=request.action_id,
            item_id=request.item_id,
            description=request.description,
            owner=request.owner,
            due_date=request.due_date,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/recommended-actions/{action_id}/complete",
        response_model=StoredFmeaStudyResponse,
    )
    def complete_fmea_action(
        study_id: RunId,
        action_id: RunId,
        request: CompleteRecommendedActionRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        policy = _load_attached_action_priority_policy(repository, study)
        revised = complete_action(
            study,
            action_id=action_id,
            result=request.result,
            evidence_refs=tuple(request.evidence_refs),
            revised_ratings=RiskRatings(**request.revised_ratings.model_dump()),
            actor=request.actor,
            occurred_at=request.occurred_at,
            policy=policy,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/submit-review",
        response_model=StoredFmeaStudyResponse,
    )
    def submit_fmea_study(
        study_id: RunId,
        request: FmeaTransitionRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        revised = submit_for_review(
            study,
            actor=request.actor,
            occurred_at=request.occurred_at,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/approve",
        response_model=StoredFmeaStudyResponse,
    )
    def approve_fmea_study(
        study_id: RunId,
        request: ApproveFmeaStudyRequest,
        response: Response,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        if approval_authenticator is None:
            raise ApprovalConfigurationError(
                "Configure a local approval identity before approving studies."
            )
        principal = approval_authenticator.authenticate(
            request.user_id, request.password.get_secret_value()
        )
        authorization_context = approval_authenticator.authorization_context(
            signer_id=principal.user_id,
            prior_actors=tuple(event.actor for event in study.audit_events),
        )
        evidence_checks = _check_fmea_analysis_evidence(repository, study)
        failed_checks = [check for check in evidence_checks if check["status"] != "verified"]
        if failed_checks:
            raise FmeaInputError(
                "unverified_analysis_evidence_blocks_approval",
                "All linked SPC/MSA Runs must match before approval.",
                "analysis_evidence",
            )
        executed_at = datetime.now(UTC).isoformat()
        revised = approve_study(
            study,
            signature=ApprovalSignature(
                signer_id=principal.user_id,
                signer_name=principal.display_name,
                role=principal.role,
                meaning=request.meaning,
                authority=principal.authority,
                authentication_method=principal.authentication_method,
                signed_digest=study.digest,
                executed_at=executed_at,
            ),
            authorization_context=authorization_context,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    @app.post(
        "/v1/fmea-studies/{study_id}/approve-enterprise",
        response_model=StoredFmeaStudyResponse,
    )
    def approve_fmea_study_enterprise(
        study_id: RunId,
        request: EnterpriseApproveFmeaStudyRequest,
        response: Response,
        authorization: Annotated[str | None, Header()] = None,
    ) -> StoredFmeaStudyResponse:
        _stored, study = _load_fmea_study(repository, study_id)
        if enterprise_approval_authenticator is None:
            raise ApprovalConfigurationError(
                "Configure an enterprise IdP verifier and role policy before approving studies."
            )
        principal, claims = enterprise_approval_authenticator.verify(authorization)
        authorization_context = enterprise_approval_authenticator.authorization_context(
            signer_id=principal.user_id,
            prior_actors=tuple(event.actor for event in study.audit_events),
            claims=claims,
        )
        evidence_checks = _check_fmea_analysis_evidence(repository, study)
        if any(check["status"] != "verified" for check in evidence_checks):
            raise FmeaInputError(
                "unverified_analysis_evidence_blocks_approval",
                "All linked SPC/MSA Runs must match before approval.",
                "analysis_evidence",
            )
        executed_at = datetime.now(UTC).isoformat()
        revised = approve_study(
            study,
            signature=ApprovalSignature(
                signer_id=principal.user_id,
                signer_name=principal.display_name,
                role=principal.role,
                meaning=request.meaning,
                authority=principal.authority,
                authentication_method=principal.authentication_method,
                signed_digest=study.digest,
                executed_at=executed_at,
            ),
            authorization_context=authorization_context,
        )
        saved = _save_fmea_study(
            repository,
            revised,
            expected_version=request.expected_storage_version,
        )
        response.headers["ETag"] = f'"{saved.etag}"'
        return _fmea_response(saved)

    return app


def create_local_app(
    storage_root: Path,
    approval_identity_file: Path | None = None,
    *,
    external_sql_profiles: Mapping[str, PostgreSqlProfile] | None = None,
    enterprise_api_authenticator: EnterpriseApprovalAuthenticator | None = None,
    allowed_origins: frozenset[str] = frozenset(),
) -> FastAPI:
    identity_file = approval_identity_file or storage_root / "approval-identities.json"
    authenticator = (
        LocalApprovalAuthenticator.from_file(identity_file) if identity_file.exists() else None
    )
    return create_app(
        AtomicJsonDocumentRepository(storage_root),
        authenticator,
        enterprise_api_authenticator=enterprise_api_authenticator,
        external_sql_profiles=external_sql_profiles,
        allowed_origins=allowed_origins,
    )
