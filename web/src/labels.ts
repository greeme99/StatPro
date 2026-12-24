/** Korean display names for table row labels the analysis engine returns in English. */
const rowLabels: Record<string, string> = {
  Model: "모형",
  Error: "오차",
  Residual: "잔차",
  "Residual Error": "잔차 오차",
  Total: "합계",
  "Lack of Fit": "적합결여",
  "Pure Error": "순수오차",
  Blocks: "블록",
  Curvature: "곡률",
  "Between groups": "집단 간",
  "Within groups": "집단 내",
  Intercept: "절편",
  Constant: "상수",
  constant: "상수항",
  linear: "1차",
  interaction: "교호작용",
  square: "제곱",
  repeatability: "반복성",
  reproducibility: "재현성",
  operator: "측정자",
  part: "부품",
  part_operator: "부품×측정자",
  part_operator_interaction: "부품×측정자",
  total_gage_rr: "총 Gage R&R",
  part_to_part: "부품 간",
  total_variation: "총 변동",
};

/** Returns the Korean label for an engine row name; unknown engine keys show with spaces, and user names stay as typed. */
export function rowLabel(name: unknown): string {
  if (typeof name !== "string") return name === null || name === undefined ? "" : String(name);
  return rowLabels[name] ?? (/^[a-z_]+$/.test(name) ? name.replaceAll("_", " ") : name);
}

/** Shows a number without floating-point noise (0.08000000000000007 → 0.08). */
export function plainNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? String(Number(value.toPrecision(12))) : "—";
}
