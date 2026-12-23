import { describe, expect, it } from "vitest";
import { toGageRrView } from "./analysis";
import { crossTabulate } from "./pages/ChiSquareSetupPage";
import { optimizerRunCount } from "./pages/DoeOptimizerPage";
import type { ResultBundle } from "./types";

describe("Playbook-05 etch-line gaps", () => {
  it("cross-tabulates two category columns into an r × c table in first-seen order", () => {
    const table = crossTabulate(["CH-A", "CH-A", "CH-D", "CH-B", "CH-D", "", "CH-B"], ["양호", "재작업", "재작업", "양호", "재작업", "양호", null]);
    expect(table.rows).toEqual(["CH-A", "CH-D", "CH-B"]);
    expect(table.columns).toEqual(["양호", "재작업"]);
    expect(table.counts).toEqual([[1, 1], [0, 2], [1, 0]]);
  });

  it("counts response-surface optimizer runs the way the engine builds the design", () => {
    expect(optimizerRunCount("box_behnken", 3, 1, 0, null)).toBe(15);
    expect(optimizerRunCount("box_behnken", 4, 1, 0, null)).toBe(27);
    expect(optimizerRunCount("central_composite", 3, 1, 0, null)).toBe(19);
    expect(optimizerRunCount("central_composite", 2, 1, 0, 3)).toBe(11);
  });

  it("reads the engine's Gage R&R share keys, including % Tolerance", () => {
    const result = {
      analysis_type: "msa.gage_rr_crossed",
      tables: {
        study: { measurement_count: 60, part_count: 10, operator_count: 3, replicates_per_cell: 2, grand_mean: 45 },
        anova: [],
        variance_components: [{ source: "Total Gage R&R", variance: 0.03, contribution_percent: 7.1, study_variation_percent: 26.6, tolerance_percent: 17.6 }],
      },
      parameters: { tolerance: 6 },
      diagnostics: { number_of_distinct_categories: 5 },
    } as unknown as ResultBundle;
    const view = toGageRrView(result);
    expect(view?.tolerance).toBe(6);
    expect(view?.components[0]).toMatchObject({ percent_contribution: 7.1, percent_study_variation: 26.6, percent_tolerance: 17.6 });
  });
});
