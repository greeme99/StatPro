// Default demo data for StatPro analysis pages and the demo worksheets on the data page.
// Values are fixed (generated once with a seeded random source) so results stay reproducible.
import { addFmeaAction, addFmeaFailure, addFmeaProcessStep, createFmeaStudy, importCsvWorksheet } from "./api";
import type { StoredFmeaStudy, StoredWorksheet } from "./types";

/** I-MR: 30 individual thickness readings in time order; the last 7 drift upward. */
export const demoImrValues = [10.22, 10.3, 10.16, 10.28, 10.13, 10.25, 10.45, 10.4, 10.1, 10.61, 10.33, 10.13, 10.31, 10.35, 10.51, 10.36, 10.31, 10.37, 10.55, 10.53, 10.41, 10.47, 10.52, 10.5, 10.55, 10.44, 10.68, 10.4, 10.58, 10.5];

/** Capability: 50 yield measurements against LSL 95, USL 105, target 100. */
export const demoCapabilityValues = [99.4, 99.3, 100.6, 100.4, 98.9, 100.4, 100.2, 98.9, 99.2, 100.3, 101.0, 99.8, 101.1, 100.2, 99.7, 99.1, 100.7, 100.5, 102.9, 100.6, 99.9, 99.1, 101.1, 100.1, 97.9, 100.8, 101.9, 100.3, 100.3, 99.9, 102.6, 101.8, 101.9, 99.2, 100.5, 100.4, 98.5, 100.9, 101.8, 101.0, 99.8, 100.9, 100.9, 100.4, 101.2, 102.2, 100.5, 100.4, 101.2, 98.2];

/** Xbar-R: 20 rational subgroups of 5; subgroup 16 is shifted. */
export const demoXbarRSubgroups = [[10.28, 10.29, 10.05, 10.2, 10.21], [10.28, 10.17, 10.25, 10.17, 10.25], [10.23, 10.03, 10.16, 10.12, 10.21], [10.35, 10.18, 10.31, 10.14, 10.04], [10.07, 10.26, 10.15, 10.23, 10.3], [10.3, 10.26, 10.24, 10.04, 10.28], [10.41, 10.28, 10.18, 10.16, 10.06], [10.16, 10.23, 10.27, 10.24, 10.37], [10.31, 10.33, 10.2, 10.08, 10.11], [10.16, 10.28, 10.31, 10.19, 10.25], [10.27, 10.31, 10.18, 10.05, 10.19], [10.18, 10.24, 10.28, 10.22, 10.15], [10.17, 10.18, 10.31, 10.2, 10.0], [10.24, 10.19, 10.24, 10.22, 10.16], [10.08, 10.27, 10.19, 10.19, 10.21], [10.35, 10.39, 10.41, 10.42, 10.4], [10.04, 10.4, 10.2, 10.07, 10.05], [10.21, 10.26, 10.27, 10.4, 10.2], [9.94, 10.23, 10.17, 10.19, 10.17], [10.26, 10.29, 10.19, 10.07, 10.26]];

/** Xbar-S: 20 subgroups of 8; the last three subgroups are shifted. */
export const demoXbarSSubgroups = [[50.1, 49.6, 50.7, 48.5, 48.8, 50.8, 48.6, 50.2], [49.0, 50.5, 49.8, 48.7, 49.9, 48.9, 49.9, 49.2], [50.6, 49.3, 48.3, 49.2, 50.0, 49.4, 49.9, 49.4], [50.0, 49.0, 49.3, 49.8, 50.6, 50.1, 49.3, 50.7], [50.1, 49.5, 49.3, 49.8, 50.7, 50.1, 50.4, 52.0], [49.1, 49.8, 49.2, 49.9, 50.1, 49.4, 50.2, 51.2], [49.0, 49.3, 49.2, 49.6, 49.0, 50.5, 50.5, 48.9], [50.2, 49.4, 50.2, 49.1, 49.5, 51.2, 50.0, 50.9], [50.8, 48.9, 49.4, 49.5, 49.8, 49.2, 50.5, 50.4], [50.0, 49.7, 50.5, 49.7, 50.1, 51.3, 50.8, 50.7], [51.2, 50.1, 50.3, 49.9, 49.4, 49.8, 48.9, 49.7], [50.3, 49.6, 49.3, 50.1, 50.2, 50.9, 50.5, 50.2], [50.2, 50.7, 50.0, 49.2, 50.4, 49.6, 50.2, 51.4], [49.8, 49.6, 49.2, 49.8, 50.1, 51.0, 50.8, 50.7], [49.3, 49.7, 50.1, 49.0, 50.0, 50.8, 49.6, 48.4], [49.7, 50.7, 49.3, 49.6, 49.7, 51.7, 49.9, 50.6], [50.1, 50.4, 48.8, 49.9, 48.8, 50.9, 50.3, 49.5], [49.6, 50.8, 50.0, 52.1, 51.0, 50.8, 51.3, 52.3], [50.9, 51.0, 50.7, 51.6, 51.6, 51.8, 49.9, 50.1], [50.1, 51.7, 51.4, 51.3, 51.1, 50.8, 50.7, 50.7]];

/** Attribute charts: daily nonconforming counts over 25 days; day 19 spikes. */
export const demoAttributeCounts = [7, 5, 5, 6, 9, 4, 6, 10, 1, 9, 7, 3, 2, 4, 6, 11, 5, 5, 27, 6, 5, 6, 4, 9, 1];

/** Attribute charts: equal daily inspection size (valid for p, np, c and u charts). */
export const demoAttributeSizes = [200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 200];

/** EWMA: 30 values, target 50, sigma 1; a small +0.8 shift from point 19. */
export const demoEwmaValues = [50.5, 51.1, 49.5, 52.4, 48.9, 48.0, 49.1, 50.6, 50.7, 51.1, 50.8, 50.4, 50.4, 50.5, 51.0, 51.0, 50.2, 50.0, 50.6, 49.3, 50.2, 50.2, 51.2, 50.8, 48.7, 50.7, 49.6, 50.5, 50.1, 52.6];

/** CUSUM: 30 values, target 50, sigma 1; a +1.0 shift from point 16. */
export const demoCusumValues = [51.7, 49.2, 51.8, 48.7, 48.1, 49.5, 49.9, 51.2, 50.8, 50.0, 51.2, 49.2, 49.9, 49.2, 49.4, 51.3, 52.4, 50.1, 51.7, 50.6, 50.9, 51.6, 51.9, 50.0, 51.4, 50.7, 49.6, 52.2, 49.6, 51.3];

/** Two independent groups: 15 values before improvement. */
export const demoGroupBefore = [101.1, 101.6, 101.5, 98.4, 103.4, 100.2, 100.0, 100.9, 96.9, 100.1, 101.5, 100.7, 99.3, 100.1, 101.2];

/** Two independent groups: 15 values after improvement. */
export const demoGroupAfter = [102.1, 101.5, 101.9, 101.2, 102.3, 100.8, 102.3, 102.1, 102.0, 103.8, 101.7, 102.5, 101.5, 100.6, 101.8];

/** Paired design: 12 samples measured before improvement. */
export const demoPairedBefore = [101.0, 100.6, 101.0, 104.6, 100.0, 100.2, 101.0, 99.7, 99.8, 100.5, 100.7, 101.3];

/** Paired design: the same 12 samples measured after improvement. */
export const demoPairedAfter = [101.3, 102.1, 102.0, 105.7, 101.3, 102.1, 102.3, 100.2, 100.9, 100.9, 101.1, 102.5];

/** One-sample t: 20 measurements tested against target 100. */
export const demoOneSampleValues = [99.9, 101.8, 102.7, 99.9, 98.3, 102.6, 102.4, 99.6, 98.4, 102.0, 101.1, 100.5, 98.7, 102.3, 100.6, 100.7, 101.8, 100.7, 102.9, 102.9];

/** One-way ANOVA: three conditions with 8 measurements each. */
export const demoAnovaGroups = [{"name": "조건 A", "values": [98.1, 98.5, 98.6, 98.3, 97.6, 96.6, 98.4, 97.1]}, {"name": "조건 B", "values": [99.0, 100.2, 99.7, 101.0, 100.4, 100.3, 100.0, 101.9]}, {"name": "조건 C", "values": [102.9, 99.9, 103.0, 102.0, 101.7, 100.2, 101.5, 102.0]}];

/** Crossed Gage R&R: 10 parts x 3 operators x 2 repeats. */
export const demoGageRecords = [["P1", "A", 20.46], ["P1", "A", 20.5], ["P1", "B", 21.35], ["P1", "B", 21.3], ["P1", "C", 20.17], ["P1", "C", 20.48], ["P2", "A", 17.18], ["P2", "A", 16.6], ["P2", "B", 17.01], ["P2", "B", 17.28], ["P2", "C", 16.69], ["P2", "C", 16.91], ["P3", "A", 20.96], ["P3", "A", 21.24], ["P3", "B", 21.7], ["P3", "B", 21.37], ["P3", "C", 20.99], ["P3", "C", 20.77], ["P4", "A", 19.75], ["P4", "A", 19.83], ["P4", "B", 20.07], ["P4", "B", 19.78], ["P4", "C", 19.52], ["P4", "C", 19.15], ["P5", "A", 19.02], ["P5", "A", 18.62], ["P5", "B", 19.15], ["P5", "B", 19.44], ["P5", "C", 18.45], ["P5", "C", 19.31], ["P6", "A", 18.4], ["P6", "A", 18.69], ["P6", "B", 19.14], ["P6", "B", 19.06], ["P6", "C", 18.73], ["P6", "C", 18.49], ["P7", "A", 21.32], ["P7", "A", 21.34], ["P7", "B", 21.48], ["P7", "B", 21.34], ["P7", "C", 20.99], ["P7", "C", 21.51], ["P8", "A", 20.5], ["P8", "A", 19.68], ["P8", "B", 20.64], ["P8", "B", 20.51], ["P8", "C", 20.07], ["P8", "C", 19.59], ["P9", "A", 17.54], ["P9", "A", 17.12], ["P9", "B", 17.14], ["P9", "B", 17.84], ["P9", "C", 17.02], ["P9", "C", 17.27], ["P10", "A", 23.77], ["P10", "A", 24.65], ["P10", "B", 24.64], ["P10", "B", 24.68], ["P10", "C", 23.55], ["P10", "C", 23.94]];

/** 2^3 full factorial with 2 replicates: standard order, temperature, pressure, time, strength. */
export const demoDoeRuns = [[1, 180, 50, 20, 53.2], [2, 220, 50, 20, 59.6], [3, 180, 80, 20, 55.4], [4, 220, 80, 20, 67.2], [5, 180, 50, 40, 54.2], [6, 220, 50, 40, 60.1], [7, 180, 80, 40, 55.2], [8, 220, 80, 40, 69.3], [9, 180, 50, 20, 53.8], [10, 220, 50, 20, 60.2], [11, 180, 80, 20, 56.2], [12, 220, 80, 20, 68.3], [13, 180, 50, 40, 54.6], [14, 220, 50, 40, 60.4], [15, 180, 80, 40, 58.2], [16, 220, 80, 40, 70.3]];

/** Defect types and counts for Pareto analysis. */
export const demoParetoCounts = [["스크래치", 48], ["치수 불량", 31], ["버(Burr)", 19], ["변색", 11], ["기포", 7], ["이물", 4]];

/** Process settings and strength for scatter plots and regression. */
export const demoRegressionRows = [[195.0, 71.0, 58.0], [198.0, 65.0, 60.2], [218.0, 73.0, 64.8], [218.0, 59.0, 62.2], [228.0, 77.0, 67.5], [207.0, 60.0, 60.5], [191.0, 82.0, 60.4], [216.0, 52.0, 61.7], [229.0, 76.0, 67.3], [181.0, 84.0, 58.4], [202.0, 85.0, 64.5], [190.0, 76.0, 60.7], [226.0, 79.0, 66.7], [218.0, 87.0, 65.5], [206.0, 58.0, 59.6], [189.0, 66.0, 56.9], [229.0, 71.0, 66.1], [218.0, 67.0, 65.3], [206.0, 70.0, 60.4], [218.0, 59.0, 62.4], [230.0, 84.0, 66.6], [225.0, 63.0, 64.4], [190.0, 66.0, 57.8], [187.0, 60.0, 60.1], [194.0, 63.0, 58.2], [188.0, 57.0, 57.0], [186.0, 55.0, 56.1], [187.0, 73.0, 56.6], [181.0, 65.0, 54.4], [224.0, 67.0, 64.9]];

export const lines = (values: readonly number[]) => values.join("\n");
export const rows = (subgroups: readonly (readonly number[])[]) => subgroups.map((group) => group.join(" ")).join("\n");
export const demoGageCsv = ["part,operator,measurement", ...demoGageRecords.map((record) => record.join(","))].join("\n");

function csv(header: string[], body: (string | number)[][]) {
  return [header.join(","), ...body.map((row) => row.join(","))].join("\n") + "\n";
}

export type DemoWorksheet = { key: string; name: string; purpose: string; csv: string };

export const demoWorksheets: DemoWorksheet[] = [
  { key: "capability", name: "[데모] 공정능력 측정값", purpose: "공정능력 분석 (규격 95–105, 목표 100), 정규성·기초통계", csv: csv(["순번", "라인", "교대", "측정값"], demoCapabilityValues.map((value, index) => [index + 1, index % 2 ? "L2" : "L1", index % 4 < 2 ? "주간" : "야간", value])) },
  { key: "imr", name: "[데모] I-MR 개별 측정", purpose: "I-MR 관리도 (후반 7점 상승 추세)", csv: csv(["순번", "두께"], demoImrValues.map((value, index) => [index + 1, value])) },
  { key: "xbar-r", name: "[데모] 부분군 측정 (Xbar-R)", purpose: "Xbar-R 관리도 (부분군 20개 × 5)", csv: csv(["부분군", "시료1", "시료2", "시료3", "시료4", "시료5"], demoXbarRSubgroups.map((group, index) => [index + 1, ...group])) },
  { key: "attribute", name: "[데모] 일별 검사·불량", purpose: "p·np·c·u 관리도 (25일, 19일차 급증)", csv: csv(["일자", "검사수", "불량수"], demoAttributeCounts.map((count, index) => [`D${String(index + 1).padStart(2, "0")}`, demoAttributeSizes[index], count])) },
  { key: "before-after", name: "[데모] 개선 전후 비교", purpose: "대응표본 t·Wilcoxon (12쌍), 독립 두 집단 비교", csv: csv(["시료", "개선전", "개선후"], demoPairedBefore.map((value, index) => [`S${index + 1}`, value, demoPairedAfter[index]])) },
  { key: "anova", name: "[데모] 조건별 비교 (ANOVA)", purpose: "일원 분산분석·Kruskal-Wallis (3조건 × 8)", csv: csv(["조건", "측정값"], demoAnovaGroups.flatMap((group) => group.values.map((value) => [group.name, value]))) },
  { key: "gage", name: "[데모] Gage R&R 측정", purpose: "교차 Gage R&R (부품 10 × 측정자 3 × 반복 2)", csv: csv(["part", "operator", "measurement"], demoGageRecords) },
  { key: "doe", name: "[데모] 2³ 요인실험 결과", purpose: "완전요인 DOE (온도·압력·시간, 반복 2)", csv: csv(["표준순서", "온도", "압력", "시간", "강도"], demoDoeRuns) },
  { key: "pareto", name: "[데모] 불량 유형별 건수", purpose: "파레토 분석·체크시트", csv: csv(["불량유형", "건수"], demoParetoCounts) },
  { key: "regression", name: "[데모] 공정 조건과 강도", purpose: "산점도·회귀 분석 (온도·압력 → 강도)", csv: csv(["온도", "압력", "강도"], demoRegressionRows) },
  { key: "xbar-s", name: "[데모] 부분군 측정 (Xbar-S)", purpose: "Xbar-S 관리도 (부분군 20개 × 8, 후반 3개 이동)", csv: csv(["부분군", ...Array.from({ length: 8 }, (_, index) => `시료${index + 1}`)], demoXbarSSubgroups.map((group, index) => [index + 1, ...group])) },
  { key: "ewma-cusum", name: "[데모] 작은 이동 감시 (EWMA·CUSUM)", purpose: "EWMA·CUSUM 관리도 (목표 50, σ 1, 각 30개)", csv: csv(["순번", "EWMA값", "CUSUM값"], demoEwmaValues.map((value, index) => [index + 1, value, demoCusumValues[index]])) },
  { key: "two-groups", name: "[데모] 독립 두 집단 (개선 전·후 로트)", purpose: "독립표본 t·Mann–Whitney (각 15개)", csv: csv(["집단", "측정값"], [...demoGroupBefore.map((value) => ["개선 전", value]), ...demoGroupAfter.map((value) => ["개선 후", value])]) },
  { key: "one-sample", name: "[데모] 목표값 비교 측정", purpose: "단일 표본 t-검정 (20개, 목표 100)", csv: csv(["순번", "측정값"], demoOneSampleValues.map((value, index) => [index + 1, value])) },
  { key: "supplier-lot", name: "[데모] 공급사 입고 검사 판정", purpose: "단일 비율 검정 (100개 중 불량 20, 계약 불량률 5%)", csv: csv(["검사번호", "판정"], Array.from({ length: 100 }, (_, index) => [index + 1, index % 5 === 2 ? "불량" : "양품"])) },
  { key: "line-defects", name: "[데모] 라인별 검사 판정", purpose: "두 비율 비교 (라인 A 100개 중 20, 라인 B 100개 중 5 불량)", csv: csv(["라인", "검사번호", "판정"], [...Array.from({ length: 100 }, (_, index) => ["라인 A", index + 1, index % 5 === 2 ? "불량" : "양품"]), ...Array.from({ length: 100 }, (_, index) => ["라인 B", index + 1, index % 20 === 7 ? "불량" : "양품"])]) },
  { key: "shift-pass", name: "[데모] 교대별 합격 판정", purpose: "카이제곱 독립성 검정 (주간·야간 각 100개)", csv: csv(["교대", "검사번호", "판정"], [...Array.from({ length: 100 }, (_, index) => ["주간", index + 1, index % 10 === 4 ? "불합격" : "합격"]), ...Array.from({ length: 100 }, (_, index) => ["야간", index + 1, index % 10 < 3 ? "불합격" : "합격"])]) },
];

export function findDemoWorksheet(key: string): DemoWorksheet | undefined {
  return demoWorksheets.find((dataset) => dataset.key === key);
}

function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

export function importDemoWorksheet(dataset: DemoWorksheet): Promise<StoredWorksheet> {
  return importCsvWorksheet({ file_name: `demo-${dataset.key}.csv`, worksheet_name: dataset.name, content_base64: toBase64(dataset.csv) });
}

let seeding: Promise<void> | null = null;

/** Imports every demo worksheet once; concurrent callers share the same run. */
export function seedDemoWorksheets(): Promise<void> {
  seeding ??= (async () => {
    for (const dataset of demoWorksheets) await importDemoWorksheet(dataset);
  })().finally(() => { seeding = null; });
  return seeding;
}

/** Full factorial DOE page defaults: 2^3 design with 2 replicates, responses in standard order. */
export const demoDoeFactors = [
  { name: "온도", low: "180", high: "220" },
  { name: "압력", low: "50", high: "80" },
  { name: "시간", low: "20", high: "40" },
];
export const demoDoePredictionLevels = ["200", "65", "30"];
export const demoDoeResponses = demoDoeRuns.map((run) => run[4]);

export const demoFmeaStudyId = "DEMO-PFMEA-001";

const fmeaDemo = {
  name: "[데모] 커넥터 조립 공정 PFMEA",
  steps: [
    { step_id: "STEP-010", sequence: 10, name: "단자 압착", operation: "전선 피복을 벗기고 단자를 압착한다" },
    { step_id: "STEP-020", sequence: 20, name: "하우징 삽입", operation: "압착 단자를 하우징 캐비티에 삽입한다" },
    { step_id: "STEP-030", sequence: 30, name: "통전 검사", operation: "완성품의 도통·절연을 검사한다" },
  ],
  items: [
    { item_id: "FA-001", process_step_id: "STEP-010", structure_element: "압착기", function: "단자를 규정 높이로 압착", requirement: "압착 높이 1.20±0.03 mm", failure_mode: "압착 높이 과소", effect: "접촉 저항 증가로 발열", cause: "금형 마모", prevention_control: "금형 교체 주기 관리", detection_control: "압착 높이 초품·중품 측정", ratings: { severity: 8, occurrence: 5, detection: 4 } },
    { item_id: "FA-002", process_step_id: "STEP-010", structure_element: "피복 탈피기", function: "피복을 규정 길이로 탈피", requirement: "탈피 길이 4.0±0.3 mm", failure_mode: "심선 손상", effect: "인장 강도 저하로 단선", cause: "탈피 칼날 위치 틀어짐", prevention_control: "칼날 셋업 체크리스트", detection_control: "육안 검사", ratings: { severity: 7, occurrence: 4, detection: 6 } },
    { item_id: "FA-003", process_step_id: "STEP-020", structure_element: "작업자", function: "단자를 정위치에 삽입", requirement: "락킹 완전 체결", failure_mode: "단자 반삽입", effect: "사용 중 단자 이탈", cause: "삽입력 부족", prevention_control: "삽입 지그 사용", detection_control: "리테이너 체결 확인", ratings: { severity: 9, occurrence: 3, detection: 5 } },
    { item_id: "FA-004", process_step_id: "STEP-030", structure_element: "검사기", function: "불량품을 걸러냄", requirement: "도통·절연 전수 검사", failure_mode: "검사 누락", effect: "불량품 고객 유출", cause: "검사 프로그램 버전 오류", prevention_control: "프로그램 버전 잠금", detection_control: "일일 마스터 샘플 점검", ratings: { severity: 8, occurrence: 2, detection: 3 } },
  ],
  actions: [
    { action_id: "ACT-001", item_id: "FA-001", description: "압착 높이 실시간 모니터링(CFM) 도입", owner: "생산기술팀" },
    { action_id: "ACT-002", item_id: "FA-002", description: "탈피 길이·심선 손상 비전 검사 추가", owner: "품질팀" },
  ],
};

function inDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/** Auto-loading of demo data is off in unit tests and when VITE_STATPRO_DEMO_SEED=false. */
export const autoSeedDemo = import.meta.env.MODE !== "test" && import.meta.env.VITE_STATPRO_DEMO_SEED !== "false";

let fmeaSeeding: Promise<StoredFmeaStudy> | null = null;

/** Builds a complete demo PFMEA (process steps, failure analyses, actions) through the public API. */
export function createDemoFmeaStudy(): Promise<StoredFmeaStudy> {
  fmeaSeeding ??= buildDemoFmeaStudy().finally(() => { fmeaSeeding = null; });
  return fmeaSeeding;
}

async function buildDemoFmeaStudy(): Promise<StoredFmeaStudy> {
  const actor = "quality.engineer";
  const at = () => new Date().toISOString();
  let stored = await createFmeaStudy({ study_id: demoFmeaStudyId, name: fmeaDemo.name, study_type: "process", standard_version: "customer-standard-2026", actor, occurred_at: at() });
  for (const step of fmeaDemo.steps) stored = await addFmeaProcessStep(demoFmeaStudyId, { ...step, expected_storage_version: stored.storage_version, actor: "process.engineer", occurred_at: at() });
  for (const item of fmeaDemo.items) stored = await addFmeaFailure(demoFmeaStudyId, { ...item, expected_storage_version: stored.storage_version, actor, occurred_at: at() });
  for (const [index, action] of fmeaDemo.actions.entries()) stored = await addFmeaAction(demoFmeaStudyId, { ...action, due_date: inDays(30 + index * 14), expected_storage_version: stored.storage_version, actor, occurred_at: at() });
  return stored;
}
