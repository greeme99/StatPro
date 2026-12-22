import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { AUTH_SESSION_KEY } from "./auth";

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
beforeEach(() => { sessionStorage.setItem(AUTH_SESSION_KEY, "true"); });

const health = () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
const worksheet = {
  worksheet_id: "ws-line", name: "라인 측정", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 3, parent_digest: null, row_count: 6, transformations: [],
  columns: [
    { name: "라인", data_type: "text", nullable: false, missing_count: 0, values: ["A", "B", "A", "B", "A", "B"] },
    { name: "두께", data_type: "numeric", nullable: true, missing_count: 1, values: [10.1, 10.6, 10.2, null, 10.0, 10.8] },
  ],
};

function mockApi(runs: Record<string, unknown> = {}) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/health")) return health();
    if (url.includes("/v1/worksheets?")) return new Response(JSON.stringify({ items: [{ worksheet_id: "ws-line", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }], next_after: null }), { status: 200 });
    const run = Object.entries(runs).find(([id]) => url.endsWith(`/v1/analysis-runs/${id}`));
    if (run) return new Response(JSON.stringify(run[1]), { status: 200 });
    return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
  });
}

describe("worksheet columns in analyses", () => {
  it("loads two groups from a worksheet into the Welch t-test form", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/analyses/hypothesis/independent-welch-t?worksheet=ws-line"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("option", { name: "라인 측정 · 6행" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "집단 열" })).toHaveValue("라인");
    expect(screen.getByRole("combobox", { name: "측정값 열" })).toHaveValue("두께");
    await user.click(screen.getByRole("button", { name: "값 불러오기" }));
    expect(await screen.findByText("A 3개, B 2개 값을 불러왔습니다.")).toBeInTheDocument();
    expect(screen.getByLabelText("집단 A 이름")).toHaveValue("A");
    expect(screen.getByLabelText("A 값")).toHaveValue("10.1\n10.2\n10");
    expect(screen.getByLabelText("B 값")).toHaveValue("10.6\n10.8");
  });

  it("draws the histogram tool with spec lines from demo data", async () => {
    mockApi();
    render(<MemoryRouter initialEntries={["/spc/tools/histogram"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "히스토그램 (Histogram)" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /측정값 히스토그램/ })).toBeInTheDocument();
    expect(screen.getByText("규격 밖 0개")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /공정능력 분석 열기/ })).toHaveAttribute("href", "/analyses/capability");
  });

  it("shows correlation on the scatter tool and strata on the stratification tool", async () => {
    mockApi();
    const { unmount } = render(<MemoryRouter initialEntries={["/spc/tools/scatter-diagram"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "온도 – 강도 산점도" })).toBeInTheDocument();
    expect(screen.getByText("상관계수 r")).toBeInTheDocument();
    unmount();
    render(<MemoryRouter initialEntries={["/spc/tools/stratification"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "층별 분포" })).toBeInTheDocument();
    expect(screen.getByText("3개 층 · 24개 값")).toBeInTheDocument();
  });

  it("warns on the capability form when most values fall outside the specs", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/analyses/capability"]}><App /></MemoryRouter>);
    const usl = await screen.findByLabelText("USL (상한 규격)");
    await user.clear(usl);
    await user.type(usl, "99");
    expect(await screen.findByText(/평균\(.*\)이 규격 밖에 있습니다/)).toBeInTheDocument();
  });

  it("adds a histogram to capability results and t, df and a mean chart to Welch results", async () => {
    const base = { engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {} };
    mockApi({
      "cap-1": { run_id: "cap-1", storage_version: 1, etag: "a".repeat(64), result: { ...base, analysis_type: "capability.normal_individuals", diagnostics: {}, tables: { summary: { count: 5, mean: 100, within_sigma: 1, overall_sigma: 1.1 }, indices: { cp: 1.5, cpk: 1.4 }, nonconformance: { expected_total_ppm: 10 } }, plots: { distribution: { values: [99, 100, 100.5, 101, 99.5], mean: 100, lsl: 95, usl: 105, target: 100 } } } },
      "welch-1": { run_id: "welch-1", storage_version: 1, etag: "a".repeat(64), result: { ...base, analysis_type: "hypothesis.independent_welch_t", diagnostics: { t_statistic: -2.5, degrees_of_freedom: 17.3 }, plots: {}, tables: { test: { rows: [{ difference: -1, p_value: 0.02, confidence_interval_lower: -1.8, confidence_interval_upper: -0.2, significant: true }] }, group_summary: { rows: [{ group: "전", n: 10, mean: 100, sample_variance: 1 }, { group: "후", n: 10, mean: 101, sample_variance: 1.2 }] } } } },
    });
    const { unmount } = render(<MemoryRouter initialEntries={["/runs/cap-1"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("img", { name: /공정능력 측정값 히스토그램, 5개/ })).toBeInTheDocument();
    unmount();
    render(<MemoryRouter initialEntries={["/runs/welch-1"]}><App /></MemoryRouter>);
    expect(await screen.findByText("t 통계량")).toBeInTheDocument();
    expect(screen.getByText("자유도 (Welch)")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /집단별 평균과 ±2 표준오차/ })).toBeInTheDocument();
  });
});
