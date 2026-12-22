import { describe, expect, it } from "vitest";
import { demoAttributeCounts, demoAttributeSizes, demoGageRecords, demoWorksheets, demoXbarRSubgroups, demoXbarSSubgroups } from "./demoData";

describe("demo datasets", () => {
  it("builds rectangular CSV worksheets with unique names", () => {
    expect(new Set(demoWorksheets.map((dataset) => dataset.name)).size).toBe(demoWorksheets.length);
    for (const dataset of demoWorksheets) {
      const [header, ...body] = dataset.csv.trim().split("\n");
      const width = header.split(",").length;
      expect(body.length).toBeGreaterThan(1);
      expect(body.every((row) => row.split(",").length === width)).toBe(true);
    }
  });

  it("keeps analysis defaults inside each setup page's input contract", () => {
    expect(demoXbarRSubgroups.every((group) => group.length === 5)).toBe(true);
    expect(demoXbarSSubgroups.every((group) => group.length === 8)).toBe(true);
    expect(demoAttributeCounts).toHaveLength(demoAttributeSizes.length);
    expect(demoAttributeCounts.every((count, index) => Number.isInteger(count) && count <= demoAttributeSizes[index])).toBe(true);
    expect(demoGageRecords).toHaveLength(10 * 3 * 2);
  });
});
