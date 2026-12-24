// Playbook-04/05 DOE cases as ready-to-run page settings, so a scenario needs no manual typing.
// Values come from the same fixed demo arrays the playbook results were computed from.
import {
  demoDoeFactors, demoDoePredictionLevels, demoDoeResponses, doeBrew, doeConnector, doeCookie, doeDissolve, doeInjection, doePress,
  doeSauce, doeSmtPrint, doeSpray, doeSputter, etchDoeRsm, etchDoeScreen, lines,
} from "./demoData";

export type PresetFactor = { name: string; low: string; high: string };
type Preset = { key: string; label: string; factors: PresetFactor[] };

const factor = (name: string, low: number, high: number): PresetFactor => ({ name, low: String(low), high: String(high) });
const column = (rows: readonly (readonly number[])[], index: number) => lines(rows.map((row) => row[index]));

export type FullFactorialPreset = Preset & {
  responseName: string; responses: string; replicates: number; centerPoints: number; blocks: 1 | 2 | 4 | 8 | 16;
  interactionOrder: number; predictionLevels: string[]; goal: "maximize" | "minimize";
};

export const fullFactorialPresets: FullFactorialPreset[] = [
  { key: "strength", label: "기본 예제 · 2³ 강도(온도·압력·시간, 반복 2)", factors: demoDoeFactors.map((item) => ({ ...item })), responseName: "강도", responses: lines(demoDoeResponses), replicates: 2, centerPoints: 0, blocks: 1, interactionOrder: 2, predictionLevels: [...demoDoePredictionLevels], goal: "maximize" },
  { key: "injection", label: "D-2·E-1 · 사출 하우징 길이(2⁴ + 중심점 3)", factors: [factor("보압", 60, 90), factor("수지온도", 280, 310), factor("금형온도", 80, 100), factor("냉각시간", 15, 25)], responseName: "길이", responses: column(doeInjection, 4), replicates: 1, centerPoints: 3, blocks: 1, interactionOrder: 2, predictionLevels: ["90", "305", "90", "20"], goal: "maximize" },
  { key: "press", label: "E-2 · 프레스 스프링백(2⁴, 일자 블록 2)", factors: [factor("하사점보정", 0, 0.3), factor("클리어런스", 8, 12), factor("펀치R", 0, 0.1), factor("윤활", 0, 1)], responseName: "각도편차", responses: column(doePress, 5), replicates: 1, centerPoints: 0, blocks: 2, interactionOrder: 2, predictionLevels: ["0", "8", "0", "1"], goal: "minimize" },
  { key: "spray", label: "P-1 · 스프레이 도막두께(2³ + 중심점 3)", factors: [factor("분사시간", 1.8, 2.2), factor("노즐크기", 1.2, 1.6), factor("공기압", 4.6, 5.4)], responseName: "도막두께", responses: column(doeSpray, 3), replicates: 1, centerPoints: 3, blocks: 1, interactionOrder: 2, predictionLevels: ["2", "1.4", "5"], goal: "maximize" },
  { key: "dissolve", label: "H-1 · 용해율(2³ + 중심점 3)", factors: [factor("산농도", 1, 5), factor("시간", 1, 5), factor("온도", 70, 100)], responseName: "용해율", responses: column(doeDissolve, 3), replicates: 1, centerPoints: 3, blocks: 1, interactionOrder: 2, predictionLevels: ["3", "3", "85"], goal: "maximize" },
];

export type FractionalPreset = Preset & { generators: { factor: string; terms: string }[]; responseName: string; responses: string };

export const fractionalPresets: FractionalPreset[] = [
  { key: "smt-print", label: "E-3 · SMT 솔더 인쇄(2⁵⁻¹ 해상도 V)", factors: [factor("인쇄속도", 30, 60), factor("스퀴지압력", 5, 9), factor("스냅오프", 0, 0.5), factor("분리속도", 0.5, 2), factor("클리닝주기", 5, 15)], generators: [{ factor: "클리닝주기", terms: "인쇄속도 스퀴지압력 스냅오프 분리속도" }], responseName: "솔더높이", responses: column(doeSmtPrint, 5) },
];

export type PlackettBurmanPreset = Preset & { runs: number; responseName: string; responses: string };

export const plackettBurmanPresets: PlackettBurmanPreset[] = [
  { key: "sauce", label: "G-3 · 소스 원료 7종 점도 선별(12회)", factors: [factor("전분", 2, 4), factor("잔탄검", 0.1, 0.3), factor("설탕", 8, 14), factor("식초", 3, 6), factor("소금", 1.5, 2.5), factor("유화제", 0.2, 0.6), factor("물엿", 5, 10)], runs: 12, responseName: "점도", responses: column(doeSauce, 7) },
  { key: "etch-screen", label: "T-12 · 식각 레시피 7인자 식각률 선별(12회)", factors: [factor("소스파워", 400, 800), factor("바이어스파워", 50, 150), factor("압력", 5, 15), factor("Cl2", 50, 150), factor("HBr", 100, 200), factor("O2", 2, 10), factor("ESC온도", 40, 60)], runs: 12, responseName: "식각률", responses: column(etchDoeScreen, 7) },
];

export type SurfacePreset = Preset & { centerPoints: number; responseName: string; responses: string; explore: boolean; plotFactorX: number; plotFactorY: number };

const etchRsmFactors = () => [factor("바이어스파워", 80, 140), factor("압력", 6, 12), factor("O2", 3, 9)];

export const boxBehnkenPresets: SurfacePreset[] = [
  { key: "sputter", label: "P-2 · 스퍼터 막두께(3요인 15회)", factors: [factor("파워", 150, 250), factor("압력", 3, 7), factor("시간", 6, 10)], centerPoints: 3, responseName: "막두께", responses: column(doeSputter, 3), explore: true, plotFactorX: 0, plotFactorY: 1 },
  { key: "brew", label: "G-1 · 발효 관능점수(3요인 15회)", factors: [factor("발효온도", 24, 30), factor("발효시간", 18, 30), factor("접종량", 1, 3)], centerPoints: 3, responseName: "관능점수", responses: column(doeBrew, 3), explore: true, plotFactorX: 0, plotFactorY: 1 },
  { key: "etch-cd", label: "T-13 · 식각 레시피 CD바이어스(3요인 15회)", factors: etchRsmFactors(), centerPoints: 3, responseName: "CD바이어스", responses: column(etchDoeRsm, 3), explore: false, plotFactorX: 0, plotFactorY: 1 },
  { key: "etch-nu", label: "T-13 · 식각 레시피 NU(3요인 15회)", factors: etchRsmFactors(), centerPoints: 3, responseName: "NU", responses: column(etchDoeRsm, 4), explore: false, plotFactorX: 0, plotFactorY: 1 },
  { key: "etch-selectivity", label: "T-13 · 식각 레시피 선택비(3요인 15회)", factors: etchRsmFactors(), centerPoints: 3, responseName: "선택비", responses: column(etchDoeRsm, 5), explore: false, plotFactorX: 0, plotFactorY: 1 },
];

export type CentralCompositePreset = SurfacePreset & { designType: "rotatable" | "face_centered" };

export const centralCompositePresets: CentralCompositePreset[] = [
  { key: "cookie", label: "G-2 · 쿠키 퍼짐비(회전 가능 2요인 13회)", factors: [factor("설탕", 50, 70), factor("유지", 30, 45)], designType: "rotatable", centerPoints: 5, responseName: "퍼짐비", responses: column(doeCookie, 2), explore: true, plotFactorX: 0, plotFactorY: 1 },
  { key: "connector", label: "R-1 · 커넥터 접촉력(면중심 3요인 18회)", factors: [factor("판두께", 0.2, 0.3), factor("굽힘R", 0.3, 0.6), factor("변위", 0.4, 0.8)], designType: "face_centered", centerPoints: 4, responseName: "접촉력", responses: column(doeConnector, 3), explore: true, plotFactorX: 0, plotFactorY: 2 },
];

export type OptimizerObjectivePreset = { name: string; responses: string; goal: "maximize" | "minimize" | "target"; lower: string; target: string; upper: string };
export type OptimizerPreset = Preset & {
  design: "factorial" | "box_behnken" | "central_composite"; replicates: number; centerPoints: number; interactionOrder: number; rsmCenters: string;
  objectives: OptimizerObjectivePreset[];
};

export const optimizerPresets: OptimizerPreset[] = [
  { key: "spray", label: "P-1 · 도막두께 목표 + 도료사용량 최소(2³ + 중심점 3)", design: "factorial", factors: [factor("분사시간", 1.8, 2.2), factor("노즐크기", 1.2, 1.6), factor("공기압", 4.6, 5.4)], replicates: 1, centerPoints: 3, interactionOrder: 2, rsmCenters: "", objectives: [
    { name: "도막두께", responses: column(doeSpray, 3), goal: "target", lower: "55", target: "60", upper: "65" },
    { name: "도료사용량", responses: column(doeSpray, 4), goal: "minimize", lower: "", target: "34", upper: "42" },
  ] },
  { key: "etch-recipe", label: "T-13 · CD바이어스·NU·선택비 동시 최적화(Box–Behnken)", design: "box_behnken", factors: etchRsmFactors(), replicates: 1, centerPoints: 0, interactionOrder: 2, rsmCenters: "3", objectives: [
    { name: "CD바이어스", responses: column(etchDoeRsm, 3), goal: "target", lower: "-2", target: "0", upper: "2" },
    { name: "NU", responses: column(etchDoeRsm, 4), goal: "minimize", lower: "", target: "1.5", upper: "4" },
    { name: "선택비", responses: column(etchDoeRsm, 5), goal: "maximize", lower: "15", target: "30", upper: "" },
  ] },
];
