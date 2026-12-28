import type { ResultBundle } from "./types";

export type ParetoRow = {
  rank: number;
  category: string;
  value: number;
  percentage: number;
  cumulative_value: number;
  cumulative_percentage: number;
  vital_few: boolean;
};

export type ParetoView = {
  subject: string;
  metricKind: "frequency" | "cost" | "loss";
  thresholdPercentage: number;
  total: number;
  categoryCount: number;
  vitalFewCount: number;
  rows: ParetoRow[];
  sourceSheetId: string | null;
};

export type CapabilityView = {
  model: "normal" | "nonnormal";
  count: number;
  location: number;
  withinSigma: number | null;
  overallSigma: number | null;
  lowerQuantile: number | null;
  upperQuantile: number | null;
  indices: Record<string, number | null>;
  nonconformance: Record<string, number | null>;
  /** Observations and specification lines from the engine's distribution plot, when present. */
  distribution: { values: number[]; lsl: number | null; usl: number | null; target: number | null } | null;
};

export type MsaAnovaRow = {
  source: string;
  df: number;
  ss: number;
  ms: number | null;
  denominator_source?: string | null;
  f_value?: number | null;
  p_value?: number | null;
  significant?: boolean | null;
};

export type GageRrView = {
  study: { measurement_count: number; part_count: number; operator_count: number; replicates_per_cell: number; grand_mean: number };
  anova: MsaAnovaRow[];
  components: Array<{ source: string; variance: number; study_variation: number; percent_contribution: number | null; percent_study_variation: number | null; percent_tolerance?: number | null; variance_confidence_interval?: { confidence_level: number; lower: number; upper: number } }>;
  ndc: number | null;
  /** USL - LSL when the study was run against a tolerance (%Tolerance column). */
  tolerance: number | null;
};

/** The engine names the shares contribution_percent / study_variation_percent / tolerance_percent;
 * older stored runs and fixtures may use percent_*: read either. */
function msaComponents(rows: unknown[]): GageRrView["components"] {
  const pick = (row: Record<string, unknown>, ...keys: string[]) => {
    for (const key of keys) if (typeof row[key] === "number") return row[key] as number;
    return null;
  };
  return rows.map((raw) => {
    const row = raw as Record<string, unknown>;
    const tolerance = pick(row, "tolerance_percent", "percent_tolerance");
    return {
      ...(row as GageRrView["components"][number]),
      percent_contribution: pick(row, "contribution_percent", "percent_contribution"),
      percent_study_variation: pick(row, "study_variation_percent", "percent_study_variation"),
      ...(tolerance !== null ? { percent_tolerance: tolerance } : {}),
    };
  });
}

export type NestedGageRrView = {
  study: { measurement_count: number; operator_count: number; parts_per_operator: number; replicates_per_part: number; grand_mean: number };
  anova: GageRrView["anova"];
  components: GageRrView["components"];
};

export function toNestedGageRrView(result: ResultBundle | undefined): NestedGageRrView | null {
  if (!result || result.analysis_type !== "msa.gage_rr_nested") return null;
  const study = result.tables.study;
  const anova = result.tables.anova;
  const components = result.tables.variance_components;
  if (!study || !Array.isArray(anova) || !Array.isArray(components)) return null;
  return {
    study: {
      measurement_count: Number(study.measurement_count), operator_count: Number(study.operator_count),
      parts_per_operator: Number(study.parts_per_operator), replicates_per_part: Number(study.replicates_per_part), grand_mean: Number(study.grand_mean),
    },
    anova: anova as NestedGageRrView["anova"], components: msaComponents(components),
  };
}

export type AttributeAgreementView = {
  study: { item_count: number; appraiser_count: number; trials_per_item: number; assessment_count: number; categories: string[] };
  appraisers: Array<{ appraiser: string; items_inspected: number; trials_per_item: number; within_percent: number; within_confidence_interval: { confidence_level: number; lower: number; upper: number }; standard_percent: number; standard_confidence_interval: { confidence_level: number; lower: number; upper: number }; cohen_kappa_vs_standard: number | null }>;
  overall: { all_appraisers_match_standard: number; all_appraisers_standard_percent: number; all_appraisers_standard_confidence_interval: { confidence_level: number; lower: number; upper: number }; all_appraisers_agree: number; all_appraisers_agree_percent: number; all_appraisers_agree_confidence_interval: { confidence_level: number; lower: number; upper: number } };
};

export type GageBiasLinearityView = {
  study: { measurement_count: number; reference_level_count: number; mean_bias: number };
  levels: Array<{ reference: number; measurement_count: number; mean_measurement: number; mean_bias: number; measurement_standard_deviation: number }>;
  fit: { slope: number; intercept: number; r_squared: number | null; residual_standard_deviation: number | null };
};

export function toGageBiasLinearityView(result: ResultBundle | undefined): GageBiasLinearityView | null {
  if (!result || result.analysis_type !== "msa.gage_bias_linearity") return null;
  const study = result.tables.study;
  const levels = result.tables.bias_by_reference;
  const fit = result.tables.linearity_fit;
  if (!study || !Array.isArray(levels) || !fit || typeof study !== "object" || typeof fit !== "object") return null;
  return {
    study: {
      measurement_count: Number(study.measurement_count),
      reference_level_count: Number(study.reference_level_count),
      mean_bias: Number(study.mean_bias),
    },
    levels: levels as GageBiasLinearityView["levels"],
    fit: {
      slope: Number(fit.slope),
      intercept: Number(fit.intercept),
      r_squared: typeof fit.r_squared === "number" ? fit.r_squared : null,
      residual_standard_deviation: typeof fit.residual_standard_deviation === "number" ? fit.residual_standard_deviation : null,
    },
  };
}

export function toAttributeAgreementView(result: ResultBundle | undefined): AttributeAgreementView | null {
  if (!result || result.analysis_type !== "msa.attribute_agreement") return null;
  const study = result.tables.study;
  const appraisers = result.tables.appraiser_agreement;
  const overall = result.tables.overall_agreement;
  if (!study || !Array.isArray(appraisers) || !overall || typeof study !== "object" || typeof overall !== "object") return null;
  return {
    study: {
      item_count: Number(study.item_count),
      appraiser_count: Number(study.appraiser_count),
      trials_per_item: Number(study.trials_per_item),
      assessment_count: Number(study.assessment_count),
      categories: Array.isArray(study.categories) ? study.categories.map(String) : [],
    },
    appraisers: appraisers as AttributeAgreementView["appraisers"],
    overall: overall as AttributeAgreementView["overall"],
  };
}

export function toGageRrView(result: ResultBundle | undefined): GageRrView | null {
  if (!result || result.analysis_type !== "msa.gage_rr_crossed") return null;
  const study = result.tables.study;
  const anova = result.tables.anova;
  const components = result.tables.variance_components;
  if (!study || !Array.isArray(anova) || !Array.isArray(components)) return null;
  return {
    study: {
      measurement_count: Number(study.measurement_count),
      part_count: Number(study.part_count),
      operator_count: Number(study.operator_count),
      replicates_per_cell: Number(study.replicates_per_cell),
      grand_mean: Number(study.grand_mean),
    },
    anova: anova as GageRrView["anova"],
    components: msaComponents(components),
    ndc: typeof result.diagnostics.number_of_distinct_categories === "number" ? result.diagnostics.number_of_distinct_categories : null,
    tolerance: typeof result.parameters.tolerance === "number" ? result.parameters.tolerance : null,
  };
}

export function toCapabilityView(result: ResultBundle | undefined): CapabilityView | null {
  if (!result || !["capability.normal_individuals", "capability.nonnormal_empirical"].includes(result.analysis_type)) return null;
  const summary = result.tables.summary;
  const indices = result.tables.indices;
  const nonconformance = result.tables.nonconformance;
  if (!summary || !indices || !nonconformance || typeof summary !== "object" || typeof indices !== "object" || typeof nonconformance !== "object") return null;
  const normal = result.analysis_type === "capability.normal_individuals";
  return {
    model: normal ? "normal" : "nonnormal",
    count: Number(summary.count ?? 0),
    location: Number(normal ? summary.mean : summary.median),
    withinSigma: normal ? Number(summary.within_sigma) : null,
    overallSigma: normal ? Number(summary.overall_sigma) : Number(summary.equivalent_sigma),
    lowerQuantile: normal ? null : Number(summary.lower_quantile),
    upperQuantile: normal ? null : Number(summary.upper_quantile),
    indices: Object.fromEntries(Object.entries(indices).map(([key, value]) => [key, typeof value === "number" ? value : null])),
    nonconformance: Object.fromEntries(Object.entries(nonconformance).map(([key, value]) => [key, typeof value === "number" ? value : null])),
    distribution: capabilityDistribution(result.plots?.[normal ? "distribution" : "empirical_distribution"]),
  };
}

function capabilityDistribution(plot: unknown): CapabilityView["distribution"] {
  if (!plot || typeof plot !== "object") return null;
  const record = plot as Record<string, unknown>;
  if (!Array.isArray(record.values)) return null;
  const values = record.values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const optional = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
  return values.length ? { values, lsl: optional(record.lsl), usl: optional(record.usl), target: optional(record.target) } : null;
}

export function toParetoView(result: ResultBundle | undefined): ParetoView | null {
  if (!result || result.analysis_type !== "quality.pareto") return null;
  const rows = result.tables.pareto;
  const summary = result.tables.summary;
  if (!Array.isArray(rows) || !summary || typeof summary !== "object") return null;
  return {
    subject: String(result.parameters.subject ?? "품질 문제"),
    metricKind: String(result.parameters.metric_kind ?? "frequency") as ParetoView["metricKind"],
    thresholdPercentage: Number(result.parameters.threshold_percentage ?? 80),
    total: Number(summary.total ?? 0),
    categoryCount: Number(summary.category_count ?? rows.length),
    vitalFewCount: Number(summary.vital_few_count ?? 0),
    rows: rows as ParetoRow[],
    sourceSheetId: typeof result.parameters.source_sheet_id === "string" ? result.parameters.source_sheet_id : null,
  };
}

export type ProcessPoint = { index: number; value: number; signal: boolean; rules: string[] };

type RuleSignal = {
  rule?: unknown;
  involved_indices?: unknown;
};

export type ImrView = {
  points: ProcessPoint[];
  center: number;
  ucl: number;
  lcl: number;
  movingRangePoints?: ProcessPoint[];
  movingRange?: { center: number; ucl: number; lcl: number };
};

export function toImrView(result: ResultBundle | undefined): ImrView | null {
  if (!result || result.analysis_type !== "spc.imr") return null;

  const values = result.plots.individuals?.values;
  const signals = result.plots.individuals?.signals;
  const ruleSignals = result.plots.individuals?.rule_signals;
  const limits = result.tables.limits?.individuals;
  const movingRangeValues = result.plots.moving_range?.values;
  const movingRangeSignals = result.plots.moving_range?.signals;
  const movingRangeLimits = result.tables.limits?.moving_range;
  if (!Array.isArray(values) || !Array.isArray(signals) || !limits) return null;
  if (![limits.center, limits.ucl, limits.lcl].every(Number.isFinite)) return null;

  const signalIndices = new Set<number>(signals);
  const rulesByIndex = new Map<number, Set<string>>();
  if (Array.isArray(ruleSignals)) {
    for (const event of ruleSignals as RuleSignal[]) {
      if (typeof event?.rule !== "string" || !Array.isArray(event.involved_indices)) continue;
      for (const index of event.involved_indices) {
        if (typeof index !== "number" || !Number.isInteger(index) || index < 0) continue;
        const rules = rulesByIndex.get(index) ?? new Set<string>();
        rules.add(event.rule);
        rulesByIndex.set(index, rules);
      }
    }
  }
  const points = values
    .filter((value: unknown): value is number => typeof value === "number" && Number.isFinite(value))
    .map((value: number, zeroBasedIndex: number) => ({
      index: zeroBasedIndex + 1,
      value,
      signal: signalIndices.has(zeroBasedIndex),
      rules: [...(rulesByIndex.get(zeroBasedIndex) ?? [])].sort(),
    }));
  const hasMovingRange = Array.isArray(movingRangeValues) && Array.isArray(movingRangeSignals) && movingRangeLimits
    && [movingRangeLimits.center, movingRangeLimits.ucl, movingRangeLimits.lcl].every(Number.isFinite);
  if (hasMovingRange && (
    movingRangeValues.some((value) => typeof value !== "number" || !Number.isFinite(value))
    || movingRangeSignals.some((value) => typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > movingRangeValues.length)
  )) return null;
  const movingRangeSignalSet = new Set(hasMovingRange ? movingRangeSignals as number[] : []);
  const movingRangePoints = hasMovingRange ? (movingRangeValues as number[]).map((value, zeroBasedIndex) => ({
    index: zeroBasedIndex + 1,
    value,
    signal: movingRangeSignalSet.has(zeroBasedIndex + 1),
    rules: [],
  })) : undefined;

  return {
    points,
    center: limits.center,
    ucl: limits.ucl,
    lcl: limits.lcl,
    movingRangePoints,
    movingRange: hasMovingRange ? movingRangeLimits : undefined,
  };
}

export type XbarSView = {
  subgroupSize: number;
  estimatedSigma: number;
  xbarPoints: ProcessPoint[];
  sPoints: ProcessPoint[];
  xbarLimits: { center: number; ucl: number; lcl: number };
  sLimits: { center: number; ucl: number; lcl: number };
};

export type XbarRView = {
  subgroupSize: number;
  ruleSet: string;
  constants: { a2: number; d3: number; d4: number };
  xbarPoints: ProcessPoint[];
  rangePoints: ProcessPoint[];
  xbarLimits: { center: number; ucl: number; lcl: number };
  rangeLimits: { center: number; ucl: number; lcl: number };
};

export function toXbarRView(result: ResultBundle | undefined): XbarRView | null {
  if (!result || result.analysis_type !== "spc.xbar_r") return null;
  const xbarValues = result.plots.xbar?.values;
  const xbarSignals = result.plots.xbar?.signals;
  const rangeValues = result.plots.range?.values;
  const rangeSignals = result.plots.range?.signals;
  const xbarLimits = result.tables.limits?.xbar;
  const rangeLimits = result.tables.limits?.range;
  const subgroupSize = result.parameters.subgroup_size;
  const ruleSet = result.parameters.rules;
  const a2 = result.parameters.a2;
  const d3 = result.parameters.d3;
  const d4 = result.parameters.d4;
  if (
    !Array.isArray(xbarValues) || !Array.isArray(xbarSignals) || !Array.isArray(rangeValues) || !Array.isArray(rangeSignals)
    || !xbarLimits || !rangeLimits || typeof subgroupSize !== "number" || !Number.isInteger(subgroupSize) || subgroupSize < 2 || subgroupSize > 10
    || typeof ruleSet !== "string" || ![a2, d3, d4].every((value) => typeof value === "number" && Number.isFinite(value))
    || ![xbarLimits.center, xbarLimits.ucl, xbarLimits.lcl, rangeLimits.center, rangeLimits.ucl, rangeLimits.lcl].every(Number.isFinite)
    || xbarValues.length !== rangeValues.length
    || xbarValues.some((value) => typeof value !== "number" || !Number.isFinite(value))
    || rangeValues.some((value) => typeof value !== "number" || !Number.isFinite(value))
    || xbarSignals.some((value) => typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= xbarValues.length)
    || rangeSignals.some((value) => typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= rangeValues.length)
  ) return null;
  const points = (values: unknown[], signals: unknown[], ruleSignals: unknown) => {
    const signalSet = new Set(signals as number[]);
    const rulesByIndex = new Map<number, Set<string>>();
    if (Array.isArray(ruleSignals)) {
      for (const event of ruleSignals as RuleSignal[]) {
        if (typeof event?.rule !== "string" || !Array.isArray(event.involved_indices)) continue;
        for (const index of event.involved_indices) {
          if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= values.length) continue;
          const rules = rulesByIndex.get(index) ?? new Set<string>();
          rules.add(event.rule);
          rulesByIndex.set(index, rules);
        }
      }
    }
    return (values as number[]).map((value, index) => ({ index: index + 1, value, signal: signalSet.has(index), rules: [...(rulesByIndex.get(index) ?? [])].sort() }));
  };
  return {
    subgroupSize,
    ruleSet,
    constants: { a2: a2 as number, d3: d3 as number, d4: d4 as number },
    xbarPoints: points(xbarValues, xbarSignals, result.plots.xbar?.rule_signals),
    rangePoints: points(rangeValues, rangeSignals, result.plots.range?.rule_signals),
    xbarLimits,
    rangeLimits,
  };
}

export function toXbarSView(result: ResultBundle | undefined): XbarSView | null {
  if (!result || result.analysis_type !== "spc.xbar_s") return null;
  const xbarValues = result.plots.xbar?.values;
  const xbarSignals = result.plots.xbar?.signals;
  const sValues = result.plots.standard_deviation?.values;
  const sSignals = result.plots.standard_deviation?.signals;
  const xbarLimits = result.tables.limits?.xbar;
  const sLimits = result.tables.limits?.standard_deviation;
  if (!Array.isArray(xbarValues) || !Array.isArray(xbarSignals) || !Array.isArray(sValues) || !Array.isArray(sSignals) || !xbarLimits || !sLimits) return null;
  if (![xbarLimits.center, xbarLimits.ucl, xbarLimits.lcl, sLimits.center, sLimits.ucl, sLimits.lcl].every(Number.isFinite)) return null;
  const subgroupSize = result.parameters.subgroup_size;
  const estimatedSigma = result.diagnostics.estimated_sigma;
  if (
    typeof subgroupSize !== "number" || !Number.isInteger(subgroupSize) || subgroupSize < 2
    || typeof estimatedSigma !== "number" || !Number.isFinite(estimatedSigma) || estimatedSigma < 0
    || xbarValues.length !== sValues.length
    || xbarValues.some((value) => typeof value !== "number" || !Number.isFinite(value))
    || sValues.some((value) => typeof value !== "number" || !Number.isFinite(value))
    || xbarSignals.some((value) => typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= xbarValues.length)
    || sSignals.some((value) => typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= sValues.length)
  ) return null;
  const points = (values: unknown[], signals: unknown[]) => {
    const signalSet = new Set(signals as number[]);
    return (values as number[]).map((value, index) => ({ index: index + 1, value, signal: signalSet.has(index), rules: [] }));
  };
  return {
    subgroupSize,
    estimatedSigma,
    xbarPoints: points(xbarValues, xbarSignals),
    sPoints: points(sValues, sSignals),
    xbarLimits,
    sLimits,
  };
}

export type EwmaPoint = {
  index: number;
  observation: number;
  ewma: number;
  center: number;
  ucl: number;
  lcl: number;
  signal: boolean;
};

export type EwmaView = {
  points: EwmaPoint[];
  weight: number;
  limitWidth: number;
  processSigma: number;
  meanSource: string;
  sigmaSource: string;
};

export function toEwmaView(result: ResultBundle | undefined): EwmaView | null {
  if (!result || result.analysis_type !== "spc.ewma") return null;
  const rows = result.tables.chart_points;
  if (!Array.isArray(rows)) return null;
  const points: EwmaPoint[] = [];
  for (const row of rows) {
    if (
      typeof row !== "object" || row === null
      || !["index", "observation", "ewma", "center", "ucl", "lcl"].every(
        (key) => typeof row[key] === "number" && Number.isFinite(row[key]),
      )
      || typeof row.signal !== "boolean"
    ) return null;
    points.push({
      index: row.index + 1,
      observation: row.observation,
      ewma: row.ewma,
      center: row.center,
      ucl: row.ucl,
      lcl: row.lcl,
      signal: row.signal,
    });
  }
  const weight = result.parameters.weight;
  const limitWidth = result.parameters.limit_width;
  const processSigma = result.parameters.process_sigma;
  const meanSource = result.parameters.mean_source;
  const sigmaSource = result.parameters.sigma_source;
  if (
    typeof weight !== "number" || !Number.isFinite(weight)
    || typeof limitWidth !== "number" || !Number.isFinite(limitWidth)
    || typeof processSigma !== "number" || !Number.isFinite(processSigma)
    || typeof meanSource !== "string" || typeof sigmaSource !== "string"
  ) return null;
  return { points, weight, limitWidth, processSigma, meanSource, sigmaSource };
}

export type CusumPoint = {
  index: number;
  observation: number;
  upperCusum: number;
  lowerCusum: number;
  center: number;
  ucl: number;
  lcl: number;
  signal: boolean;
  signalDirection: "upper" | "lower" | "both" | null;
  resetApplied: boolean;
};

export type CusumView = {
  points: CusumPoint[];
  referenceValue: number;
  decisionInterval: number;
  processSigma: number;
  meanSource: string;
  sigmaSource: string;
  firHeadStart: number;
  resetAfterSignal: boolean;
};

export function toCusumView(result: ResultBundle | undefined): CusumView | null {
  if (!result || result.analysis_type !== "spc.cusum") return null;
  const rows = result.tables.chart_points;
  if (!Array.isArray(rows)) return null;
  const points: CusumPoint[] = [];
  for (const row of rows) {
    if (
      typeof row !== "object" || row === null
      || !["index", "observation", "upper_cusum", "lower_cusum", "center", "ucl", "lcl"].every(
        (key) => typeof row[key] === "number" && Number.isFinite(row[key]),
      )
      || typeof row.signal !== "boolean"
      || (row.signal_direction !== null && !["upper", "lower", "both"].includes(String(row.signal_direction)))
    ) return null;
    points.push({
      index: row.index + 1,
      observation: row.observation,
      upperCusum: row.upper_cusum,
      lowerCusum: row.lower_cusum,
      center: row.center,
      ucl: row.ucl,
      lcl: row.lcl,
      signal: row.signal,
      signalDirection: row.signal_direction as CusumPoint["signalDirection"],
      resetApplied: row.reset_applied === true,
    });
  }
  const referenceValue = result.parameters.reference_value;
  const decisionInterval = result.parameters.decision_interval;
  const processSigma = result.parameters.process_sigma;
  const meanSource = result.parameters.mean_source;
  const sigmaSource = result.parameters.sigma_source;
  const firHeadStart = result.parameters.fir_head_start ?? result.parameters.initial_cusum;
  const resetAfterSignal = result.parameters.reset_after_signal ?? false;
  if (
    typeof referenceValue !== "number" || !Number.isFinite(referenceValue)
    || typeof decisionInterval !== "number" || !Number.isFinite(decisionInterval)
    || typeof processSigma !== "number" || !Number.isFinite(processSigma)
    || typeof meanSource !== "string" || typeof sigmaSource !== "string"
    || typeof firHeadStart !== "number" || !Number.isFinite(firHeadStart)
    || typeof resetAfterSignal !== "boolean"
  ) return null;
  return { points, referenceValue, decisionInterval, processSigma, meanSource, sigmaSource, firHeadStart, resetAfterSignal };
}

export type AttributeChartPoint = {
  index: number;
  eventCount: number;
  opportunity: number;
  statistic: number;
  center: number;
  ucl: number;
  lcl: number;
  signal: boolean;
};

export type RareEventChartPoint = {
  index: number;
  interval: number;
  center: number;
  ucl: number;
  lcl: number;
  signal: boolean;
};

export type RareEventChartView = {
  chart: "g" | "t";
  distribution: "geometric" | "exponential";
  points: RareEventChartPoint[];
  meanInterval: number;
  observedMeanInterval: number;
  parameterSource: "phase_1_estimated" | "phase_2_historical";
  signalCount: number;
};

export function toRareEventChartView(
  result: ResultBundle | undefined,
): RareEventChartView | null {
  if (!result || !["spc.g_chart", "spc.t_chart"].includes(result.analysis_type)) return null;
  const rows = result.tables.chart_points;
  const summary = result.tables.summary;
  const distribution = result.parameters.distribution;
  if (!Array.isArray(rows) || !summary || (distribution !== "geometric" && distribution !== "exponential")) return null;
  const points: RareEventChartPoint[] = [];
  for (const row of rows) {
    if (
      typeof row !== "object" || row === null
      || !["index", "interval", "center", "ucl", "lcl"].every(
        (key) => typeof row[key] === "number" && Number.isFinite(row[key]),
      )
      || typeof row.signal !== "boolean"
    ) return null;
    points.push({
      index: row.index + 1,
      interval: row.interval,
      center: row.center,
      ucl: row.ucl,
      lcl: row.lcl,
      signal: row.signal,
    });
  }
  const parameterSource = result.parameters.parameter_source === "phase_2_historical"
    ? "phase_2_historical"
    : "phase_1_estimated";
  const observedMeanInterval = typeof summary.observed_mean_interval === "number"
    && Number.isFinite(summary.observed_mean_interval)
    ? summary.observed_mean_interval
    : summary.mean_interval;
  if (
    typeof summary.mean_interval !== "number" || !Number.isFinite(summary.mean_interval)
    || typeof observedMeanInterval !== "number" || !Number.isFinite(observedMeanInterval)
  ) return null;
  return {
    chart: result.analysis_type === "spc.g_chart" ? "g" : "t",
    distribution,
    points,
    meanInterval: summary.mean_interval,
    observedMeanInterval,
    parameterSource,
    signalCount: points.filter((point) => point.signal).length,
  };
}

export type AttributeChartView = {
  chart: "p" | "np" | "c" | "u" | "p_prime" | "u_prime";
  points: AttributeChartPoint[];
  pooledRate: number;
  totalEvents: number;
  totalOpportunity: number;
  signalCount: number;
};

export function toAttributeChartView(
  result: ResultBundle | undefined,
): AttributeChartView | null {
  if (!result || !["spc.p_chart", "spc.np_chart", "spc.c_chart", "spc.u_chart", "spc.laney_p_prime", "spc.laney_u_prime"].includes(result.analysis_type)) return null;
  const rows = result.tables.chart_points;
  const summary = result.tables.summary;
  if (!Array.isArray(rows) || !summary) return null;

  const points: AttributeChartPoint[] = [];
  for (const row of rows) {
    if (
      typeof row !== "object" || row === null
      || !["index", "event_count", "opportunity", "statistic", "center", "ucl", "lcl"].every(
        (key) => typeof row[key] === "number" && Number.isFinite(row[key]),
      )
      || typeof row.signal !== "boolean"
    ) return null;
    points.push({
      index: row.index + 1,
      eventCount: row.event_count,
      opportunity: row.opportunity,
      statistic: row.statistic,
      center: row.center,
      ucl: row.ucl,
      lcl: row.lcl,
      signal: row.signal,
    });
  }
  if (
    typeof (summary.pooled_proportion ?? summary.average_defects_per_unit ?? summary.pooled_rate) !== "number"
    || typeof (summary.total_nonconforming ?? summary.total_defects ?? summary.total_events) !== "number"
    || typeof (summary.total_inspected ?? summary.total_inspection_units ?? summary.total_opportunity) !== "number"
  ) return null;
  const chart = result.analysis_type.startsWith("spc.laney_")
    ? result.analysis_type.replace("spc.laney_", "") as "p_prime" | "u_prime"
    : result.analysis_type.replace("spc.", "").replace("_chart", "") as "p" | "np" | "c" | "u";
  return {
    chart,
    points,
    pooledRate: summary.pooled_proportion ?? summary.average_defects_per_unit ?? summary.pooled_rate,
    totalEvents: summary.total_nonconforming ?? summary.total_defects ?? summary.total_events,
    totalOpportunity: summary.total_inspected ?? summary.total_inspection_units ?? summary.total_opportunity,
    signalCount: points.filter((point) => point.signal).length,
  };
}

export type DoeCoefficient = {
  term: string;
  order: number;
  coefficient: number;
  effect: number | null;
  sum_of_squares: number | null;
  f_value: number | null;
  p_value: number | null;
};

export type DoeAnovaRow = {
  source: string;
  degrees_of_freedom: number;
  sum_of_squares: number;
  mean_square: number | null;
  f_value: number | null;
  p_value: number | null;
};

export type DoeResidual = {
  run_order: number;
  standard_order: number | null;
  point_type: string;
  block: number;
  observed: number;
  fitted: number;
  residual: number;
  scaled_residual: number | null;
};

export type DoePrediction = {
  point: number;
  actual: Record<string, number>;
  coded: Record<string, number>;
  predicted_response: number;
};

export type DoeOptimization = {
  goal: "maximize" | "minimize";
  standard_order: number;
  actual: Record<string, number>;
  coded: Record<string, number>;
  predicted_response: number;
  candidate_count: number;
};

export type DoeView = {
  coefficients: DoeCoefficient[];
  anova: DoeAnovaRow[];
  residuals: DoeResidual[];
  predictions: DoePrediction[];
  optimization: DoeOptimization[];
  blockGenerators: Array<{ contrast: string; terms: string[]; expression: string }>;
  blockAliases: Array<{ contrast: string; generator_terms: string; treatment_alias_set: string[] }>;
  blockEffects: Array<{ contrast: string; coefficient: number; effect: number; generator_terms: string; treatment_alias_set: string[] }>;
  confoundedTerms: Array<{ term: string; reason: string }>;
  blockCount: number;
  blockedResolutionLabel: string | null;
  rSquared: number | null;
  adjustedRSquared: number | null;
  residualStandardDeviation: number | null;
  responseName: string;
};

export type DoeDesirabilitySolution = {
  solution: number;
  actual: Record<string, number>;
  coded: Record<string, number>;
  composite_desirability: number;
  candidate_evaluations: number;
  search_method: string;
};

export type DoeResponseDesirability = {
  response: string;
  goal: "maximize" | "minimize" | "target";
  prediction: number;
  desirability: number;
  lower: number | null;
  target: number;
  upper: number | null;
  weight: number;
  importance: number;
};

export type DoeDesirabilityView = {
  solution: DoeDesirabilitySolution;
  responses: DoeResponseDesirability[];
  factorConstraints: Record<string, { lower: number; upper: number }>;
  globalOptimumProven: boolean;
  /** "factorial" for the 2-level full factorial optimizer; the response-surface optimizer names its design. */
  designKind: "factorial" | "box_behnken" | "central_composite";
  modelFit: Array<{ response: string; r_squared: number | null; adjusted_r_squared: number | null; lack_of_fit_p_value: number | null }>;
};

export type DoeFractionalDesignRow = {
  run_order: number;
  standard_order: number;
  replicate: number;
  block?: number;
  fraction_phase?: "original" | "foldover";
  coded: Record<string, number>;
  actual: Record<string, number>;
};

export type DoeAliasRow = {
  effect: string;
  alias_set: string[];
  clear_of_two_factor_interactions?: boolean;
};

export type DoeFractionalView = {
  design: DoeFractionalDesignRow[];
  generators: Array<{ factor: string; terms: string[]; expression: string }>;
  blockGenerators: Array<{ contrast: string; terms: string[]; expression: string }>;
  blockAliases: Array<{ contrast: string; generator_terms: string; treatment_alias_set: string[] }>;
  mainEffectAliases: DoeAliasRow[];
  twoFactorAliases: DoeAliasRow[];
  definingRelation: string;
  resolution: number;
  resolutionLabel: string;
  fraction: string;
  designNotation: string;
  automaticSelection: boolean;
  selectionObjective: string | null;
  candidateSetsExamined: number | null;
  wordLengthPattern: Record<string, number>;
  blockCount: number;
  blockedResolutionLabel: string | null;
};

export type DoeFractionalAnalysisEffect = DoeScreeningEffect & {
  alias_set: string[];
  clear_of_two_factor_interactions: boolean;
  absolute_effect: number;
  display_value: number;
};

export type DoeFractionalAnalysisView = {
  effects: DoeFractionalAnalysisEffect[];
  rankedEffects: DoeFractionalAnalysisEffect[];
  responseName: string;
  inferenceMethod: string;
  referenceLine: number | null;
  residualDegreesOfFreedom: number;
  rSquared: number | null;
  foldover: boolean;
  foldoverMode: "none" | "all_factors" | "single_factor";
  foldoverFactor: string | null;
  clearedMainEffects: string[];
  resolutionLabel: string;
  augmentedResolution: number;
  mainEffectsClear: boolean;
  blockEffects: Array<{ contrast: string; coefficient: number; effect: number; generator_terms: string; treatment_alias_set: string[] }>;
  blockCount: number;
};

export type DoeCentralCompositeRow = {
  run_order: number;
  standard_order: number | null;
  replicate: number;
  point_type: "factorial" | "axial" | "center";
  coded: Record<string, number>;
  actual: Record<string, number>;
};

export type DoeBoxBehnkenRow = {
  run_order: number;
  standard_order: number | null;
  replicate: number;
  block: number | null;
  point_type: "edge_midpoint" | "center";
  coded: Record<string, number>;
  actual: Record<string, number>;
};

export type DoeBoxBehnkenView = {
  design: DoeBoxBehnkenRow[];
  factorCount: number;
  edgeBlocks: number;
  edgePoints: number;
  centerPoints: number;
  quadraticModelEstimable: boolean;
};

export type DoeCentralCompositeView = {
  design: DoeCentralCompositeRow[];
  alpha: number;
  rotatable: boolean;
  factorialRuns: number;
  axialRuns: number;
  centerPoints: number;
};

export type DoeQuadraticAnalysisView = {
  coefficients: Array<{ term: string; kind: string; coefficient: number; standard_error: number | null; t_value: number | null; p_value: number | null; significant: boolean }>;
  anova: DoeAnovaRow[];
  residuals: DoeResidual[];
  responseName: string;
  /** Significance level used for the 유의/보류 calls. */
  alpha: number;
  /** Central composite axial distance; null for Box–Behnken. */
  axialDistance: number | null;
  rSquared: number | null;
  adjustedRSquared: number | null;
  residualDegreesOfFreedom: number;
  lackOfFitDegreesOfFreedom: number;
};

export type DoeCentralCompositeAnalysisView = DoeQuadraticAnalysisView & { rotatable: boolean };
export type DoeBoxBehnkenAnalysisView = DoeQuadraticAnalysisView;

export type DoeStationaryPoint = {
  classification: "minimum" | "maximum" | "saddle" | "ridge";
  available: boolean;
  coded: Record<string, number> | null;
  actual: Record<string, number> | null;
  predicted_response: number | null;
  inside_factorial_cube: boolean | null;
};

export type DoeSurfaceGridPoint = {
  x_index: number;
  y_index: number;
  x_coded: number;
  y_coded: number;
  x_actual: number;
  y_actual: number;
  predicted_response: number;
};

export type DoeContourSegment = {
  level: number;
  x1_coded: number;
  y1_coded: number;
  x2_coded: number;
  y2_coded: number;
  x1_actual: number;
  y1_actual: number;
  x2_actual: number;
  y2_actual: number;
};

export type DoeCentralCompositeSurfaceView = {
  stationary: DoeStationaryPoint;
  canonicalAxes: Array<{ axis: number; eigenvalue: number }>;
  grid: DoeSurfaceGridPoint[];
  extrema: Array<DoeSurfaceGridPoint & { kind: "minimum" | "maximum" }>;
  contours: DoeContourSegment[];
  responseName: string;
  plotFactors: string[];
  gridSize: number;
  contourLevels: number;
  designKind: "central_composite" | "box_behnken";
  rotatable: boolean;
  /** The quadratic fit the surface was explored from (R², coefficients, ANOVA, residuals). */
  fit: DoeQuadraticAnalysisView | null;
};

export type DoeScreeningDesignRow = {
  run_order: number;
  standard_order: number | null;
  replicate: number;
  point_type: string;
  coded: Record<string, number>;
  actual: Record<string, number>;
};

export type DoePlackettBurmanView = {
  design: DoeScreeningDesignRow[];
  factorCount: number;
  baseRunCount: number;
  totalRunCount: number;
  unusedFactorColumns: number;
  resolutionLabel: string;
  balanced: boolean;
  pairwiseOrthogonal: boolean;
  construction: string;
};

export type DoeScreeningEffect = {
  term: string;
  coefficient: number;
  effect: number;
  standard_error: number | null;
  standardized_effect: number | null;
  p_value: number | null;
  significant: boolean;
};

export type DoeConfirmationCandidate = {
  factor: string;
  effect: number;
  direction_for_increase: "high" | "low";
  suggested_level: number;
  opposite_level: number;
  selection_method: string;
};

export type DoePlackettBurmanAnalysisView = {
  effects: DoeScreeningEffect[];
  rankedEffects: Array<DoeScreeningEffect & { absolute_effect: number; display_value: number }>;
  confirmationCandidates: DoeConfirmationCandidate[];
  curvature: Array<{ factorial_mean: number; center_mean: number; difference: number; center_point_count: number }>;
  responseName: string;
  inferenceMethod: string;
  referenceLine: number | null;
  residualDegreesOfFreedom: number;
  rSquared: number | null;
};

export function toDoeView(result: ResultBundle | undefined): DoeView | null {
  if (!result || result.analysis_type !== "doe.full_factorial_2level_analysis") return null;
  const coefficients = result.tables.coefficients;
  const anova = result.tables.anova;
  const residuals = result.tables.residuals;
  const predictions = result.tables.predictions ?? [];
  const optimization = result.tables.optimization ?? [];
  if (!Array.isArray(coefficients) || !Array.isArray(anova) || !Array.isArray(residuals) || !Array.isArray(predictions) || !Array.isArray(optimization)) return null;
  return {
    coefficients: coefficients as DoeCoefficient[],
    anova: anova as DoeAnovaRow[],
    residuals: residuals as DoeResidual[],
    predictions: predictions as DoePrediction[],
    optimization: optimization as DoeOptimization[],
    blockGenerators: Array.isArray(result.tables.block_generators) ? result.tables.block_generators as Array<{ contrast: string; terms: string[]; expression: string }> : [],
    blockAliases: Array.isArray(result.tables.block_aliases) ? result.tables.block_aliases as Array<{ contrast: string; generator_terms: string; treatment_alias_set: string[] }> : [],
    blockEffects: Array.isArray(result.tables.block_effects) ? result.tables.block_effects as Array<{ contrast: string; coefficient: number; effect: number; generator_terms: string; treatment_alias_set: string[] }> : [],
    confoundedTerms: Array.isArray(result.tables.confounded_terms) ? result.tables.confounded_terms as Array<{ term: string; reason: string }> : [],
    blockCount: Number(result.diagnostics.block_count ?? 1),
    blockedResolutionLabel: typeof result.diagnostics.blocked_resolution_label === "string" ? result.diagnostics.blocked_resolution_label : null,
    rSquared: typeof result.diagnostics.r_squared === "number" ? result.diagnostics.r_squared : null,
    adjustedRSquared: typeof result.diagnostics.adjusted_r_squared === "number" ? result.diagnostics.adjusted_r_squared : null,
    residualStandardDeviation: typeof result.diagnostics.residual_standard_deviation === "number" ? result.diagnostics.residual_standard_deviation : null,
    responseName: typeof result.diagnostics.response_name === "string" ? result.diagnostics.response_name : "Response",
  };
}

export function toDoeDesirabilityView(result: ResultBundle | undefined): DoeDesirabilityView | null {
  if (!result || (result.analysis_type !== "doe.full_factorial_2level_desirability" && result.analysis_type !== "doe.response_surface_desirability")) return null;
  const solutions = result.tables.solution;
  const responses = result.tables.response_desirabilities;
  if (!Array.isArray(solutions) || solutions.length !== 1 || !Array.isArray(responses)) return null;
  return {
    solution: solutions[0] as DoeDesirabilitySolution,
    responses: responses as DoeResponseDesirability[],
    factorConstraints: result.parameters.factor_constraints && typeof result.parameters.factor_constraints === "object"
      ? result.parameters.factor_constraints as Record<string, { lower: number; upper: number }>
      : {},
    globalOptimumProven: result.diagnostics.global_optimum_proven === true,
    designKind: result.diagnostics.design_kind === "box_behnken" || result.diagnostics.design_kind === "central_composite" ? result.diagnostics.design_kind : "factorial",
    modelFit: Array.isArray(result.tables.model_fit) ? result.tables.model_fit as DoeDesirabilityView["modelFit"] : [],
  };
}

export function toDoeFractionalView(result: ResultBundle | undefined): DoeFractionalView | null {
  if (!result || result.analysis_type !== "doe.fractional_factorial_2level") return null;
  const design = result.tables.design;
  const mainEffectAliases = result.tables.main_effect_aliases;
  const twoFactorAliases = result.tables.two_factor_aliases;
  const relation = result.tables.defining_relation;
  if (!Array.isArray(design) || !Array.isArray(mainEffectAliases) || !Array.isArray(twoFactorAliases) || !Array.isArray(relation) || relation.length !== 1) return null;
  return {
    design: design as DoeFractionalDesignRow[],
    generators: Array.isArray(result.tables.generators) ? result.tables.generators as Array<{ factor: string; terms: string[]; expression: string }> : [],
    blockGenerators: Array.isArray(result.tables.block_generators) ? result.tables.block_generators as Array<{ contrast: string; terms: string[]; expression: string }> : [],
    blockAliases: Array.isArray(result.tables.block_aliases) ? result.tables.block_aliases as Array<{ contrast: string; generator_terms: string; treatment_alias_set: string[] }> : [],
    mainEffectAliases: mainEffectAliases as DoeAliasRow[],
    twoFactorAliases: twoFactorAliases as DoeAliasRow[],
    definingRelation: String(relation[0].expression ?? "I"),
    resolution: Number(result.diagnostics.resolution ?? 0),
    resolutionLabel: String(result.diagnostics.resolution_label ?? "—"),
    fraction: String(result.diagnostics.fraction ?? "—"),
    designNotation: String(result.diagnostics.design_notation ?? "—"),
    automaticSelection: result.diagnostics.generator_selection_mode === "automatic",
    selectionObjective: typeof result.diagnostics.selection_objective === "string" ? result.diagnostics.selection_objective : null,
    candidateSetsExamined: typeof result.diagnostics.candidate_sets_examined === "number" ? result.diagnostics.candidate_sets_examined : null,
    wordLengthPattern: typeof result.diagnostics.word_length_pattern === "object" && result.diagnostics.word_length_pattern !== null ? result.diagnostics.word_length_pattern as Record<string, number> : {},
    blockCount: Number(result.diagnostics.block_count ?? 1),
    blockedResolutionLabel: typeof result.diagnostics.blocked_resolution_label === "string" ? result.diagnostics.blocked_resolution_label : null,
  };
}

export function toDoeFractionalAnalysisView(result: ResultBundle | undefined): DoeFractionalAnalysisView | null {
  if (!result || result.analysis_type !== "doe.fractional_factorial_2level_analysis") return null;
  const effects = result.tables.coefficients;
  const rankedEffects = result.tables.ranked_effects;
  if (!Array.isArray(effects) || !Array.isArray(rankedEffects)) return null;
  return {
    effects: effects as DoeFractionalAnalysisEffect[],
    rankedEffects: rankedEffects as DoeFractionalAnalysisEffect[],
    responseName: String(result.diagnostics.response_name ?? "Response"),
    inferenceMethod: String(result.diagnostics.inference_method ?? "unknown"),
    referenceLine: typeof result.diagnostics.pareto_reference_line === "number" ? result.diagnostics.pareto_reference_line : null,
    residualDegreesOfFreedom: Number(result.diagnostics.residual_degrees_of_freedom ?? 0),
    rSquared: typeof result.diagnostics.r_squared === "number" ? result.diagnostics.r_squared : null,
    foldover: result.parameters.foldover === true,
    foldoverMode: ["all_factors", "single_factor"].includes(String(result.diagnostics.foldover_mode))
      ? result.diagnostics.foldover_mode as "all_factors" | "single_factor"
      : "none",
    foldoverFactor: typeof result.diagnostics.foldover_factor === "string" ? result.diagnostics.foldover_factor : null,
    clearedMainEffects: Array.isArray(result.diagnostics.cleared_main_effects)
      ? result.diagnostics.cleared_main_effects.map(String)
      : [],
    resolutionLabel: String(result.diagnostics.resolution_label ?? "—"),
    augmentedResolution: Number(result.diagnostics.augmented_resolution ?? result.diagnostics.resolution ?? 0),
    mainEffectsClear: result.diagnostics.main_effects_clear_of_two_factor_interactions === true,
    blockEffects: Array.isArray(result.tables.block_effects) ? result.tables.block_effects as Array<{ contrast: string; coefficient: number; effect: number; generator_terms: string; treatment_alias_set: string[] }> : [],
    blockCount: Number(result.diagnostics.block_count ?? 1),
  };
}

export function toDoeCentralCompositeView(result: ResultBundle | undefined): DoeCentralCompositeView | null {
  if (!result || result.analysis_type !== "doe.central_composite") return null;
  const design = result.tables.design;
  if (!Array.isArray(design)) return null;
  return {
    design: design as DoeCentralCompositeRow[],
    alpha: Number(result.diagnostics.alpha ?? 0),
    rotatable: result.diagnostics.rotatable === true,
    factorialRuns: Number(result.diagnostics.factorial_run_count ?? 0),
    axialRuns: Number(result.diagnostics.axial_run_count ?? 0),
    centerPoints: Number(result.diagnostics.center_point_count ?? 0),
  };
}

export function toDoeBoxBehnkenView(result: ResultBundle | undefined): DoeBoxBehnkenView | null {
  if (!result || result.analysis_type !== "doe.box_behnken") return null;
  const design = result.tables.design;
  if (!Array.isArray(design)) return null;
  return {
    design: design as DoeBoxBehnkenRow[],
    factorCount: Number(result.diagnostics.factor_count ?? 0),
    edgeBlocks: Number(result.diagnostics.edge_block_count ?? 0),
    edgePoints: Number(result.diagnostics.edge_point_count ?? 0),
    centerPoints: Number(result.diagnostics.center_point_count ?? 0),
    quadraticModelEstimable: result.diagnostics.quadratic_model_estimable === true,
  };
}

function quadraticFitView(result: ResultBundle): DoeQuadraticAnalysisView | null {
  const coefficients = result.tables.coefficients;
  const anova = result.tables.anova;
  const residuals = result.tables.residuals;
  if (!Array.isArray(coefficients) || !Array.isArray(anova) || !Array.isArray(residuals)) return null;
  return {
    coefficients: coefficients as DoeQuadraticAnalysisView["coefficients"],
    anova: anova as DoeAnovaRow[],
    residuals: residuals as DoeResidual[],
    responseName: String(result.diagnostics.response_name ?? "Response"),
    // The significance level is the run's parameter; diagnostics.alpha is the CCD axial distance.
    alpha: Number(result.parameters.alpha ?? 0.05),
    axialDistance: result.analysis_type.startsWith("doe.central_composite") && typeof result.diagnostics.alpha === "number" ? result.diagnostics.alpha : null,
    rSquared: typeof result.diagnostics.r_squared === "number" ? result.diagnostics.r_squared : null,
    adjustedRSquared: typeof result.diagnostics.adjusted_r_squared === "number" ? result.diagnostics.adjusted_r_squared : null,
    residualDegreesOfFreedom: Number(result.diagnostics.residual_degrees_of_freedom ?? 0),
    lackOfFitDegreesOfFreedom: Number(result.diagnostics.lack_of_fit_degrees_of_freedom ?? 0),
  };
}

export function toDoeCentralCompositeAnalysisView(result: ResultBundle | undefined): DoeCentralCompositeAnalysisView | null {
  if (!result || result.analysis_type !== "doe.central_composite_analysis") return null;
  const fit = quadraticFitView(result);
  return fit ? { ...fit, rotatable: result.diagnostics.rotatable === true } : null;
}

export function toDoeBoxBehnkenAnalysisView(result: ResultBundle | undefined): DoeBoxBehnkenAnalysisView | null {
  if (!result || result.analysis_type !== "doe.box_behnken_analysis") return null;
  return quadraticFitView(result);
}

export function toDoeCentralCompositeSurfaceView(result: ResultBundle | undefined): DoeCentralCompositeSurfaceView | null {
  if (!result || !["doe.central_composite_surface", "doe.box_behnken_surface"].includes(result.analysis_type)) return null;
  const stationary = result.tables.stationary_point;
  const canonicalAxes = result.tables.canonical_axes;
  const grid = result.tables.surface_grid;
  const extrema = result.tables.surface_slice_extrema;
  const contours = result.tables.surface_contours;
  const plotFactors = result.diagnostics.plot_factors;
  if (!Array.isArray(stationary) || stationary.length !== 1 || !Array.isArray(canonicalAxes) || !Array.isArray(grid) || !Array.isArray(extrema) || !Array.isArray(contours) || !Array.isArray(plotFactors) || plotFactors.length !== 2) return null;
  return {
    stationary: stationary[0] as DoeStationaryPoint,
    canonicalAxes: canonicalAxes as DoeCentralCompositeSurfaceView["canonicalAxes"],
    grid: grid as DoeSurfaceGridPoint[],
    extrema: extrema as DoeCentralCompositeSurfaceView["extrema"],
    contours: contours as DoeContourSegment[],
    responseName: String(result.diagnostics.response_name ?? "Response"),
    plotFactors: plotFactors.map(String),
    gridSize: Number(result.diagnostics.surface_grid_size ?? 0),
    contourLevels: Number(result.diagnostics.contour_level_count ?? 0),
    designKind: result.analysis_type === "doe.box_behnken_surface" ? "box_behnken" : "central_composite",
    rotatable: result.diagnostics.rotatable === true,
    fit: quadraticFitView(result),
  };
}

export function toDoePlackettBurmanView(result: ResultBundle | undefined): DoePlackettBurmanView | null {
  if (!result || result.analysis_type !== "doe.plackett_burman") return null;
  const design = result.tables.design;
  if (!Array.isArray(design)) return null;
  return {
    design: design as DoeScreeningDesignRow[],
    factorCount: Number(result.diagnostics.factor_count ?? 0),
    baseRunCount: Number(result.diagnostics.base_run_count ?? 0),
    totalRunCount: Number(result.diagnostics.total_run_count ?? 0),
    unusedFactorColumns: Number(result.diagnostics.unused_factor_columns ?? 0),
    resolutionLabel: String(result.diagnostics.resolution_label ?? "—"),
    balanced: result.diagnostics.balanced === true,
    pairwiseOrthogonal: result.diagnostics.pairwise_orthogonal === true,
    construction: String(result.diagnostics.construction ?? "unknown"),
  };
}

export function toDoePlackettBurmanAnalysisView(result: ResultBundle | undefined): DoePlackettBurmanAnalysisView | null {
  if (!result || result.analysis_type !== "doe.plackett_burman_analysis") return null;
  const effects = result.tables.coefficients;
  const rankedEffects = result.tables.ranked_effects;
  const confirmationCandidates = result.tables.confirmation_candidates;
  const curvature = result.tables.curvature ?? [];
  if (!Array.isArray(effects) || !Array.isArray(rankedEffects) || !Array.isArray(confirmationCandidates) || !Array.isArray(curvature)) return null;
  return {
    effects: effects as DoeScreeningEffect[],
    rankedEffects: rankedEffects as Array<DoeScreeningEffect & { absolute_effect: number; display_value: number }>,
    confirmationCandidates: confirmationCandidates as DoeConfirmationCandidate[],
    curvature: curvature as Array<{ factorial_mean: number; center_mean: number; difference: number; center_point_count: number }>,
    responseName: String(result.diagnostics.response_name ?? "Response"),
    inferenceMethod: String(result.diagnostics.inference_method ?? "unknown"),
    referenceLine: typeof result.diagnostics.pareto_reference_line === "number" ? result.diagnostics.pareto_reference_line : null,
    residualDegreesOfFreedom: Number(result.diagnostics.residual_degrees_of_freedom ?? 0),
    rSquared: typeof result.diagnostics.r_squared === "number" ? result.diagnostics.r_squared : null,
  };
}

/**
 * Saved results come back with object keys sorted, so factor columns would show in 가나다 order.
 * Rebuilds every table object whose keys are all factor names in the order the user entered the factors.
 */
export function withFactorOrder(result: ResultBundle): ResultBundle {
  const factors = result.parameters?.factors;
  if (!Array.isArray(factors)) return result;
  const order = factors.map((factor) => (factor && typeof factor === "object" && "name" in factor ? String((factor as { name: unknown }).name) : "")).filter(Boolean);
  if (order.length < 2) return result;
  const rank = new Map(order.map((name, index) => [name, index]));
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(visit);
    if (!value || typeof value !== "object") return value;
    const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, visit(item)] as const);
    if (entries.length >= 2 && entries.every(([key]) => rank.has(key))) entries.sort(([left], [right]) => (rank.get(left) ?? 0) - (rank.get(right) ?? 0));
    return Object.fromEntries(entries);
  };
  return { ...result, tables: visit(result.tables) as ResultBundle["tables"] };
}
