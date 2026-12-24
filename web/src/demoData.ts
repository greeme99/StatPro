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

// Playbook-03 industry SPC datasets (fixed values generated once; results in playbooks.ts were computed from them).
const injectionWeights = [[25.04,25.0,24.94,25.04],[25.08,25.05,25.04,24.9],[25.04,25.03,25.04,24.92],[25.04,25.01,25.02,24.98],[25.0,25.01,25.0,24.95],[24.98,24.97,24.98,24.94],[24.99,25.01,25.02,24.91],[25.04,24.93,24.96,25.01],[25.06,25.07,25.03,25.04],[24.95,24.94,24.99,24.99],[25.06,24.99,24.94,25.01],[25.01,25.01,25.02,24.98],[25.01,24.94,25.01,25.0],[25.0,24.94,25.04,25.0],[25.02,24.94,25.04,24.95],[25.03,25.0,24.98,24.97],[25.05,24.91,25.02,24.97],[25.09,25.05,24.95,25.12],[25.03,25.09,25.1,25.07],[25.12,25.06,25.08,25.1],[25.08,25.03,25.11,25.11],[25.1,25.07,25.09,25.08],[25.01,25.0,25.13,25.07],[25.02,25.03,25.05,25.07],[25.15,25.08,25.13,25.06]];
const injectionVisual = { inspected: [560,552,573,541,441,600,524,511,557,438,481,449,493,541,465,542,439,571,501,598,507,422,490,593,465], defective: [8,11,10,9,10,18,13,10,13,8,8,10,12,31,5,10,14,10,5,17,12,10,12,15,6] };
const smtSolderHeights = [[116.9,118.2,116.5,120.9,117.3,126.5,115.8,116.0],[114.7,121.6,115.3,124.3,116.9,123.0,127.7,116.9],[107.6,122.6,122.6,119.8,120.0,124.7,113.5,119.9],[127.3,117.7,119.7,119.6,124.2,113.6,118.4,123.5],[125.1,115.4,121.8,119.3,121.8,126.1,114.0,116.7],[118.9,111.7,113.1,119.1,122.5,120.7,118.2,120.1],[122.1,121.7,114.3,113.9,123.5,113.1,123.7,122.7],[117.3,120.4,122.7,118.6,116.8,122.7,122.3,124.4],[115.9,121.3,120.0,123.9,118.8,115.8,121.3,113.2],[116.0,119.3,124.6,114.2,118.1,118.2,112.0,121.5],[117.5,118.8,120.7,115.0,115.1,125.4,119.7,124.2],[125.7,121.4,116.1,127.3,119.0,117.7,121.6,123.5],[122.1,118.5,123.7,117.0,121.6,119.0,116.3,122.8],[122.0,117.9,117.7,120.5,124.0,125.8,118.2,122.8],[126.7,107.6,116.5,104.2,116.4,123.5,120.1,125.5],[118.1,107.0,116.9,130.6,106.4,137.0,116.6,116.3],[109.2,130.6,88.9,122.0,130.7,118.6,119.8,135.4],[106.0,124.7,109.7,117.4,128.9,110.6,120.7,107.7],[116.3,122.6,122.0,114.2,115.8,119.2,114.3,111.6],[137.0,119.5,109.3,145.7,124.3,113.4,119.3,113.9]];
const smtAoi = { boards: [71,63,74,76,66,55,45,65,43,48,63,72,53,46,68,40,53,53,71,41,55,50,56,40,66], defects: [20,27,36,37,33,25,18,36,14,16,82,30,17,24,37,18,26,16,29,11,25,16,27,21,41] };
const coatingThickness = [24.52,24.65,25.86,25.38,25.24,25.88,25.99,24.23,25.07,24.93,24.14,25.57,24.53,25.72,24.69,25.88,25.36,25.6,25.2,24.52,24.42,25.24,25.53,24.67,24.49,26.18,25.5,26.39,25.99,25.44,25.81,24.73,25.01,25.47,25.99,24.98,26.15,25.14,25.47,25.48];
const dissolverConcentration = [31.72,31.82,31.91,31.33,32.63,31.62,32.41,32.08,33.54,31.95,31.76,31.83,31.78,32.76,31.92,32.23,32.39,32.44,32.04,32.36,32.25,32.14,32.76,32.31,32.39,32.71,32.48,32.51,32.57,32.67];
const brewingAlcohol = [14.02,14.17,14.11,14.01,13.89,13.85,14.23,14.24,13.64,14.13,13.83,13.94,14.3,14.28,14.21,13.92,14.15,14.27,14.44,14.12,13.92,14.19,14.15,14.12,14.06,13.93,14.21,14.26,13.87,14.11];
const mixingBrix = [[12.18,12.04,11.78],[12.01,12.0,12.1],[11.98,12.08,11.95],[12.14,12.03,12.01],[11.93,11.95,11.74],[12.01,11.97,12.24],[11.89,12.14,12.01],[12.16,12.06,11.67],[11.85,11.82,11.93],[12.11,12.06,11.85],[11.74,11.89,11.93],[12.42,11.58,11.83],[12.7,11.85,12.06],[12.13,11.95,12.32],[11.91,11.85,11.79],[11.95,12.12,11.76],[11.92,12.05,11.99],[12.0,11.99,11.89],[12.04,12.06,11.74],[11.7,11.96,11.75]];
const netContent = [501.2,504.3,502.2,501.0,500.1,503.1,502.8,502.1,504.2,501.0,502.4,504.5,502.4,503.8,500.4,502.6,503.6,503.9,504.9,504.7,502.6,503.6,504.7,504.3,504.3,502.9,502.2,504.9,504.8,505.9,505.0,502.0,502.4,501.8,503.9,502.6,501.5,504.1,502.8,503.6,501.8,504.2,503.3,504.5,502.5,501.2,503.8,505.0,502.8,504.6];

// Playbook-04 DOE datasets: rows in the run order StatPro generates with randomization off (fixed values; results in playbooks.ts were computed from them).
export const doeInjection = [[60.0,280.0,80.0,15.0,49.884],[90.0,280.0,80.0,15.0,49.96],[60.0,310.0,80.0,15.0,49.93],[90.0,310.0,80.0,15.0,49.989],[60.0,280.0,100.0,15.0,49.874],[90.0,280.0,100.0,15.0,49.937],[60.0,310.0,100.0,15.0,49.918],[90.0,310.0,100.0,15.0,49.99],[60.0,280.0,80.0,25.0,49.88],[90.0,280.0,80.0,25.0,49.987],[60.0,310.0,80.0,25.0,49.923],[90.0,310.0,80.0,25.0,50.025],[60.0,280.0,100.0,25.0,49.862],[90.0,280.0,100.0,25.0,49.976],[60.0,310.0,100.0,25.0,49.897],[90.0,310.0,100.0,25.0,50.013],[75.0,295.0,90.0,20.0,49.94],[75.0,295.0,90.0,20.0,49.931],[75.0,295.0,90.0,20.0,49.944]];
export const doePress = [[1,0.3,8.0,0.0,0.0,1.18],[1,0.0,12.0,0.0,0.0,0.95],[1,0.0,8.0,0.1,0.0,0.36],[1,0.3,12.0,0.1,0.0,2.09],[1,0.0,8.0,0.0,1.0,0.4],[1,0.3,12.0,0.0,1.0,1.81],[1,0.3,8.0,0.1,1.0,1.55],[1,0.0,12.0,0.1,1.0,1.11],[2,0.0,8.0,0.0,0.0,0.39],[2,0.3,12.0,0.0,0.0,1.7],[2,0.3,8.0,0.1,0.0,1.47],[2,0.0,12.0,0.1,0.0,1.01],[2,0.3,8.0,0.0,1.0,1.25],[2,0.0,12.0,0.0,1.0,1.07],[2,0.0,8.0,0.1,1.0,0.49],[2,0.3,12.0,0.1,1.0,2.15]];
export const doeSmtPrint = [[30.0,5.0,0.0,0.5,15.0,118.9],[60.0,5.0,0.0,0.5,5.0,118.2],[30.0,9.0,0.0,0.5,5.0,107.9],[60.0,9.0,0.0,0.5,15.0,105.4],[30.0,5.0,0.5,0.5,5.0,134.4],[60.0,5.0,0.5,0.5,15.0,131.0],[30.0,9.0,0.5,0.5,15.0,111.9],[60.0,9.0,0.5,0.5,5.0,112.3],[30.0,5.0,0.0,2.0,5.0,121.0],[60.0,5.0,0.0,2.0,15.0,117.4],[30.0,9.0,0.0,2.0,15.0,110.4],[60.0,9.0,0.0,2.0,5.0,105.4],[30.0,5.0,0.5,2.0,15.0,136.2],[60.0,5.0,0.5,2.0,5.0,133.6],[30.0,9.0,0.5,2.0,5.0,115.8],[60.0,9.0,0.5,2.0,15.0,112.7]];
export const doeSpray = [[1.8,1.2,4.6,55.9,33.2],[2.2,1.2,4.6,61.0,38.1],[1.8,1.6,4.6,59.3,35.9],[2.2,1.6,4.6,70.7,42.4],[1.8,1.2,5.4,54.6,34.1],[2.2,1.2,5.4,60.1,38.4],[1.8,1.6,5.4,58.0,37.3],[2.2,1.6,5.4,69.8,43.8],[2.0,1.4,5.0,60.3,38.4],[2.0,1.4,5.0,61.8,38.0],[2.0,1.4,5.0,60.7,38.4]];
export const doeSputter = [[150.0,3.0,8.0,83.6],[250.0,3.0,8.0,109.0],[150.0,7.0,8.0,69.3],[250.0,7.0,8.0,96.5],[150.0,5.0,6.0,70.7],[250.0,5.0,6.0,97.6],[150.0,5.0,10.0,91.0],[250.0,5.0,10.0,122.3],[200.0,3.0,6.0,87.5],[200.0,7.0,6.0,76.7],[200.0,3.0,10.0,110.8],[200.0,7.0,10.0,96.9],[200.0,5.0,8.0,98.2],[200.0,5.0,8.0,97.2],[200.0,5.0,8.0,99.7]];
export const doeDissolve = [[1.0,1.0,70.0,35.5],[5.0,1.0,70.0,50.8],[1.0,5.0,70.0,42.3],[5.0,5.0,70.0,56.6],[1.0,1.0,100.0,44.2],[5.0,1.0,100.0,65.6],[1.0,5.0,100.0,50.2],[5.0,5.0,100.0,72.6],[3.0,3.0,85.0,55.7],[3.0,3.0,85.0,56.2],[3.0,3.0,85.0,54.9]];
export const doeBrew = [[24.0,18.0,2.0,7.43],[30.0,18.0,2.0,7.51],[24.0,30.0,2.0,6.32],[30.0,30.0,2.0,7.32],[24.0,24.0,1.0,7.46],[30.0,24.0,1.0,7.7],[24.0,24.0,3.0,7.29],[30.0,24.0,3.0,7.94],[27.0,18.0,1.0,7.85],[27.0,30.0,1.0,7.39],[27.0,18.0,3.0,8.27],[27.0,30.0,3.0,7.32],[27.0,24.0,2.0,8.38],[27.0,24.0,2.0,8.16],[27.0,24.0,2.0,8.45]];
export const doeCookie = [[50.0,30.0,8.21],[70.0,30.0,9.09],[50.0,45.0,8.84],[70.0,45.0,10.24],[45.8579,37.5,8.29],[74.1421,37.5,9.71],[60.0,26.8934,8.53],[60.0,48.1066,9.83],[60.0,37.5,9.51],[60.0,37.5,9.5],[60.0,37.5,9.52],[60.0,37.5,9.56],[60.0,37.5,9.62]];
export const doeSauce = [[4.0,0.3,8.0,6.0,2.5,0.6,5.0,2892.0],[4.0,0.1,14.0,6.0,2.5,0.2,5.0,2419.0],[2.0,0.3,14.0,6.0,1.5,0.2,5.0,2125.0],[4.0,0.3,14.0,3.0,1.5,0.2,10.0,3137.0],[4.0,0.3,8.0,3.0,1.5,0.6,5.0,3140.0],[4.0,0.1,8.0,3.0,2.5,0.2,10.0,2617.0],[2.0,0.1,8.0,6.0,1.5,0.6,10.0,1711.0],[2.0,0.1,14.0,3.0,2.5,0.6,5.0,1764.0],[2.0,0.3,8.0,6.0,2.5,0.2,10.0,2134.0],[4.0,0.1,14.0,6.0,1.5,0.6,10.0,2555.0],[2.0,0.3,14.0,3.0,2.5,0.6,10.0,2407.0],[2.0,0.1,8.0,3.0,1.5,0.2,5.0,1775.0]];
export const doeConnector = [[0.2,0.3,0.4,1.058],[0.3,0.3,0.4,1.542],[0.2,0.6,0.4,0.942],[0.3,0.6,0.4,1.39],[0.2,0.3,0.8,1.477],[0.3,0.3,0.8,2.207],[0.2,0.6,0.8,1.305],[0.3,0.6,0.8,1.987],[0.2,0.45,0.6,1.244],[0.3,0.45,0.6,1.8],[0.25,0.3,0.6,1.607],[0.25,0.6,0.6,1.458],[0.25,0.45,0.4,1.193],[0.25,0.45,0.8,1.717],[0.25,0.45,0.6,1.525],[0.25,0.45,0.6,1.532],[0.25,0.45,0.6,1.53],[0.25,0.45,0.6,1.516]];

// Playbook-05 semiconductor etch-line datasets (fixed values generated once; results in playbooks.ts were computed from them).
const etchCdGage = [["W01","SEM-1",44.13],["W01","SEM-1",43.79],["W01","SEM-2",44.02],["W01","SEM-2",44.08],["W01","SEM-3",43.91],["W01","SEM-3",43.76],["W02","SEM-1",45.3],["W02","SEM-1",45.22],["W02","SEM-2",45.46],["W02","SEM-2",45.32],["W02","SEM-3",45.2],["W02","SEM-3",45.0],["W03","SEM-1",44.52],["W03","SEM-1",44.77],["W03","SEM-2",44.91],["W03","SEM-2",44.5],["W03","SEM-3",44.69],["W03","SEM-3",44.42],["W04","SEM-1",44.79],["W04","SEM-1",44.73],["W04","SEM-2",44.91],["W04","SEM-2",45.04],["W04","SEM-3",44.74],["W04","SEM-3",44.57],["W05","SEM-1",45.6],["W05","SEM-1",45.81],["W05","SEM-2",45.71],["W05","SEM-2",45.83],["W05","SEM-3",45.36],["W05","SEM-3",45.8],["W06","SEM-1",45.52],["W06","SEM-1",45.43],["W06","SEM-2",45.6],["W06","SEM-2",45.66],["W06","SEM-3",45.28],["W06","SEM-3",45.34],["W07","SEM-1",45.98],["W07","SEM-1",45.79],["W07","SEM-2",46.11],["W07","SEM-2",46.01],["W07","SEM-3",45.8],["W07","SEM-3",45.82],["W08","SEM-1",44.69],["W08","SEM-1",44.6],["W08","SEM-2",44.67],["W08","SEM-2",44.72],["W08","SEM-3",44.35],["W08","SEM-3",44.48],["W09","SEM-1",44.78],["W09","SEM-1",44.68],["W09","SEM-2",44.85],["W09","SEM-2",44.66],["W09","SEM-3",44.48],["W09","SEM-3",44.56],["W10","SEM-1",45.75],["W10","SEM-1",45.73],["W10","SEM-2",45.82],["W10","SEM-2",45.83],["W10","SEM-3",45.6],["W10","SEM-3",45.65]];
const etchCdWafer = [[45.0,44.77,44.43,44.68,43.89,44.76,43.78,44.72,44.96],[44.78,44.98,45.81,45.1,45.58,44.75,44.76,45.18,45.36],[44.95,45.29,44.12,44.24,44.33,45.4,45.24,45.61,45.12],[45.18,45.22,45.67,45.27,45.33,45.85,44.9,44.18,44.82],[45.64,45.08,44.74,44.93,44.8,45.69,44.55,46.32,45.41],[45.64,44.63,43.95,44.72,44.26,44.43,45.29,45.97,44.58],[44.42,44.25,44.29,44.79,45.42,45.38,45.26,44.9,45.4],[44.72,44.01,44.72,44.19,44.52,45.23,44.84,44.78,45.24],[44.71,45.05,44.42,45.1,44.12,44.88,44.17,44.94,44.47],[45.94,44.29,44.12,44.79,45.52,44.06,44.98,45.69,45.35],[43.24,44.45,44.2,43.9,44.39,45.24,45.2,44.92,44.86],[43.78,44.89,45.28,44.23,44.4,44.04,44.76,45.08,45.45],[45.23,44.38,44.47,44.38,43.85,45.37,45.52,45.73,45.91],[44.65,44.36,43.81,45.16,45.21,44.17,44.31,44.84,44.79],[44.39,44.44,44.7,44.37,44.59,43.84,45.35,45.14,44.99],[45.47,44.93,45.18,44.66,44.96,44.8,45.4,44.84,45.24],[44.56,44.51,44.5,44.73,45.11,45.33,45.49,44.76,46.02],[44.92,45.34,45.51,44.87,45.08,45.06,44.73,44.89,44.98],[45.72,44.92,44.36,45.72,45.05,44.45,46.01,44.87,45.19],[44.89,45.1,44.74,45.36,45.17,45.27,46.39,46.15,46.53],[46.77,45.07,45.26,45.67,45.03,46.15,46.05,46.85,46.8],[45.02,44.65,45.29,45.0,44.82,44.45,46.04,47.03,46.8],[44.57,44.67,44.77,44.9,45.3,44.38,47.09,46.44,47.03],[43.99,44.75,45.42,45.98,44.68,44.81,46.72,46.78,46.7],[44.25,45.26,44.82,45.3,45.29,44.33,47.29,47.45,47.22]];
const etchRateMonitor = [300.4,297.2,298.3,299.7,299.8,299.6,301.1,298.7,301.9,303.1,301.9,299.8,299.0,301.9,300.7,296.9,299.9,299.9,300.5,299.0,296.7,300.0,299.3,297.9,299.9,301.5,301.9,301.0,302.6,300.3,302.3,303.6,300.7,300.2,301.2,302.0,299.2,304.5,302.7,300.6];
const etchParticles = {"wafers":[29,20,20,20,25,26,22,27,28,29,25,30,30,29,24,30,27,28,24,29,28,28,21,27,29],"defects":[25,20,16,15,24,16,19,23,17,23,31,21,30,21,14,23,58,18,26,27,15,14,17,24,23]};
const etchChamberMatch = {"CH-A":[300.5,299.9,301.1,299.4,301.0,300.5,299.0,299.0,301.1,300.0],"CH-B":[299.7,304.1,302.4,300.0,300.1,299.2,301.3,300.8,300.3,300.4],"CH-C":[299.2,300.3,300.9,298.5,301.2,300.5,297.5,300.8,300.8,303.1],"CH-D":[295.8,298.1,296.7,299.3,297.0,295.3,295.6,297.2,296.0,297.0]};
const etchUniformity = [[2.27,1.81],[2.96,2.42],[2.9,2.51],[3.23,2.62],[2.33,1.82],[3.05,2.49],[2.14,1.72],[2.1,1.76],[2.62,1.81],[2.78,2.21],[2.43,2.12],[2.17,1.58]];
const etchRework = {"CH-A":3,"CH-B":4,"CH-C":2,"CH-D":11};
const etchDefectPareto = [["파티클",46],["식각 잔류물",31],["마이크로마스킹",17],["CD 이탈",12],["노칭",7],["언더컷",5],["기타",4]];
const etchRfHours = [[0,313.1],[20,310.4],[40,311.5],[60,310.6],[80,310.3],[100,308.6],[120,307.7],[140,307.0],[160,306.9],[180,305.8],[200,307.8],[220,306.2],[240,305.1],[260,305.4],[280,302.6],[300,303.9],[320,304.8],[340,301.9],[360,300.5],[380,301.3],[400,299.3],[420,299.2],[440,299.5],[460,297.8],[480,297.4],[500,296.8],[520,296.6],[540,296.2],[560,295.7],[580,293.7]];
export const etchDoeScreen = [[800.0,150.0,5.0,150.0,200.0,10.0,40.0,338.4],[800.0,50.0,15.0,150.0,200.0,2.0,40.0,327.3],[400.0,150.0,15.0,150.0,100.0,2.0,40.0,308.5],[800.0,150.0,15.0,50.0,100.0,2.0,60.0,335.8],[800.0,150.0,5.0,50.0,100.0,10.0,40.0,316.2],[800.0,50.0,5.0,50.0,200.0,2.0,60.0,293.0],[400.0,50.0,5.0,150.0,100.0,10.0,60.0,262.7],[400.0,50.0,15.0,50.0,200.0,10.0,40.0,257.6],[400.0,150.0,5.0,150.0,200.0,2.0,60.0,299.5],[800.0,50.0,15.0,150.0,100.0,10.0,60.0,322.4],[400.0,150.0,15.0,50.0,200.0,10.0,60.0,290.0],[400.0,50.0,5.0,50.0,100.0,2.0,40.0,252.1]];
export const etchDoeRsm = [[80.0,6.0,6.0,-1.41,2.94,24.1],[140.0,6.0,6.0,1.16,2.47,16.5],[80.0,12.0,6.0,-2.63,4.26,29.1],[140.0,12.0,6.0,0.21,3.52,20.6],[80.0,9.0,3.0,-2.38,2.79,22.4],[140.0,9.0,3.0,-0.22,2.09,12.6],[80.0,9.0,9.0,-0.75,3.11,28.3],[140.0,9.0,9.0,2.59,2.45,19.6],[110.0,6.0,3.0,-0.82,2.09,17.1],[110.0,12.0,3.0,-1.88,3.29,20.8],[110.0,6.0,9.0,1.48,2.21,24.1],[110.0,12.0,9.0,0.25,3.46,27.0],[110.0,9.0,6.0,-0.5,1.98,22.6],[110.0,9.0,6.0,-0.8,2.16,24.7],[110.0,9.0,6.0,-0.7,2.14,23.6]];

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
  { key: "injection-weight", name: "[데모] 사출 성형품 중량(4캐비티)", purpose: "Xbar-R 관리도와 공정능력 (부분군 25 × 캐비티 4, 규격 24.70~25.30 g)", csv: csv(["부분군", "캐비티", "중량(g)"], injectionWeights.flatMap((group, index) => group.map((value, cavity) => [index + 1, `C${cavity + 1}`, value]))) },
  { key: "injection-visual", name: "[데모] 사출 외관 불량 일별 검사", purpose: "p 관리도 (25일, 검사 수가 매일 다름)", csv: csv(["일자", "검사수", "외관불량수"], injectionVisual.inspected.map((size, index) => [index + 1, size, injectionVisual.defective[index]])) },
  { key: "smt-solder-height", name: "[데모] SMT 솔더 페이스트 높이(SPI)", purpose: "Xbar-S 관리도 (보드 20 × 패드 8, 목표 120 µm)", csv: csv(["보드", "패드", "솔더높이(µm)"], smtSolderHeights.flatMap((board, index) => board.map((value, pad) => [index + 1, pad + 1, value]))) },
  { key: "smt-aoi-defects", name: "[데모] SMT AOI 로트별 결점 수", purpose: "u 관리도 (25로트, 검사 보드 수가 로트마다 다름)", csv: csv(["로트", "검사보드수", "결점수"], smtAoi.boards.map((size, index) => [index + 1, size, smtAoi.defects[index]])) },
  { key: "coating-thickness", name: "[데모] 스프레이 도장 막두께", purpose: "EWMA·CUSUM·I-MR 비교 (시간별 40개, 목표 25.0 µm, σ 0.6)", csv: csv(["순번", "막두께(µm)"], coatingThickness.map((value, index) => [index + 1, value])) },
  { key: "dissolver-concentration", name: "[데모] 용해로 차지별 용해액 농도", purpose: "I-MR 관리도 (30차지, 21차지부터 원료 로트 변경)", csv: csv(["차지", "원료로트", "농도(%)"], dissolverConcentration.map((value, index) => [index + 1, index < 20 ? "R-101" : "R-102", value])) },
  { key: "brewing-alcohol", name: "[데모] 발효 탱크별 알코올 도수", purpose: "I-MR과 공정능력 (30탱크, 규격 13.5~14.5%)", csv: csv(["탱크", "알코올도수(%)"], brewingAlcohol.map((value, index) => [index + 1, value])) },
  { key: "mixing-brix", name: "[데모] 원료 배합 배치별 당도", purpose: "Xbar-R 관리도 (배치 20 × 믹서 상·중·하 3곳)", csv: csv(["배치", "채취위치", "당도(Brix)"], mixingBrix.flatMap((batch, index) => batch.map((value, spot) => [index + 1, ["상", "중", "하"][spot], value]))) },
  { key: "net-content", name: "[데모] 포장 내용량", purpose: "한쪽 규격 공정능력 (50개, 표시량 500 g)", csv: csv(["순번", "내용량(g)"], netContent.map((value, index) => [index + 1, value])) },
  { key: "doe-injection", name: "[데모] DOE 사출 치수(2⁴ + 중심점)", purpose: "완전요인 2⁴, 중심점 3 (19회, 목표 길이 50.00 mm)", csv: csv(["실행순서", "보압(MPa)", "수지온도(℃)", "금형온도(℃)", "냉각시간(s)", "길이(mm)"], doeInjection.map((row, index) => [index + 1, ...row])) },
  { key: "doe-press", name: "[데모] DOE 프레스 스프링백(블록 2)", purpose: "완전요인 2⁴, 일자 블록 2 (16회, 굽힘 각도 편차)", csv: csv(["실행순서", "블록(일자)", "하사점보정(mm)", "클리어런스(%)", "펀치R(mm)", "윤활(0·1)", "각도편차(°)"], doePress.map((row, index) => [index + 1, ...row])) },
  { key: "doe-smt-print", name: "[데모] DOE SMT 인쇄(2⁵⁻¹)", purpose: "부분요인 2⁵⁻¹ 해상도 V (16회, 솔더 높이)", csv: csv(["실행순서", "인쇄속도(mm/s)", "스퀴지압력(kg)", "스냅오프(mm)", "분리속도(mm/s)", "클리닝주기(장)", "솔더높이(µm)"], doeSmtPrint.map((row, index) => [index + 1, ...row])) },
  { key: "doe-spray", name: "[데모] DOE 스프레이 도장(2³ + 중심점)", purpose: "완전요인 2³, 중심점 3, 응답 2개 (도막두께·도료사용량)", csv: csv(["실행순서", "분사시간(s)", "노즐크기(mm)", "공기압(bar)", "도막두께(µm)", "도료사용량(g)"], doeSpray.map((row, index) => [index + 1, ...row])) },
  { key: "doe-sputter", name: "[데모] DOE 스퍼터 증착(Box–Behnken)", purpose: "Box–Behnken 3요인 15회 (막두께)", csv: csv(["실행순서", "파워(W)", "압력(mTorr)", "시간(min)", "막두께(nm)"], doeSputter.map((row, index) => [index + 1, ...row])) },
  { key: "doe-dissolve", name: "[데모] DOE 용해 조건(2³ + 중심점)", purpose: "완전요인 2³, 중심점 3 (11회, 용해율)", csv: csv(["실행순서", "산농도(M)", "시간(h)", "온도(℃)", "용해율(%)"], doeDissolve.map((row, index) => [index + 1, ...row])) },
  { key: "doe-brew", name: "[데모] DOE 발효 조건(Box–Behnken)", purpose: "Box–Behnken 3요인 15회 (관능점수)", csv: csv(["실행순서", "발효온도(℃)", "발효시간(h)", "접종량(g/L)", "관능점수"], doeBrew.map((row, index) => [index + 1, ...row])) },
  { key: "doe-cookie", name: "[데모] DOE 쿠키 배합(중심합성)", purpose: "회전 가능 중심합성 2요인 13회 (퍼짐비)", csv: csv(["실행순서", "설탕(g)", "유지(g)", "퍼짐비"], doeCookie.map((row, index) => [index + 1, ...row])) },
  { key: "doe-sauce", name: "[데모] DOE 소스 원료 선별(Plackett–Burman)", purpose: "Plackett–Burman 7요인 12회 (점도)", csv: csv(["실행순서", "전분(%)", "잔탄검(%)", "설탕(%)", "식초(%)", "소금(%)", "유화제(%)", "물엿(%)", "점도(cP)"], doeSauce.map((row, index) => [index + 1, ...row])) },
  { key: "doe-connector", name: "[데모] DOE 커넥터 단자 설계(면중심 중심합성)", purpose: "면중심 중심합성 3요인 18회 (접촉력)", csv: csv(["실행순서", "판두께(mm)", "굽힘R(mm)", "변위(mm)", "접촉력(N)"], doeConnector.map((row, index) => [index + 1, ...row])) },
  { key: "etch-chamber-match", name: "[데모] 에칭 챔버별 식각률", purpose: "일원 분산분석·쌍별 비교·동등성 (챔버 4대 × 모니터 웨이퍼 10장)", csv: csv(["챔버", "웨이퍼", "식각률(nm/min)"], Object.entries(etchChamberMatch).flatMap(([chamber, values]) => values.map((value, index) => [chamber, index + 1, value]))) },
  { key: "etch-cd-gage", name: "[데모] CD-SEM 측정 Gage R&R", purpose: "교차 Gage R&R과 % Tolerance (웨이퍼 10 × CD-SEM 3대 × 반복 2, 공차 6 nm)", csv: csv(["웨이퍼", "CD-SEM", "CD(nm)"], etchCdGage) },
  { key: "etch-cd-wafer", name: "[데모] 식각 후 CD 웨이퍼 9개 사이트", purpose: "Xbar-S 관리도와 공정능력 (웨이퍼 25 × 사이트 9, 규격 42~48 nm)", csv: csv(["웨이퍼", "사이트", "CD(nm)"], etchCdWafer.flatMap((wafer, index) => wafer.map((value, site) => [index + 1, site + 1, value]))) },
  { key: "etch-rate-monitor", name: "[데모] 모니터 웨이퍼 일별 식각률", purpose: "EWMA·CUSUM·I-MR 비교 (40일, 목표 300 nm/min, σ 1.5)", csv: csv(["일자", "식각률(nm/min)"], etchRateMonitor.map((value, index) => [index + 1, value])) },
  { key: "etch-particles", name: "[데모] 일별 파티클 결점", purpose: "u 관리도 (25일, 검사 웨이퍼 수가 매일 다름)", csv: csv(["일자", "검사웨이퍼수", "파티클결점수"], etchParticles.wafers.map((size, index) => [index + 1, size, etchParticles.defects[index]])) },
  { key: "etch-uniformity", name: "[데모] ESC 온도 보정 전후 균일도", purpose: "대응표본 t (챔버 12대, 웨이퍼 내 불균일도 NU %)", csv: csv(["챔버", "보정전NU(%)", "보정후NU(%)"], etchUniformity.map(([before, after], index) => [`E${String(index + 1).padStart(2, "0")}`, before, after])) },
  { key: "etch-rework", name: "[데모] 챔버별 재작업 판정", purpose: "카이제곱 독립성 (챔버 4대 × 웨이퍼 100장)", csv: csv(["챔버", "웨이퍼", "판정"], Object.entries(etchRework).flatMap(([chamber, rework]) => Array.from({ length: 100 }, (_, index) => [chamber, index + 1, index < rework ? "재작업" : "양호"]))) },
  { key: "etch-defect-pareto", name: "[데모] 에칭 결함 유형별 건수", purpose: "파레토 분석 (결함 7종, 122건)", csv: csv(["결함유형", "건수"], etchDefectPareto) },
  { key: "etch-rf-hours", name: "[데모] 습식 세정 후 RF 시간과 식각률", purpose: "선형회귀와 예측구간 (30점, 0~580시간)", csv: csv(["RF시간(h)", "식각률(nm/min)"], etchRfHours) },
  { key: "etch-doe-screen", name: "[데모] DOE 식각 레시피 선별(Plackett–Burman)", purpose: "Plackett–Burman 7요인 12회 (식각률)", csv: csv(["실행순서", "소스파워(W)", "바이어스파워(W)", "압력(mTorr)", "Cl2(sccm)", "HBr(sccm)", "O2(sccm)", "ESC온도(℃)", "식각률(nm/min)"], etchDoeScreen.map((row, index) => [index + 1, ...row])) },
  { key: "etch-doe-rsm", name: "[데모] DOE 식각 레시피 최적화(Box–Behnken)", purpose: "Box–Behnken 3요인 15회, 응답 3개 (CD 바이어스·NU·선택비)", csv: csv(["실행순서", "바이어스파워(W)", "압력(mTorr)", "O2(sccm)", "CD바이어스(nm)", "NU(%)", "선택비"], etchDoeRsm.map((row, index) => [index + 1, ...row])) },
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

/** The demo import that is still running, if any, so a page can wait for it instead of importing the same sheet twice. */
export function pendingDemoSeeding(): Promise<void> | null {
  return seeding;
}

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
