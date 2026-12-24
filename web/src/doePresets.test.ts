import { describe, expect, it } from "vitest";
import { boxBehnkenPresets, centralCompositePresets, fractionalPresets, fullFactorialPresets, optimizerPresets, plackettBurmanPresets } from "./doePresets";
import { plainNumber, rowLabel } from "./labels";
import { withFactorOrder } from "./analysis";
import type { ResultBundle } from "./types";

const count = (text: string) => text.split("\n").filter(Boolean).length;

describe("Playbook DOE presets", () => {
  it("give every design exactly the responses its run count needs", () => {
    for (const preset of fullFactorialPresets) expect(count(preset.responses), preset.key).toBe(2 ** preset.factors.length * preset.replicates + preset.centerPoints * preset.blocks);
    for (const preset of fractionalPresets) expect(count(preset.responses), preset.key).toBe(2 ** (preset.factors.length - preset.generators.length));
    for (const preset of plackettBurmanPresets) expect(count(preset.responses), preset.key).toBe(preset.runs);
    for (const preset of boxBehnkenPresets) expect(count(preset.responses), preset.key).toBe(12 + preset.centerPoints);
    for (const preset of centralCompositePresets) expect(count(preset.responses), preset.key).toBe(2 ** preset.factors.length + 2 * preset.factors.length + preset.centerPoints);
    for (const preset of optimizerPresets) {
      const runs = preset.design === "factorial" ? 2 ** preset.factors.length * preset.replicates + preset.centerPoints : 12 + Number(preset.rsmCenters);
      for (const objective of preset.objectives) expect(count(objective.responses), `${preset.key} ${objective.name}`).toBe(runs);
    }
  });

  it("keeps prediction levels inside each factor range", () => {
    for (const preset of fullFactorialPresets) preset.predictionLevels.forEach((level, index) => {
      expect(Number(level)).toBeGreaterThanOrEqual(Number(preset.factors[index].low));
      expect(Number(level)).toBeLessThanOrEqual(Number(preset.factors[index].high));
    });
  });
});

describe("result display helpers", () => {
  it("shows engine row names in Korean and keeps user names", () => {
    expect(rowLabel("Lack of Fit")).toBe("적합결여");
    expect(rowLabel("total_gage_rr")).toBe("총 Gage R&R");
    expect(rowLabel("Intercept")).toBe("절편");
    expect(rowLabel("보압:냉각시간")).toBe("보압:냉각시간");
    expect(rowLabel(null)).toBe("");
  });

  it("drops floating-point noise", () => {
    expect(plainNumber(0.08000000000000007)).toBe("0.08");
    expect(plainNumber(24.990000000000002)).toBe("24.99");
    expect(plainNumber(Number.NaN)).toBe("—");
  });

  it("puts factor columns back in the order the factors were entered", () => {
    const result = { analysis_type: "doe.two_level_factorial", parameters: { factors: [{ name: "보압" }, { name: "냉각시간" }, { name: "금형온도" }] }, tables: { predictions: [{ actual: { 금형온도: 90, 냉각시간: 20, 보압: 90 }, predicted: 1 }] } } as unknown as ResultBundle;
    const ordered = withFactorOrder(result).tables.predictions as Array<{ actual: Record<string, number> }>;
    expect(Object.keys(ordered[0].actual)).toEqual(["보압", "냉각시간", "금형온도"]);
  });
});

describe("response-surface wording", () => {
  it("translates the response-surface optimizer notes and coefficient kinds", async () => {
    const { koreanMessage } = await import("./engineMessages");
    expect(koreanMessage("The search stays inside the factorial cube (coded -1 to 1); axial points outside it are not searched.")).toContain("탐색은");
    expect(koreanMessage("Each response uses the full quadratic model of the Box-Behnken design (linear, two-factor interaction and square terms).")).toContain("Box–Behnken 설계의 완전 2차 모형");
    expect(rowLabel("square")).toBe("제곱");
    expect(rowLabel("interaction")).toBe("교호작용");
  });
});
