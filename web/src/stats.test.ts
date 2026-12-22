import { describe, expect, it } from "vitest";
import { completeNumericRows, groupedValues, numericValues, subgroupRows } from "./components/WorksheetColumnPicker";
import { histogramBins, linearFit, summarize } from "./stats";
import type { DataColumn } from "./types";

const column = (name: string, values: DataColumn["values"], data_type: DataColumn["data_type"] = "numeric"): DataColumn => ({ name, data_type, nullable: true, missing_count: 0, values } as DataColumn);

describe("stats helpers", () => {
  it("summarizes values with quartiles", () => {
    expect(summarize([1, 2, 3, 4, 5])).toMatchObject({ n: 5, mean: 3, min: 1, median: 3, max: 5, q1: 2, q3: 4 });
    expect(summarize([])).toBeNull();
  });

  it("puts every value in a histogram bin and stretches to spec bounds", () => {
    const bins = histogramBins([1, 2, 2, 3, 9], 4, [0, 10]);
    expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(5);
    expect(bins[0].start).toBeLessThanOrEqual(0);
    expect(bins.at(-1)!.end).toBeGreaterThanOrEqual(10);
  });

  it("fits a straight line", () => {
    const fit = linearFit([1, 2, 3, 4], [3, 5, 7, 9])!;
    expect(fit.slope).toBeCloseTo(2);
    expect(fit.intercept).toBeCloseTo(1);
    expect(fit.r).toBeCloseTo(1);
  });
});

describe("worksheet column helpers", () => {
  it("skips missing and text cells", () => {
    expect(numericValues(column("v", [1, null, 2, "x" as never, 3]))).toEqual([1, 2, 3]);
  });

  it("pairs only complete numeric rows", () => {
    expect(completeNumericRows([column("a", [1, 2, null, 4]), column("b", [5, null, 7, 8])])).toEqual([[1, 5], [4, 8]]);
  });

  it("splits values by group labels in first-seen order", () => {
    const groups = groupedValues(column("v", [1, 2, 3, 4]), column("g", ["B", "A", "B", "A"], "text"));
    expect([...groups]).toEqual([["B", [1, 3]], ["A", [2, 4]]]);
  });

  it("builds subgroups by label or by fixed size", () => {
    expect(subgroupRows(column("v", [1, 2, 3, 4, 5]), undefined, 2)).toEqual([[1, 2], [3, 4]]);
    expect(subgroupRows(column("v", [1, 2, 3, 4]), column("s", [1, 1, 2, 2]), 5)).toEqual([[1, 2], [3, 4]]);
  });
});
