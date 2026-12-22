import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { AUTH_SESSION_KEY } from "./auth";
import type { StoredFishbone } from "./types";
import { demoAttributeCounts, demoAttributeSizes, demoCapabilityValues, demoEwmaValues, demoRegressionRows, demoXbarRSubgroups, demoXbarSSubgroups } from "./demoData";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

beforeEach(() => {
  sessionStorage.setItem(AUTH_SESSION_KEY, "true");
});

describe("StatPro UI", () => {
  it("shows the landing page for an unauthenticated root visit and signs in with the demo account", async () => {
    sessionStorage.clear();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /현장 데이터가\s*개선 실행이 되는\s*순간\./ })).toBeInTheDocument();
    await user.type(screen.getByLabelText("아이디 (ID)"), "admin");
    await user.type(screen.getByLabelText("비밀번호 (Password)"), "admin123");
    await user.click(screen.getByRole("button", { name: "로그인" }));
    expect(await screen.findByRole("heading", { name: "공정 문제에서 검증된 조치까지" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "로그아웃" }));
    expect(await screen.findByRole("heading", { name: /통계 분석과\s*6 Sigma 실행을\s*한 화면에서\./ })).toBeInTheDocument();
  });

  it("sends a signed-in visitor from the landing page to the analysis home", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "공정 문제에서 검증된 조치까지" })).toBeInTheDocument();
  });

  it("redirects an unauthenticated internal route to the landing page", async () => {
    sessionStorage.clear();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: /현장 데이터가\s*개선 실행이 되는\s*순간\./ })).toBeInTheDocument();
  });

  it("alternates landing variants for each root entry in the same browser", () => {
    localStorage.clear();
    sessionStorage.clear();
    const first = render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /현장 데이터가\s*개선 실행이 되는\s*순간\./ })).toBeInTheDocument();
    first.unmount();
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /통계 분석과\s*6 Sigma 실행을\s*한 화면에서\./ })).toBeInTheDocument();
  });
  it("renders the DOE workspace and routes supported designs to their existing setup screens", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/doe"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "실험계획법(DOE) 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "분석 홈" })).toHaveAttribute("href", "/home");
    expect(screen.getByRole("button", { name: "다음" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "설계 및 계획", selected: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2수준 완전요인 설계 시작" })).toHaveAttribute("href", "/analyses/doe/full-factorial");
    await userEvent.click(screen.getByRole("tab", { name: "근거" }));
    expect(screen.getByText(/DOE 분석 실행은 HTML, XLSX, JSON/)).toBeInTheDocument();
  });

  it("renders the Korean reports catalog with truthful delivery status", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/catalog/reports"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "결과 및 보고서" })).toBeInTheDocument();
    expect(screen.getAllByText("구현됨")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "분석 실행 결과 최근 분석 실행 보기" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("heading", { name: "DOE 그래프·검토 양식" })).toBeInTheDocument();
    expect(screen.getByText(/지원 Plot의 SVG와 표 XLSX·CSV·JSON/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "DOE PDF 검토 보고서" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DOE PDF 검토 보고서 DOE 보고서 설정 열기" })).toHaveAttribute("href", "/doe");
    expect(screen.getByRole("link", { name: "실험계획법 (DOE)" })).toBeInTheDocument();
  });

  it("separates implemented enterprise FMEA authorization from tenant operations", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/catalog/help"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "도움말" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "기업 IdP 승인·직무분리" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "기업 IdP 승인·직무분리 기능으로 이동" })).toHaveAttribute("href", "/fmea");
    expect(screen.getByRole("heading", { name: "운영 tenant·계정 수명주기" })).toBeInTheDocument();
    expect(screen.getByText("외부 정책 필요")).toBeInTheDocument();
  });

  it("renders the revisioned defect analysis workspace", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/defects"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "결함 분석 (Defect Analysis) 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "새 결함 분석" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "범주 추가" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "결함 분석 (Defect Analysis)" })).toHaveAttribute("href", "/defects");
  });

  it("renders the process-based home with workspace workflows", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "공정 문제에서 검증된 조치까지" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "업무에 맞는 작업공간에서 시작합니다" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "현장 분석 운영 단계" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DOE 업무 시작" })).toHaveAttribute("href", "/doe");
    expect(screen.getByRole("link", { name: "설명 및 작업공간 열기" })).toHaveAttribute("href", "/home/dmaic");
    expect(screen.queryByText("HOME / MENU PREVIEW")).not.toBeInTheDocument();
    expect(screen.queryByText("개발 예정")).not.toBeInTheDocument();
  });

  it("saves a home workspace as a favorite and opens it from the header menu", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);

    await screen.findByRole("heading", { name: "공정 문제에서 검증된 조치까지" });
    await user.click(screen.getAllByRole("button", { name: "즐겨찾기 추가" })[0]);
    expect(screen.getByRole("heading", { name: "즐겨찾는 작업공간" })).toBeInTheDocument();
    expect(localStorage.getItem("statpro-favorite-workspaces")).toContain("/doe");

    await user.click(screen.getByRole("button", { name: /즐겨찾기\s*1/ }));
    const menu = screen.getByRole("region", { name: "즐겨찾기 작업공간" });
    expect(within(menu).getByRole("link", { name: "실험계획법(DOE)" })).toHaveAttribute("href", "/doe");
    await user.click(within(menu).getByRole("link", { name: "실험계획법(DOE)" }));
    expect(await screen.findByRole("heading", { name: "실험계획법(DOE) 작업공간" })).toBeInTheDocument();
  });

  it("renders a truthful goal-progress artifact with remaining scope", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/home/progress"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "현장 분석 흐름의 목표 대비 진척도" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "현재 릴리스 목표 가중 진척도" })).toHaveAttribute("value", "87");
    expect(screen.getByRole("heading", { name: "측정시스템 분석(MSA)" })).toBeInTheDocument();
    expect(screen.getByText(/신뢰구간, REML·비균형 설계/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "통계적 공정관리(SPC)·공정능력 작업공간 열기" })).toHaveAttribute("href", "/spc");
  });

  it("opens the UI-preview home from the sidebar home navigation", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/data"]}><App /></MemoryRouter>);

    const homeLink = await screen.findByRole("link", { name: "홈 (Home)" });
    expect(homeLink).toHaveAttribute("href", "/home");
    await userEvent.click(homeLink);

    expect(await screen.findByRole("heading", { name: "공정 문제에서 검증된 조치까지" })).toBeInTheDocument();
  });

  it("recommends only executable analysis workspaces from field data structure", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "통합 분석 추천" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /정규성 검정/ })).toHaveAttribute("href", "/analyses/normality");
    expect(screen.getByRole("link", { name: /선형회귀 분석/ })).toHaveAttribute("href", "/analyses/regression/linear");
    const finder = screen.getByRole("searchbox", { name: "분석 항목 검색" });
    await userEvent.type(finder, "음이항");
    expect(screen.getByText("전체 29개 중 1개 표시")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /음이항 회귀/ })).toHaveAttribute("href", "/analyses/regression/negative-binomial");
    expect(screen.queryByRole("link", { name: /선형회귀 분석/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "검색 초기화" }));
    expect(finder).toHaveValue("");
    expect(screen.getByText("전체 29개 중 29개 표시")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Xbar-R 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Xbar-R 분석 설정 열기/ })).toHaveAttribute("href", "/analyses/spc/xbar-r");

    await userEvent.click(screen.getByRole("button", { name: /부적합품/ }));
    expect(screen.getByRole("heading", { name: "p 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /p 관리도 설정 열기/ })).toHaveAttribute("href", "/analyses/spc/attribute?chart=p");

    await userEvent.click(screen.getByRole("button", { name: /검사 수가 일정함/ }));
    expect(screen.getByRole("heading", { name: "np 관리도" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /중요 인자 선별/ }));
    expect(screen.getByRole("heading", { name: "Plackett–Burman 선별 설계" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /선별 설계 설정 열기/ })).toHaveAttribute("href", "/analyses/doe/plackett-burman");
    expect(screen.getByRole("link", { name: "분석 선택 (Analysis Selection)" })).toHaveAttribute("href", "/analyses");
  });

  it("opens an executable capability setup workspace with specification validation", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/capability"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "공정능력 분석 설정" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "분포 방식" })).toHaveValue("normal");
    expect(screen.getByRole("button", { name: "공정능력 분석 실행" })).toBeInTheDocument();

    await userEvent.clear(screen.getByRole("spinbutton", { name: "LSL (하한 규격)" }));
    await userEvent.clear(screen.getByRole("spinbutton", { name: "USL (상한 규격)" }));
    await userEvent.click(screen.getByRole("button", { name: "공정능력 분석 실행" }));
    expect(screen.getByText("LSL 또는 USL을 하나 이상 입력하고, 규격·목표값은 유한한 숫자로 입력하세요.")).toBeInTheDocument();
  });

  it("submits multiple aligned predictors to the linear regression workspace", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if ((init as RequestInit | undefined)?.method === "POST") return new Response(JSON.stringify({ run_id: "regression-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.linear_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
      return new Response(JSON.stringify({ run_id: "regression-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.linear_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/linear"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "설명변수 추가" }));
    const names = screen.getAllByRole("textbox", { name: "설명변수 이름" });
    await userEvent.clear(names[1]);
    await userEvent.type(names[1], "압력");
    fireEvent.change(screen.getByRole("textbox", { name: /압력 값\(X\)/ }), { target: { value: demoRegressionRows.map((row) => row[1]).join(" ") } });
    await userEvent.click(screen.getByRole("button", { name: "선형회귀 분석 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-linear-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-linear-ols") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ response: demoRegressionRows.map((row) => row[2]), predictors: { 온도: demoRegressionRows.map((row) => row[0]), 압력: demoRegressionRows.map((row) => row[1]) } });
  });

  it("submits two predictors to the interaction regression workspace", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "interaction-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.interaction_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/interaction"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "교호작용 회귀 분석 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "교호작용 회귀 분석 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-interaction-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits non-negative integer counts to the Poisson regression workspace", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "poisson-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.poisson", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/poisson"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Poisson 회귀 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Poisson 회귀 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-poisson") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-poisson") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ response: [1, 2, 3, 5, 8, 13], predictors: { 온도: [180, 185, 190, 195, 200, 205] } });
  });

  it("submits non-negative integer counts to the negative binomial workspace", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "negative-binomial-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.negative_binomial", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/negative-binomial"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "음이항 회귀 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "음이항 회귀 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-negative-binomial") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits measurements to the descriptive statistics workspace", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "descriptive-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "descriptive.univariate", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/descriptive-statistics"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "기초통계 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "기초통계 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/descriptive-statistics") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/descriptive-statistics") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ values: demoCapabilityValues, variable_name: "수율", alpha: 0.05 });
  });

  it("summarizes any number of measurements without regression predictor checks", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "descriptive-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "descriptive.univariate", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/descriptive-statistics"]}><App /></MemoryRouter>);
    const values = await screen.findByRole("textbox", { name: /측정값|요약할/ });
    await userEvent.clear(values);
    await userEvent.type(values, "10 11 12 13 14 15 16 17 18 19");
    await userEvent.click(screen.getByRole("button", { name: "기초통계 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/descriptive-statistics") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits categorical OLS with the selected reference level", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "categorical-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.categorical_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/categorical-ols"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "범주형 OLS 회귀 설정" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "생산 라인 기준 범주" }), "B");
    await userEvent.click(screen.getByRole("button", { name: "범주형 OLS 회귀 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-categorical-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-categorical-ols") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ predictors: { "생산 라인": ["A", "A", "B", "B", "A", "A", "B", "B"] }, reference_levels: { "생산 라인": "B" } });
  });

  it("submits multiple categorical predictors with independent references", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "categorical-multi", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.categorical_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/categorical-ols"]}><App /></MemoryRouter>);

    await screen.findByRole("heading", { name: "범주형 OLS 회귀 설정" });
    await userEvent.click(screen.getByRole("button", { name: "범주형 변수 추가" }));
    const names = screen.getAllByRole("textbox", { name: "설명변수 이름" });
    await userEvent.clear(names[1]);
    await userEvent.type(names[1], "작업조");
    await userEvent.type(screen.getByRole("textbox", { name: /작업조 범주\(X\)/ }), "주간\n야간\n주간\n야간\n주간\n야간\n주간\n야간");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "생산 라인 기준 범주" }), "B");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "작업조 기준 범주" }), "야간");
    await userEvent.click(screen.getByRole("button", { name: "범주형 OLS 회귀 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-categorical-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-categorical-ols") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ reference_levels: { "생산 라인": "B", "작업조": "야간" } });
  });

  it("submits the selected degree to the polynomial regression workspace", async () => {
    sessionStorage.setItem(AUTH_SESSION_KEY, "true");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "polynomial-test", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "regression.polynomial_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }), { status: 201 });
    });
    render(<MemoryRouter initialEntries={["/analyses/regression/polynomial"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "다항회귀 분석 설정" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /다항 차수/ }), "3");
    await userEvent.click(screen.getByRole("button", { name: "다항회귀 분석 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-polynomial-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-polynomial-ols") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ degree: 3, predictors: { 온도: demoRegressionRows.map((row) => row[0]) } });
  });

  it("submits the selected hierarchical stepwise regression options", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } }));
    render(<MemoryRouter initialEntries={["/analyses/regression/stepwise"]}><App /></MemoryRouter>);
    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "선택 방식" }), "forward");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "비교 기준" }), "bic");
    await userEvent.click(screen.getByRole("checkbox", { name: "2요인 교호작용 후보 포함" }));
    await userEvent.click(await screen.findByRole("button", { name: "단계선택 회귀 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-stepwise-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-stepwise-ols") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ method: "forward", criterion: "bic", interaction_terms: true, alpha_enter: 0.05, alpha_remove: 0.1 });
  });

  it("submits k-fold OLS validation options", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } }));
    render(<MemoryRouter initialEntries={["/analyses/regression/validation"]}><App /></MemoryRouter>);
    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "분할 수 k" }), "3");
    await userEvent.click(screen.getByRole("button", { name: "회귀 모형 검증 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-ols-validation") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/regression-ols-validation") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({ method: "k_fold", folds: 3, holdout_fraction: 0.2 });
  });

  it("submits the best subsets comparison workspace", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } }));
    render(<MemoryRouter initialEntries={["/analyses/regression/best-subsets"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "최적 부분집합 비교 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/regression-best-subsets-ols") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("renders OLS fit, ANOVA, and residual review from the stored result contract", async () => {
    const user = userEvent.setup();
    const result = {
      analysis_type: "regression.linear_ols", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { r_squared: 0.92, adjusted_r_squared: 0.88, residual_standard_error: 1.2, residual_degrees_of_freedom: 4, model_f_statistic: 12.3, model_p_value: 0.01, prediction_interval_confidence: 0.95, maximum_vif: 2.4, influence_thresholds: { cooks_distance: 0.5 } },
      tables: {
        coefficients: { rows: [{ term: "Intercept", coefficient: 1, standard_error: 0.2, t_value: 5, p_value: 0.01, significant: true }] },
        anova: { rows: [{ source: "Model", degrees_of_freedom: 1, sum_squares: 12, mean_square: 12, f_value: 12.3, p_value: 0.01 }] },
        fitted_values: { rows: [{ observation: 1, actual: 10, fitted: 9.5, residual: 0.5, leverage: 0.2, prediction_interval_lower: 7.1, prediction_interval_upper: 11.9, standardized_residual: 0.4, studentized_residual: 0.42, cooks_distance: 0.12, dffits: 0.21 }] },
        collinearity: { rows: [{ term: "온도", vif: 2.4, tolerance: 0.4167 }] },
        selection_history: { rows: [{ step: 1, action: "enter", term: "온도", aicc: 12.3, bic: 14.1 }] },
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "ols-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/ols-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "선형회귀 결과" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "모형 분산분석" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "공선성 진단" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "관측값별 적합과 잔차" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "영향 관측치 진단" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "모형 선택 이력" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "원 관측값, 모형 적합값과 잔차" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "설명변수별 분산팽창계수와 허용도" })).toBeInTheDocument();
    expect(screen.getByText("7.1000 ~ 11.9000")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "결과 출력" }));
    expect(screen.getByRole("menuitem", { name: "잔차 차트를 PNG로 저장" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "잔차 차트를 SVG로 저장" })).toBeInTheDocument();
  });

  it("opens the crossed Gage R&R workspace with its balanced-design contract", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/msa/gage-rr"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "교차 Gage R&R 분석 설정" })).toBeInTheDocument();
    expect(screen.getByText(/모든 작업자가 모든 부품을 같은 횟수/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gage R&R 분석 실행" })).toBeInTheDocument();
  });

  it("opens the nested Gage R&R workspace with its nested-design contract", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/msa/gage-rr-nested"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "중첩 Gage R&R 분석 설정" })).toBeInTheDocument();
    expect(screen.getByText(/모든 작업자가 같은 부품을 측정할 수 없을 때/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "중첩 Gage R&R 분석 실행" })).toBeInTheDocument();
  });

  it("opens the Attribute Agreement workspace with its known-standard contract", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/msa/attribute-agreement"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Attribute Agreement 분석 설정" })).toBeInTheDocument();
    expect(screen.getByText(/품목별 표준 판정은 하나/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "일치도 분석 실행" })).toBeInTheDocument();
  });

  it("opens the Gage bias and linearity workspace with its reference contract", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/msa/bias-linearity"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Gage 편의·선형성 분석 설정" })).toBeInTheDocument();
    expect(screen.getByText(/각 기준값은 두 번 이상 반복 측정/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "편의·선형성 분석 실행" })).toBeInTheDocument();
  });

  it("collapses the sidebar to icons and remembers the user choice", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    const { container } = render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);

    const collapseButton = await screen.findByRole("button", { name: "사이드 메뉴 감추기" });
    await userEvent.click(collapseButton);

    expect(container.querySelector(".sidebar")).toHaveClass("is-collapsed");
    expect(screen.getByRole("button", { name: "사이드 메뉴 보이기" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "통계적 공정관리 (SPC)" })).toHaveAttribute("data-tooltip", "통계적 공정관리 (SPC)");
    expect(localStorage.getItem("statpro-sidebar-collapsed")).toBe("true");
  });

  it("resizes the sidebar with the main panel and collapses it at the left limit", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    const { container } = render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    const handle = await screen.findByRole("slider", { name: "사이드 메뉴 너비 조절" });
    expect(handle).toHaveAttribute("aria-valuetext", "360px");
    fireEvent.pointerDown(handle, { clientX: 360, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 420, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 420, pointerId: 1 });
    expect(localStorage.getItem("statpro-sidebar-width")).toBe("420");
    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(localStorage.getItem("statpro-sidebar-width")).toBe("400");
    fireEvent.pointerDown(handle, { clientX: 420, pointerId: 2 });
    fireEvent.pointerMove(handle, { clientX: 120, pointerId: 2 });
    fireEvent.pointerUp(handle, { clientX: 120, pointerId: 2 });
    expect(container.querySelector(".sidebar")).toHaveClass("is-collapsed");
  });

  it("keeps the selected DMAIC project as global workspace context", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [{
          project_id: "DMAIC-LINE-01", storage_version: 2, etag: "project-etag",
          project: {
            project_id: "DMAIC-LINE-01", title: "조립 1라인 수율 개선", owner_ref: "quality.lead",
            sponsor_ref: null, champion_ref: null, department: "품질", start_date: null, target_end_date: null,
            status: "active", revision: 2, parent_digest: null, digest: "project-digest",
            charter: null, voice_of_customer: null, sipoc: null, stakeholder_assessment: null,
            problem_definition: null, measurement_plan: null, root_cause_analysis: null,
            solution_selection: null, pilot_plan: null, control_handoff: null,
          },
        }], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);

    await user.click(await screen.findByRole("button", { name: /현재 프로젝트.*프로젝트 선택/ }));
    const menu = await screen.findByRole("region", { name: "현재 프로젝트 선택" });
    await user.click(await within(menu).findByRole("option", { name: /조립 1라인 수율 개선/ }));

    expect(localStorage.getItem("statpro-active-project-id")).toBe("DMAIC-LINE-01");
    expect(screen.getByRole("button", { name: /현재 프로젝트.*조립 1라인 수율 개선/ })).toBeInTheDocument();
  });

  it("shows immutable DMAIC evidence and the next project action", async () => {
    localStorage.setItem("statpro-active-project-id", "DMAIC-LINE-02");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [{
          project_id: "DMAIC-LINE-02", storage_version: 4, etag: "project-etag",
          project: {
            project_id: "DMAIC-LINE-02", title: "도금 두께 산포 개선", owner_ref: "quality.lead",
            sponsor_ref: null, champion_ref: null, department: "품질보증", start_date: "2026-10-01", target_end_date: "2027-01-31",
            status: "active", revision: 4, parent_digest: null, digest: "project-digest",
            charter: { document_type: "charter", document_id: "charter-001", revision: 2, digest: "1234567890abcdef" },
            voice_of_customer: null, sipoc: null, stakeholder_assessment: null, problem_definition: null,
            measurement_plan: null, root_cause_analysis: null, solution_selection: null, pilot_plan: null, control_handoff: null,
          },
        }], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    render(<MemoryRouter initialEntries={["/home/dmaic/project"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "현재 프로젝트 현황" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "도금 두께 산포 개선" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "프로젝트 근거 완성도" })).toHaveAttribute("aria-valuenow", "25");
    const evidence = screen.getByRole("table", { name: "DMAIC 프로젝트 증거" });
    expect(within(evidence).getByText("charter-001 / r2")).toBeInTheDocument();
    expect(within(evidence).getAllByText("저장됨")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /다음 작업: 고객의 소리/ })).toHaveAttribute("href", "/home/dmaic/voc");
  });

  it("expands DMAIC documents into linked analysis and FMEA decision evidence", async () => {
    localStorage.setItem("statpro-active-project-id", "DMAIC-LINE-03");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) {
        return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      }
      if (url.endsWith("/measurement-plans/measure-001")) {
        return new Response(JSON.stringify({
          document_id: "measure-001", storage_version: 2, etag: "measure-etag",
          measurement_plan: {
            document_id: "measure-001", project_id: "DMAIC-LINE-03", revision: 2, digest: "measure-digest",
            primary_metric: "도금 두께", source_documents: [],
            analysis_evidence: [{ run_id: "SPC-BASE-01", analysis_type: "spc.xbar_s", run_etag: "run-etag", input_digest: "abcdef1234567890" }],
          },
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.endsWith("/control-handoffs/control-001")) {
        return new Response(JSON.stringify({
          document_id: "control-001", storage_version: 3, etag: "control-etag",
          control_handoff: {
            document_id: "control-001", project_id: "DMAIC-LINE-03", revision: 1, parent_digest: null, digest: "control-digest",
            monitoring_plan: "Xbar-S 주간 검토", review_frequency: "weekly", effectiveness_criteria: ["4주간 관리한계 이탈 없음"],
            reaction_plans: [{ trigger: "관리한계 이탈", action: "라인 정지 및 원인 확인", owner_ref: "quality.lead", escalation_ref: null, response_time: "30분" }],
            source_documents: [],
            fmea_control_plan: { study_id: "PFMEA-PLATING", study_etag: "fmea-etag", study_digest: "fmea-digest", control_ids: ["CP-THICKNESS"] },
            analysis_evidence: [{ run_id: "SPC-CONTROL-01", analysis_type: "spc.xbar_s", run_etag: "control-run-etag", input_digest: "1234567890abcdef" }],
            actor: "quality.lead", occurred_at: "2026-11-06T09:00:00+09:00",
          },
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      const payload = { items: [{
        project_id: "DMAIC-LINE-03", storage_version: 6, etag: "project-etag",
        project: {
          project_id: "DMAIC-LINE-03", title: "도금 관리조건 표준화", owner_ref: "quality.lead",
          sponsor_ref: null, champion_ref: null, department: "품질보증", start_date: "2026-10-01", target_end_date: "2027-01-31",
          status: "active", revision: 6, parent_digest: null, digest: "project-digest",
          charter: { document_type: "charter", document_id: "charter-003", revision: 1, digest: "charter-digest" },
          voice_of_customer: null, sipoc: null, stakeholder_assessment: null, problem_definition: null,
          measurement_plan: { document_type: "measurement_plan", document_id: "measure-001", revision: 2, digest: "measure-digest" },
          root_cause_analysis: null, solution_selection: null, pilot_plan: null,
          control_handoff: { document_type: "control_handoff", document_id: "control-001", revision: 1, digest: "control-digest" },
        },
      }], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    render(<MemoryRouter initialEntries={["/home/dmaic/project"]}><App /></MemoryRouter>);

    const decisionEvidence = await screen.findByRole("table", { name: "프로젝트 판단 근거" });
    expect(within(decisionEvidence).getByText(/도금 두께 기준선/)).toBeInTheDocument();
    expect(within(decisionEvidence).getByRole("link", { name: /spc\.xbar_s.*SPC-BASE-01/ })).toHaveAttribute("href", "/runs/SPC-BASE-01");
    expect(within(decisionEvidence).getByRole("link", { name: /PFMEA-PLATING.*CP-THICKNESS/ })).toHaveAttribute("href", "/fmea/PFMEA-PLATING");
    expect(screen.getByText("분석 실행", { selector: "dt" }).parentElement).toHaveTextContent("2건");
    const readiness = screen.getByRole("list", { name: "DMAIC 현장 단계 게이트" });
    expect(within(readiness).getByRole("listitem", { name: /측정 \(Measure\).*완료/ })).toBeInTheDocument();
    expect(within(readiness).getByRole("listitem", { name: /관리 \(Control\).*완료/ })).toBeInTheDocument();
    expect(within(readiness).getByRole("listitem", { name: /정의 \(Define\).*미완료/ })).toBeInTheDocument();
  });

  it("opens the contextual AI Assistant and answers without changing analysis settings", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/analyses/spc/xbar-r"]}><App /></MemoryRouter>);

    await user.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    expect(panel).toHaveClass("is-open");
    expect(within(panel).getByRole("button", { name: "분석 Case 보기" })).toBeInTheDocument();
    expect(within(panel).queryByRole("region", { name: "등록된 분석 Case" })).not.toBeInTheDocument();
    expect(within(panel).getByRole("log")).toBeEmptyDOMElement();

    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "관리한계 설정값을 설명해줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    expect(await screen.findByText(/Xbar-R 관리도는 연속형 측정값을 합리적 부분군으로 묶고/)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Xbar-R 분석 설정 열기" })).toHaveAttribute("href", "/analyses/spc/xbar-r");
    expect(localStorage.getItem("statpro-copilot-open")).toBe("true");

    await user.click(screen.getByRole("button", { name: "AI Assistant 닫기" }));
    expect(localStorage.getItem("statpro-copilot-open")).toBe("false");
  });

  it("grows the Copilot panel by dragging its left and bottom edges", async () => {
    localStorage.clear();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await userEvent.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    vi.spyOn(panel, "getBoundingClientRect").mockReturnValue({ width: 500, height: 400 } as DOMRect);
    const left = within(panel).getByRole("button", { name: "AI Assistant 너비 조절" });
    const bottom = within(panel).getByRole("button", { name: "AI Assistant 높이 조절" });
    left.setPointerCapture = vi.fn();
    bottom.setPointerCapture = vi.fn();
    fireEvent.pointerDown(left, { button: 0, pointerId: 1, clientX: 500, clientY: 100 });
    fireEvent.pointerMove(left, { pointerId: 1, clientX: 400, clientY: 100 });
    fireEvent.pointerUp(left, { pointerId: 1 });
    expect(panel).toHaveStyle({ width: "600px" });
    fireEvent.pointerDown(bottom, { button: 0, pointerId: 2, clientX: 400, clientY: 400 });
    fireEvent.pointerMove(bottom, { pointerId: 2, clientX: 400, clientY: 500 });
    fireEvent.pointerUp(bottom, { pointerId: 2 });
    expect(panel).toHaveStyle({ width: "600px", height: "500px" });
  });

  it("recommends a concrete SPC method and opens its workspace from Copilot", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);

    await user.click(await screen.findByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "검사 수가 매번 다른 불량률은 어떤 관리도를 쓰나요?");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));

    expect(await within(panel).findByText(/p 관리도는 검사 수가 달라질 수 있는 각 표본의 부적합품 비율/)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "p 관리도 설정 열기" })).toHaveAttribute("href", "/analyses/spc/attribute?chart=p");
  });

  it("bypasses the default sequence when a Codex SDK alias is named", async () => {
    const requests: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/v1/copilot/guidance")) {
        requests.push(JSON.parse(String((init as RequestInit).body)));
        return new Response(JSON.stringify({ answer: "지정 모델 응답", provider: "selected", sources: [], limitations: [], guidance_mode: "llm_fallback", menu_path: [], checklist: [], workflow_steps: [], fallback_steps: [] }), { status: 200 });
      }
      if (String(input).endsWith("/v1/copilot/rules")) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    const input = within(panel).getByLabelText("문의 및 작업 요청 · Text to Work");
    await user.type(input, "에스디케이로 이 작업표를 검토해줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({ model_preference: "codex" });
  });

  it("uses the saved AI Assistant provider setting for prompts without an explicit alias", async () => {
    const requests: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/v1/copilot/guidance")) {
        requests.push(JSON.parse(String((init as RequestInit).body)));
        return new Response(JSON.stringify({ answer: "지정 모델 응답", provider: "selected", sources: [], limitations: [], guidance_mode: "llm_fallback", menu_path: [], checklist: [], workflow_steps: [], fallback_steps: [] }), { status: 200 });
      }
      if (String(input).endsWith("/v1/copilot/rules")) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    expect(within(panel).getByText("응답 경로")).toBeInTheDocument();
    expect(within(panel).getByText("기본 순서는 Rulebase → Codex SDK입니다.")).toBeInTheDocument();
    await user.selectOptions(within(panel).getByRole("combobox", { name: "AI 응답 경로" }), "codex");
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "이 작업표를 검토해줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({ model_preference: "codex" });
  });

  it("proposes a conversation result for Rulebase update and saves it only after approval", async () => {
    const savedRules: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/v1/copilot/guidance")) return new Response(JSON.stringify({ answer: "온도와 압력의 시간 순서 데이터를 확인한 뒤 DOE를 계획하세요.", provider: "statpro-rulebase-v2", sources: [], limitations: [], guidance_mode: "rulebase", recommended_tool: "실험계획법(DOE)", menu_path: ["홈 (Home)", "실험계획법(DOE)"], checklist: ["측정 단위를 확인합니다."], workflow_steps: ["데이터 확인", "DOE 계획"], fallback_steps: [] }), { status: 200 });
      if (url.endsWith("/v1/copilot/rules") && (init as RequestInit | undefined)?.method === "POST") {
        savedRules.push(JSON.parse(String((init as RequestInit).body)));
        return new Response(JSON.stringify({ rule_id: "user-rule-1", domain: "AI Assistant 승인 Rule", situation: "수율 저하 원인을 알려줘", recommended_tool: "실험계획법(DOE)", menu_path: ["홈 (Home)"], action: { label: "사용자 Rule 보기", href: "/home" }, checklist: [], workflow_steps: [], source_reference: "AI Assistant 대화 승인", keywords: ["수율", "저하"] }), { status: 201 });
      }
      if (url.endsWith("/v1/copilot/rules")) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "수율 저하 원인을 알려줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    await user.click(await within(panel).findByRole("button", { name: "Rule 초안 제안" }));
    expect(savedRules).toHaveLength(0);
    expect(within(panel).getByRole("heading", { name: "Rulebase 업데이트 제안" })).toBeInTheDocument();
    await user.type(within(panel).getByLabelText("매칭 키워드"), "수율, 저하");
    await user.click(within(panel).getByRole("button", { name: "승인 후 Rulebase 업데이트" }));
    await waitFor(() => expect(savedRules).toHaveLength(1));
    expect(savedRules[0]).toMatchObject({ answer: "온도와 압력의 시간 순서 데이터를 확인한 뒤 DOE를 계획하세요.", keywords: ["수율", "저하"] });
  });

  it("opens a registered analysis Case and continues its procedure in chat", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/v1/copilot/rules")) return new Response(JSON.stringify([{
        rule_id: "spc-p-variable-sample", domain: "SPC", situation: "검사 수가 다른 불량률을 감시한다.",
        recommended_tool: "p 관리도", menu_path: ["통계적 공정관리", "p 관리도"],
        action: { label: "p 관리도 열기", href: "/analyses/spc/attribute?chart=p" },
        checklist: ["검사 수를 확인한다."], workflow_steps: ["표본별 수량 입력", "관리도 실행"], source_reference: "docs/evidence/spc.md",
      }]), { status: 200 });
      if (url.endsWith("/v1/copilot/guidance")) return new Response(JSON.stringify({
        answer: "표본별 검사 수를 먼저 확인하세요.", provider: "rulebase", sources: [], limitations: [],
        action: { label: "p 관리도 열기", href: "/analyses/spc/attribute?chart=p" }, guidance_mode: "rulebase",
        rule_id: "spc-p-variable-sample", recommended_tool: "p 관리도", menu_path: ["통계적 공정관리", "p 관리도"],
        checklist: ["검사 수를 확인한다."], workflow_steps: ["표본별 수량 입력", "관리도 실행"],
        fallback_steps: [],
      }), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await user.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.click(within(panel).getByRole("button", { name: "분석 Case 보기" }));
    const cases = await within(panel).findByRole("region", { name: "등록된 분석 Case" });
    const finder = within(cases).getByRole("searchbox", { name: "분석 Case 찾기" });
    await user.type(finder, "없는 사례");
    expect(within(cases).getByText(/검색 결과가 없습니다/)).toBeInTheDocument();
    await user.clear(finder);
    await user.type(finder, "p 관리도");
    await user.click(within(cases).getByRole("button", { name: /검사 수가 다른 불량률을 감시한다/ }));
    expect(within(cases).getByText("분석절차")).toBeInTheDocument();
    expect(within(cases).getByText("통계적 공정관리 › p 관리도")).toBeInTheDocument();
    expect(within(cases).getByText("검사 수를 확인한다.")).toBeInTheDocument();
    await user.click(within(cases).getByRole("button", { name: "이 Case로 대화하기" }));
    expect(await within(within(panel).getByRole("log")).findByText("표본별 검사 수를 먼저 확인하세요.")).toBeInTheDocument();
    expect(within(panel).queryByRole("region", { name: "등록된 분석 Case" })).not.toBeInTheDocument();
  });

  it("grounds Copilot answers in the immutable analysis run contract", async () => {
    const storedRun = {
      run_id: "copilot-run-001",
      storage_version: 3,
      etag: "etag-copilot-run-001",
      result: {
        analysis_type: "spc.imr",
        engine_version: "0.6.0",
        input_digest: "1234567890abcdef1234567890abcdef",
        parameters: {}, tables: {}, plots: {}, diagnostics: {},
        assumptions: ["시간 순서로 관측됨"], warnings: ["표본 수를 확인하세요"], provenance: [],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : storedRun;
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/runs/copilot-run-001"]}><App /></MemoryRouter>);

    await user.click(await screen.findByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "이상 신호가 나오면 무엇을 해야 하나요?");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    const evidence = await screen.findByRole("region", { name: "현재 근거" });
    expect(within(evidence).getByText("copilot-run-001")).toBeInTheDocument();
    expect(within(evidence).getByText(/엔진 0.6.0 · 가정 1개 · 경고 1개/)).toBeInTheDocument();

    expect(await screen.findByText(/현재 근거: 실행 copilot-run-001, spc.imr, 엔진 0.6.0, 경고 1개/)).toBeInTheDocument();
  });

  it("uses the server-owned Copilot contract and exposes its evidence source", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) {
        return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      }
      if (url.endsWith("/v1/copilot/guidance")) {
        return new Response(JSON.stringify({
          answer: "서버에서 검토된 Xbar-R 안내입니다.",
          provider: "statpro-local-knowledge-v1",
          sources: [{ title: "SPC 통계 근거", reference: "docs/evidence/spc.md", evidence_kind: "product_documentation" }],
          limitations: ["설정을 자동으로 변경하지 않습니다."],
          action: { label: "Xbar-R 작업공간 열기", href: "/analyses/spc/xbar-r" },
          guidance_mode: "rulebase",
          rule_id: "spc-xbar-r-selection",
          recommended_tool: "Xbar-R 관리도",
          menu_path: [],
          checklist: [],
          workflow_steps: [],
          fallback_steps: [],
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/analyses/spc/xbar-r"]}><App /></MemoryRouter>);

    await user.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "관리한계 설정값을 설명해줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    expect(await within(panel).findByText("서버에서 검토된 Xbar-R 안내입니다.")).toBeInTheDocument();
    expect(within(panel).getByText(/응답 출처: statpro-local-knowledge-v1/)).toBeInTheDocument();
    await user.click(within(panel).getByText("근거 1건"));
    expect(within(panel).getByText("SPC 통계 근거")).toBeInTheDocument();
    expect(within(panel).getByText("docs/evidence/spc.md")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Xbar-R 작업공간 열기" })).toHaveAttribute("href", "/analyses/spc/xbar-r");
  });

  it("presents the rulebase tool path, checklist, and workflow in the Copilot panel", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) {
        return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      }
      if (url.endsWith("/v1/copilot/guidance")) {
        return new Response(JSON.stringify({
          answer: "수율 최적화에는 DOE가 적합합니다.",
          provider: "statpro-rulebase-v2",
          guidance_mode: "rulebase",
          rule_id: "doe-yield-optimization",
          recommended_tool: "실험계획법 (DOE)",
          menu_path: ["홈 (Home)", "실험계획법 (DOE)", "설계 및 생성"],
          checklist: ["반응값 Y와 목표를 정의", "온도·압력·시간 범위를 확인"],
          workflow_steps: ["목표와 반응 정의", "인자와 범위 정의", "설계 생성", "실험 실행", "분석과 확인 실험"],
          fallback_steps: [],
          sources: [],
          limitations: ["사용자 검토 후 실행합니다."],
          action: { label: "DOE 절차 시작", href: "/doe" },
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);

    await user.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "현장 문제에 맞는 작업공간을 추천해줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    expect(await within(panel).findByRole("heading", { name: "추천 도구" })).toBeInTheDocument();
    const recommendation = within(panel).getByRole("heading", { name: "추천 도구" }).parentElement;
    expect(recommendation).not.toBeNull();
    expect(within(recommendation!).getByText("실험계획법 (DOE)")).toBeInTheDocument();
    expect(within(panel).getByLabelText("추천 메뉴 경로")).toHaveTextContent("홈 (Home)실험계획법 (DOE)설계 및 생성");
    expect(within(panel).getByRole("heading", { name: "실행 전 체크리스트" })).toBeInTheDocument();
    expect(within(panel).getByRole("heading", { name: "업무절차 (Workflow)" })).toBeInTheDocument();
    expect(within(panel).getAllByText("분석과 확인 실험")).toHaveLength(2);
    const activeWorkflow = within(panel).getByRole("region", { name: "현재 대화 워크플로" });
    expect(within(activeWorkflow).getByText("실험계획법 (DOE)")).toBeInTheDocument();
    expect(within(activeWorkflow).getByRole("link", { name: "현재 단계 작업공간 열기" })).toHaveAttribute("href", "/doe");
    await user.click(within(activeWorkflow).getByRole("button", { name: "현재 단계 완료" }));
    expect(within(activeWorkflow).getByText("현재 단계: 인자와 범위 정의")).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "대화 초기화" }));
    expect(within(panel).queryByRole("region", { name: "현재 대화 워크플로" })).not.toBeInTheDocument();
  });

  it("marks out-of-scope guidance and shows the suggested integration tool", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) {
        return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      }
      if (url.endsWith("/v1/copilot/guidance")) {
        return new Response(JSON.stringify({
          answer: "요청하신 설비 데이터 수집·제어는 현재 StatPro의 제공 기능 및 확정된 Rulebase 범위 밖입니다.",
          provider: "statpro-rulebase-v2",
          guidance_mode: "unmatched",
          rule_id: null,
          recommended_tool: "MES·FDC·APC/R2R 플랫폼",
          menu_path: [],
          checklist: [],
          workflow_steps: [],
          fallback_steps: [],
          sources: [],
          limitations: ["범위 밖 기능은 StatPro에서 자동 실행하지 않습니다."],
          action: { label: "지원 분석 범위 확인", href: "/analyses" },
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);

    await user.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "FDC로 설비를 자동 제어하고 싶어요");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));

    expect(await within(panel).findByLabelText("StatPro 제공 범위 안내")).toHaveTextContent("StatPro 제공 범위 밖");
    expect(within(panel).getByRole("heading", { name: "권장 연계 도구" })).toBeInTheDocument();
    expect(within(panel).getByText("MES·FDC·APC/R2R 플랫폼")).toBeInTheDocument();
  });

  it("keeps model outage guidance in the conversation without an out-of-scope warning", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/v1/copilot/guidance")) return new Response(JSON.stringify({
        answer: "현상을 수치와 기간으로 알려주시면 원인 후보와 조치를 함께 정리하겠습니다.",
        provider: "statpro-fallback-unavailable", guidance_mode: "manual_guidance", rule_id: null,
        recommended_tool: null, menu_path: [], checklist: ["현상과 기간 확인"], workflow_steps: [],
        fallback_steps: [],
        sources: [], limitations: [], action: null,
      }), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/analyses"]}><App /></MemoryRouter>);
    await user.click(screen.getByRole("button", { name: "AI Assistant 보이기" }));
    const panel = screen.getByRole("complementary", { name: "AI Assistant" });
    await user.type(within(panel).getByLabelText("문의 및 작업 요청 · Text to Work"), "현상, 원인, 대책 가이드 해줘");
    await user.click(within(panel).getByRole("button", { name: "작업 명령 보내기" }));
    expect(await within(panel).findByText(/현상을 수치와 기간으로 알려주시면/)).toBeInTheDocument();
    expect(within(panel).queryByLabelText("StatPro 제공 범위 안내")).not.toBeInTheDocument();
  });

  it("redirects the retired preview URL to the fixed home URL", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/ui-preview"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "공정 문제에서 검증된 조치까지" })).toBeInTheDocument();
  });

  it("renders the DMAIC guide as an explanation page linked from the home preview", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/home/dmaic"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "DMAIC를 따라 개선 과제를 구조화합니다" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "DMAIC 단계별 안내" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "작업공간 열기" })[0]).toHaveAttribute("href", "/spc");
    expect(screen.getByRole("link", { name: "관리 인수인계 열기" })).toHaveAttribute("href", "/home/dmaic/control");
  });

  it("renders the Control-phase handoff workspace with required evidence guidance", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/home/dmaic/control"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "관리 (Control) 인수인계 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "관리 인수인계 작업 흐름" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "정의 (Define) 작업공간" })).toHaveAttribute("href", "/home/dmaic/define");
    expect(screen.getByRole("link", { name: "관리도 작업공간 열기" })).toHaveAttribute("href", "/spc/control-charts");
  });

  it("renders the Define-phase VOC workspace and directs users to create a project first", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/home/dmaic/voc"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "고객의 소리 (VOC) 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "정의 작업공간 열기" })).toHaveAttribute("href", "/home/dmaic/define");
  });

  it("renders the Define-phase SIPOC workspace and directs users to create a project first", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/home/dmaic/sipoc"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "SIPOC 공정 맵 (SIPOC) 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "정의 작업공간 열기" })).toHaveAttribute("href", "/home/dmaic/define");
  });

  it("renders learning resources linked from the DMAIC guide", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/home/learning"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "품질 개선을 위한 학습 리소스" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "DMAIC 방법론 개요" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "작업공간 열기" })[0]).toHaveAttribute("href", "/spc");
  });

  it("organizes the seven SPC quality tools as a field workflow", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/spc"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "통계적 공정관리(SPC) 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "목적에 맞는 도구 작업공간을 선택합니다" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "체크 시트 작업공간 열기" })).toHaveAttribute("href", "/spc/tools/check-sheet");
    expect(screen.getAllByRole("link", { name: "관리도 작업공간 열기" })[0]).toHaveAttribute("href", "/spc/control-charts");
    expect(screen.getAllByRole("article").length).toBeGreaterThanOrEqual(7);
  });

  it("creates and records an occurrence in the Check Sheet workspace", async () => {
    let version = 1;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const recorded = String(input).endsWith("/records");
      const records = recorded ? [{ record_id: body.record_id, category: body.category, count: body.count, observed_at: null, location: null, shift: null, lot: null, note: null }] : [];
      if (recorded) version += 1;
      return new Response(JSON.stringify({
        sheet_id: "assembly-defects", storage_version: version, etag: `etag-${version}`,
        sheet: { sheet_id: "assembly-defects", title: "조립 외관 불량", process_name: "조립 1라인", category_label: "불량 유형", revision: version, parent_digest: null, digest: "d", records },
        summary: { analysis_type: "quality.check_sheet_frequency", engine_version: "0.6.0", input_digest: "i", parameters: {}, tables: { frequencies: recorded ? [{ category: body.category, count: body.count, percentage: 100 }] : [], summary: { total: recorded ? body.count : 0, category_count: recorded ? 1 : 0 } }, plots: {}, diagnostics: {}, assumptions: [], warnings: [], provenance: [] },
      }), { status: recorded ? 200 : 201, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/spc/tools/check-sheet"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "체크 시트(Check Sheet) 작업공간" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /체크 시트 만들기/ }));
    expect(await screen.findByRole("heading", { name: "2. 현장 기록 추가" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("불량 유형"), "스크래치");
    await userEvent.click(screen.getByRole("button", { name: /기록 추가/ }));
    expect((await screen.findAllByRole("cell", { name: "스크래치" })).length).toBe(2);
    expect(screen.getByText("100.0%")).toBeInTheDocument();
  });

  it("runs a traceable Pareto workflow and renders its dedicated result", async () => {
    const storedRun = {
      run_id: "pareto-ui-test",
      storage_version: 1,
      etag: "pareto-etag",
      result: {
        analysis_type: "quality.pareto",
        engine_version: "0.6.0",
        input_digest: "pareto-input",
        parameters: {
          subject: "조립 외관 불량",
          metric_kind: "frequency",
          threshold_percentage: 80,
          source_sheet_id: null,
          source_snapshot_digest: null,
        },
        tables: {
          pareto: [
            { rank: 1, category: "스크래치", value: 42, percentage: 60, cumulative_value: 42, cumulative_percentage: 60, vital_few: true },
            { rank: 2, category: "오염", value: 28, percentage: 40, cumulative_value: 70, cumulative_percentage: 100, vital_few: true },
          ],
          summary: { total: 70, category_count: 2, vital_few_count: 2, threshold_percentage: 80 },
        },
        plots: {}, diagnostics: {},
        assumptions: ["The cumulative threshold is a prioritization aid, not evidence of causality."],
        warnings: [], provenance: [],
      },
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify(storedRun), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });

    render(<MemoryRouter initialEntries={["/spc/tools/pareto-chart"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "파레토 차트(Pareto Chart) 작업공간" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "예제 데이터 불러오기" }));
    await userEvent.click(screen.getByRole("button", { name: /파레토 분석 실행/ }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/pareto") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/pareto") && (init as RequestInit | undefined)?.method === "POST");
    const requestBody = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(requestBody).toMatchObject({
      subject: "품질 문제 우선순위",
      metric_kind: "frequency",
      threshold_percentage: 80,
    });
    expect(requestBody.items).toHaveLength(5);
    expect(requestBody.items[0]).toEqual({ category: "스크래치", value: 42 });
    expect(await screen.findByRole("heading", { name: "조립 외관 불량 파레토 차트" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "파레토 차트의 접근 가능한 원본 표" })).toBeInTheDocument();
    expect(screen.getByText("우선 조사 분류")).toBeInTheDocument();
  });

  it("classifies control charts by variables and attributes before setup", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/spc/control-charts"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "관리도(Control Chart) 작업공간" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /계량형/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("link", { name: "Xbar-R 설정 시작" })).toHaveAttribute("href", "/analyses/spc/xbar-r");
    expect(screen.queryByRole("link", { name: "p 설정 시작" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /계수형/ }));
    expect(screen.getByRole("link", { name: "p 설정 시작" })).toHaveAttribute("href", "/analyses/spc/attribute?chart=p");
    expect(screen.getByRole("link", { name: "Laney U′ 설정 시작" })).toHaveAttribute("href", "/analyses/spc/attribute?chart=u_prime");
    expect(screen.getByRole("link", { name: "G/T 설정 시작" })).toHaveAttribute("href", "/analyses/spc/rare-events");
  });

  it("opens the requested attribute chart from the control-chart guide", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/spc/attribute?chart=np"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "속성 관리도 설정" })).toBeInTheDocument();
    expect(screen.getByLabelText("관리도")).toHaveValue("np");
    expect(screen.getByRole("link", { name: "관리도 작업공간" })).toHaveAttribute("href", "/spc/control-charts?type=attributes");
  });

  it("submits a standardized two-sided CUSUM plan", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/cusum"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "CUSUM 관리도" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "CUSUM 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/cusum") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/cusum") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({ target: 50, sigma: 1, reference_value: 0.5, decision_interval: 4, fir_head_start: 0, reset_after_signal: false });
  });

  it("submits explicit CUSUM FIR and reset choices", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/cusum"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByLabelText("FIR(빠른 초기 반응) 사용"));
    await userEvent.click(screen.getByLabelText("신호 후 누적합 재설정"));
    await userEvent.click(screen.getByRole("button", { name: "CUSUM 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/cusum") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/cusum") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({ fir_head_start: 2, reset_after_signal: true });
  });

  it("submits a geometric rare-event G chart with its distinct interval contract", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/rare-events"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "희귀사건 G/T 관리도 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "관리도 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/g-chart") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/g-chart") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({ opportunities_between_events: [8, 10, 12, 9, 11, 14, 10, 13], alpha: 0.005 });
  });

  it("renders rare-event probability limits with an accessible interval table", async () => {
    const points = [
      { index: 0, interval: 8, statistic: 8, center: 8, lcl: 0, ucl: 60, signal: false },
      { index: 1, interval: 100, statistic: 100, center: 8, lcl: 0, ucl: 60, signal: true },
    ];
    const result = {
      analysis_type: "spc.g_chart", engine_version: "0.6.0", input_digest: "g".repeat(64), warnings: [], assumptions: [], provenance: [],
      parameters: { chart: "g", distribution: "geometric", lower_tail_alpha: 0.005, upper_tail_alpha: 0.005 }, diagnostics: { signal_indices: [1] }, tables: { chart_points: points, summary: { mean_interval: 54, event_probability: 0.018 } }, plots: { rare_event_chart: { points, signal_indices: [1] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "g-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/g-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "G 관리도 · 사건 간 기회 수" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "사건 간 간격과 확률 한계" })).toBeInTheDocument();
    expect(screen.getByText("확률 한계 이탈")).toBeInTheDocument();
    expect(screen.getByText("확률 상한(UPL)")).toBeInTheDocument();
  });

  it("renders two-sided CUSUM signals with an accessible table", async () => {
    const points = [
      { index: 0, observation: 1, standardized_observation: 1, upper_cusum: 0.5, lower_cusum: 0, center: 0, lcl: -4, ucl: 4, signal: false, signal_direction: null, reset_applied: false },
      { index: 1, observation: 1, standardized_observation: 1, upper_cusum: 4.5, lower_cusum: 0, center: 0, lcl: -4, ucl: 4, signal: true, signal_direction: "upper", reset_applied: true },
    ];
    const result = {
      analysis_type: "spc.cusum", engine_version: "0.6.0", input_digest: "c".repeat(64), warnings: [], assumptions: [], provenance: [],
      parameters: { target: 0, process_sigma: 1, mean_source: "historical", sigma_source: "historical", reference_value: 0.5, decision_interval: 4, standardized: true, initial_cusum: 2, fir_head_start: 2, reset_after_signal: true },
      diagnostics: { signal_indices: [1] }, tables: { chart_points: points }, plots: { cusum: { upper_values: [0.5, 4.5], lower_values: [0, 0], signal_indices: [1] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "cusum-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/cusum-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "CUSUM 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "CUSUM 관측값과 판정구간" })).toBeInTheDocument();
    expect(screen.getByText(/상측 이탈.*재설정됨/)).toBeInTheDocument();
    expect(screen.getByText(/상측 이탈.*재설정됨/)).toBeInTheDocument();
  });

  it("renders the shared Korean control-chart statistics and signal summary for I-MR", async () => {
    const result = {
      analysis_type: "spc.imr", engine_version: "0.6.0", input_digest: "i".repeat(64), warnings: [], assumptions: [], provenance: [],
      parameters: {}, diagnostics: { individual_signal_indices: [] },
      tables: { limits: { individuals: { center: 10, ucl: 12, lcl: 8 } } },
      plots: { individuals: { values: [9.8, 10.2], signals: [], rule_signals: [] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "imr-result", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/imr-result"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "개별값(I) 관리도" })).toBeInTheDocument();
    expect(screen.getByLabelText("관리도 통계")).toBeInTheDocument();
    expect(screen.getByText("공정이 통계적 관리 상태입니다")).toBeInTheDocument();
    expect(screen.getByText("CL 10.0000")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "현장 조치와 증적 연결" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FMEA 관리계획 연결" })).toHaveAttribute("href", "/fmea?analysisRunId=imr-result&inputDigest=" + "i".repeat(64));
    await userEvent.click(screen.getByRole("button", { name: "결과 출력" }));
    expect(screen.getByRole("menu", { name: "결과 출력 형식" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /JSON으로 저장/ })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: /PDF 보고서 저장·인쇄/ })).toBeEnabled();
  });

  it("submits EWMA observations with historical parameters", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/ewma"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "EWMA 관리도" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "EWMA 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/ewma") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/ewma") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({
      values: demoEwmaValues,
      target: 50,
      sigma: 1,
      weight: 0.2,
      limit_width: 3,
    });
  });

  it("renders startup-adjusted EWMA limits with an accessible table", async () => {
    const points = [
      { index: 0, observation: 50, ewma: 50, center: 50, lcl: 49.4, ucl: 50.6, standard_error: 0.2, signal: false },
      { index: 1, observation: 55, ewma: 51, center: 50, lcl: 49.23, ucl: 50.77, standard_error: 0.256, signal: true },
    ];
    const result = {
      analysis_type: "spc.ewma", engine_version: "0.6.0", input_digest: "e".repeat(64), warnings: [], assumptions: [], provenance: [],
      parameters: { weight: 0.2, limit_width: 3, target: 50, process_sigma: 1, mean_source: "historical", sigma_source: "historical", startup_adjusted_limits: true },
      diagnostics: { signal_indices: [1] }, tables: { chart_points: points }, plots: { ewma: { points, signal_indices: [1] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "ewma-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/ewma-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "EWMA 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "EWMA 관측값과 관리한계" })).toBeInTheDocument();
    expect(screen.getByText("관리한계 이탈")).toBeInTheDocument();
  });

  it("submits equal-sized rational subgroups for Xbar-S", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/xbar-s"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Xbar-S 관리도" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xbar-S 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/xbar-s") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.subgroups).toHaveLength(demoXbarSSubgroups.length);
    expect(body.subgroups[0]).toHaveLength(8);
    expect(body.rules).toBe("basic");
  });

  it("submits small equal-sized rational subgroups for Xbar-R", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/xbar-r"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Xbar-R 관리도" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xbar-R 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/xbar-r") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.subgroups).toHaveLength(demoXbarRSubgroups.length);
    expect(body.subgroups[0]).toHaveLength(5);
    expect(body.rules).toBe("basic");
  });

  it("requires explicit confirmation before applying a Copilot Nelson-rule draft", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) {
        return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/analyses/spc/xbar-r?draft=nelson"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Copilot 설정 초안" })).toBeInTheDocument();
    expect(screen.getByText("아직 분석 설정에 적용되지 않았습니다.")).toBeInTheDocument();
    expect(screen.getByLabelText("규칙 세트")).toHaveValue("basic");

    await user.click(screen.getByRole("button", { name: "Nelson 규칙 적용" }));

    expect(screen.getByLabelText("규칙 세트")).toHaveValue("nelson");
    expect(screen.getByRole("status")).toHaveTextContent("Nelson 규칙을 적용했습니다");
    expect(screen.queryByRole("heading", { name: "Copilot 설정 초안" })).not.toBeInTheDocument();
  });

  it("renders Xbar-S mean and standard-deviation charts with an accessible table", async () => {
    const result = {
      analysis_type: "spc.xbar_s", engine_version: "0.6.0", input_digest: "f".repeat(64), warnings: [], assumptions: [], provenance: [],
      parameters: { subgroup_size: 10, c4: 0.9727, rules: "basic" }, diagnostics: { estimated_sigma: 1.25 },
      tables: { limits: { xbar: { center: 10, lcl: 8, ucl: 12 }, standard_deviation: { center: 1.2, lcl: 0.3, ucl: 2.1 } } },
      plots: { xbar: { values: [9.8, 10.2], signals: [] }, standard_deviation: { values: [1.1, 1.3], signals: [1] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "xbar-s-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/xbar-s-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "부분군 평균(Xbar) 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "부분군 표준편차(S) 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Xbar-S 부분군 표" })).toBeInTheDocument();
    expect(screen.getByText("검토 필요")).toBeInTheDocument();
  });

  it("renders Xbar-R mean and range charts with an accessible table", async () => {
    const result = {
      analysis_type: "spc.xbar_r", engine_version: "0.6.0", input_digest: "a".repeat(64), warnings: [], assumptions: [], provenance: [],
      parameters: { subgroup_size: 5, a2: 0.577, d3: 0, d4: 2.114, rules: "nelson" }, diagnostics: {},
      tables: { limits: { xbar: { center: 10, lcl: 8, ucl: 12 }, range: { center: 1.2, lcl: 0, ucl: 2.5 } } },
      plots: { xbar: { values: [9.8, 10.2], signals: [], rule_signals: [] }, range: { values: [1.1, 1.3], signals: [1], rule_signals: [{ rule: "NELSON-1", involved_indices: [1] }] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "xbar-r-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/runs/xbar-r-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "부분군 평균(Xbar) 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "부분군 범위(R) 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Xbar-R 부분군 표" })).toBeInTheDocument();
    expect(screen.getByText("검토 필요")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "관리이탈 지점 분석" })).toBeInTheDocument();
    expect(screen.getAllByText("NELSON-1").length).toBeGreaterThan(0);
    expect(screen.getByText("Nelson 규칙")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "분석 홈" })).toHaveAttribute("href", "/home");
    expect(screen.getByRole("button", { name: "이전" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음" })).toBeInTheDocument();
  });

  it("renders recent analysis runs from the local API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      items: [{ run_id: "run-001", storage_version: 1, etag: "a".repeat(64), result: { analysis_type: "capability.normal_individuals", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} } }],
      next_after: null,
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    render(<MemoryRouter initialEntries={["/dashboard"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "공정 판단을 한 화면에서" })).toBeInTheDocument();
    expect(await screen.findByText("run-001")).toBeInTheDocument();
  });

  it("validates I-MR values before calling the API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    render(<MemoryRouter initialEntries={["/analyses/imr/new"]}><App /></MemoryRouter>);
    const values = await screen.findByRole("textbox", { name: /^측정값/ });
    await userEvent.clear(values);
    await userEvent.type(values, "one value");
    await userEvent.click(screen.getByRole("button", { name: "분석 실행" }));

    expect(await screen.findByText(/유한한 숫자를 두 개 이상 입력하세요/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(false);
    await waitFor(() => expect(values).toHaveFocus());
  });

  it("submits the selected I-MR rule set", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } }));
    render(<MemoryRouter initialEntries={["/analyses/imr/new"]}><App /></MemoryRouter>);

    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "규칙 세트" }), "nelson");
    await userEvent.click(screen.getByRole("button", { name: "분석 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body)).rules).toBe("nelson");
  });

  it("labels an empty I-MR success response as an analysis server response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 201 }));
    render(<MemoryRouter initialEntries={["/analyses/imr/new"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "분석 실행" }));

    expect(await screen.findByText("분석 서버 응답을 확인하세요")).toBeInTheDocument();
    expect(screen.getByText("분석 실행 결과가 비어 있습니다. 로컬 분석 서버 로그를 확인하세요.")).toBeInTheDocument();
  });

  it("submits a p chart with subgroup counts and sample sizes", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/spc/attribute"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "관리도 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/p-chart") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/p-chart") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({
      nonconforming: demoAttributeCounts,
      sample_sizes: demoAttributeSizes,
    });
  });

  it("submits and renders a Laney P-prime chart", async () => {
    const points = [
      { index: 0, event_count: 2, opportunity: 100, statistic: 0.02, center: 0.04, lcl: 0, ucl: 0.09, signal: false, z_score: -1, theoretical_sigma: 0.02, adjusted_sigma: 0.016 },
      { index: 1, event_count: 10, opportunity: 100, statistic: 0.1, center: 0.04, lcl: 0, ucl: 0.09, signal: true, z_score: 3, theoretical_sigma: 0.02, adjusted_sigma: 0.016 },
    ];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } });
      const result = { analysis_type: "spc.laney_p_prime", engine_version: "0.6.0", input_digest: "l".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: { chart: "p_prime", sigma_z: 0.8 }, diagnostics: { signal_indices: [1] }, tables: { chart_points: points, summary: { total_events: 12, total_opportunity: 200, pooled_rate: 0.06 } }, plots: { attribute_chart: { points, signal_indices: [1] } } };
      return new Response(JSON.stringify({ run_id: "laney-p-result", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });
    const { unmount } = render(<MemoryRouter initialEntries={["/analyses/spc/attribute"]}><App /></MemoryRouter>);
    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "관리도" }), "p_prime");
    await userEvent.click(screen.getByRole("button", { name: "관리도 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/laney-p-prime") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    unmount();
    render(<MemoryRouter initialEntries={["/runs/laney-p-result"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Laney P′ · 보정 부적합률 관리도" })).toBeInTheDocument();
    expect(screen.getAllByText("3σ 한계 이탈").length).toBeGreaterThan(0);
  });

  it("rejects variable sample sizes for an np chart before calling the API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    render(<MemoryRouter initialEntries={["/analyses/spc/attribute"]}><App /></MemoryRouter>);
    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "관리도" }), "np");
    const counts = screen.getByRole("textbox", { name: /^부적합품 수/ });
    await userEvent.clear(counts);
    await userEvent.type(counts, "2 3 2 3 4");
    const sizes = screen.getByRole("textbox", { name: /^표본 크기/ });
    await userEvent.clear(sizes);
    await userEvent.type(sizes, "100 120 100 100 100");
    await userEvent.click(screen.getByRole("button", { name: "관리도 실행" }));

    expect(await screen.findByText(/np 관리도는 모든 부분군의 검사 기회가 같아야 합니다/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(false);
  });

  it("toggles dark theme with an accessible control", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ items: [], next_after: null }), { status: 200, headers: { "Content-Type": "application/json" } }));
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await userEvent.click(screen.getByRole("button", { name: "다크 테마로 전환" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("opens evidence as a modal and restores focus on Escape", async () => {
    const result = {
      analysis_type: "spc.imr", engine_version: "0.6.0", input_digest: "b".repeat(64),
      warnings: [], assumptions: ["시간 순서를 유지합니다."],
      provenance: [{ title: "NIST", url: "https://example.test/nist", authority: "public" }],
      parameters: {}, diagnostics: {},
      tables: { limits: { individuals: { center: 10.3, ucl: 11.0, lcl: 9.6 } } },
      plots: { individuals: { values: [10.2, 10.4], signals: [] } },
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ run_id: "run-imr", storage_version: 1, etag: "a".repeat(64), result }), { status: 200, headers: { "Content-Type": "application/json" } }));

    render(<MemoryRouter initialEntries={["/runs/run-imr"]}><App /></MemoryRouter>);
    const trigger = await screen.findByRole("button", { name: "계산 근거" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "계산 근거" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "닫기" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "계산 근거" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("renders supplementary I-MR rule identifiers for involved observations", async () => {
    const result = {
      analysis_type: "spc.imr", engine_version: "0.6.0", input_digest: "b".repeat(64),
      warnings: [], assumptions: [], provenance: [], parameters: { rules: "western_electric" }, diagnostics: {},
      tables: { limits: { individuals: { center: 3.5, ucl: 8.82, lcl: -1.82 } } },
      plots: { individuals: { values: [1, 2, 3, 4, 5, 6], signals: [0, 1, 2, 3, 4, 5], rule_signals: [{ rule: "TREND-6", involved_indices: [0, 1, 2, 3, 4, 5] }] } },
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ run_id: "run-trend", storage_version: 1, etag: "a".repeat(64), result }), { status: 200, headers: { "Content-Type": "application/json" } }));

    render(<MemoryRouter initialEntries={["/runs/run-trend"]}><App /></MemoryRouter>);
    expect(await screen.findByText("관리 한계 내 점")).toBeInTheDocument();
    expect(screen.getAllByText("TREND-6").length).toBeGreaterThan(0);
  });

  it("renders a p chart with varying subgroup limits and an accessible table", async () => {
    const points = [
      { index: 0, event_count: 2, opportunity: 100, nonconforming: 2, sample_size: 100, statistic: 0.02, center: 0.07, lcl: 0, ucl: 0.1465, signal: false },
      { index: 1, event_count: 25, opportunity: 100, nonconforming: 25, sample_size: 100, statistic: 0.25, center: 0.07, lcl: 0, ucl: 0.1465, signal: true },
    ];
    const result = {
      analysis_type: "spc.p_chart", engine_version: "0.6.0", input_digest: "b".repeat(64),
      warnings: [], assumptions: [], provenance: [], parameters: { chart: "p" },
      diagnostics: { signal_indices: [1] },
      tables: { chart_points: points, summary: { total_nonconforming: 27, total_inspected: 200, pooled_proportion: 0.135 } },
      plots: { attribute_chart: { points, signal_indices: [1] } },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "p-chart-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/p-chart-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "p · 부적합률 관리도" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "부분군별 관리한계" })).toBeInTheDocument();
    expect(screen.getAllByText("3σ 한계 이탈").length).toBeGreaterThan(0);
  });

  it("renders persisted FMEA studies in the risk workbench", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      const payload = url.endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : {
            items: [{
              study_id: "PFMEA-001", storage_version: 1, etag: "a".repeat(64),
              study: { study_id: "PFMEA-001", name: "Connector Assembly", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 1, parent_digest: null, digest: "b".repeat(64), items: [], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null },
            }],
            next_after: null,
          };
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    render(<MemoryRouter initialEntries={["/fmea"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "FMEA Study" })).toBeInTheDocument();
    expect(await screen.findByText("Connector Assembly")).toBeInTheDocument();
    expect(screen.getByText("작성 중")).toBeInTheDocument();
  });

  it("submits the current FMEA revision for review", async () => {
    const item = {
      item_id: "FA-001", structure_element: "Connector", function: "Maintain contact", requirement: "Resistance", failure_mode: "Incomplete insertion", effect: "Open circuit", cause: "Fixture drift", prevention_control: "Checklist", detection_control: "Continuity test",
      initial_ratings: { severity: 8, occurrence: 4, detection: 5, rpn: 160 }, current_ratings: { severity: 8, occurrence: 4, detection: 5, rpn: 160 }, action_priority: null, action_priority_reason: "policy_not_supplied",
    };
    const sevenStepProgress = [
      ["planning_and_preparation", "Planning and Preparation"], ["structure_analysis", "Structure Analysis"],
      ["function_analysis", "Function Analysis"], ["failure_analysis", "Failure Analysis"],
      ["risk_analysis", "Risk Analysis"], ["optimization", "Optimization"],
      ["results_documentation", "Results Documentation"],
    ].map(([step_id, title], index) => ({ step_number: index + 1, step_id, title, status: index < 5 ? "complete" : "not_started", evidence_count: index < 5 ? 1 : 0, gaps: index < 5 ? [] : ["required_evidence"] }));
    const study = { study_id: "PFMEA-001", name: "Connector Assembly", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 2, parent_digest: "a", digest: "b".repeat(64), items: [item], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null, seven_step_progress: sevenStepProgress };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 3, etag: "c".repeat(64), study: { ...study, status: "in_review", revision: 3 } }), { status: 200 });
      return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 2, etag: "a".repeat(64), study }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/fmea/PFMEA-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "FMEA 7단계 진행" })).toBeInTheDocument();
    expect(screen.getByText("기획 및 준비")).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "검토 요청" }));
    expect(await screen.findByText("검토 중")).toBeInTheDocument();
    const reviewCall = fetchMock.mock.calls.find(([url, init]) => String(url).includes("submit-review") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((reviewCall?.[1] as RequestInit).body)).expected_storage_version).toBe(2);
  });

  it("imports and attaches an external Action Priority policy", async () => {
    const policy = {
      policy_key: `ap-${"d".repeat(64)}`, policy_id: "customer-ap-matrix", standard_version: "customer-standard-2026", digest: "d".repeat(64),
      entries: [{ severity: 8, occurrence: 4, detection: 5, priority: "H" }],
    };
    const study = { study_id: "PFMEA-POLICY", name: "Policy Lifecycle", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 1, parent_digest: null, digest: "b".repeat(64), items: [], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null, action_priority_policy_key: null };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.includes("/fmea-action-priority-policies") && init?.method === "POST") return new Response(JSON.stringify({ policy_key: policy.policy_key, storage_version: 1, etag: "e".repeat(64), policy }), { status: 201 });
      if (url.endsWith("/fmea-studies/PFMEA-POLICY/action-priority-policy") && init?.method === "POST") return new Response(JSON.stringify({ study_id: study.study_id, storage_version: 2, etag: "f".repeat(64), study: { ...study, revision: 2, action_priority_policy_id: policy.policy_id, action_priority_policy_digest: policy.digest, action_priority_policy_key: policy.policy_key } }), { status: 200 });
      if (url.includes("/fmea-action-priority-policies")) return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
      return new Response(JSON.stringify({ study_id: study.study_id, storage_version: 1, etag: "a".repeat(64), study }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/fmea/PFMEA-POLICY"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Action Priority 정책" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "정책 ID" }), "customer-ap-matrix");
    await userEvent.type(screen.getByRole("textbox", { name: /S,O,D,우선순위/ }), "8,4,5,H");
    await userEvent.click(screen.getByRole("button", { name: "불변 정책으로 가져오기" }));
    await userEvent.selectOptions(await screen.findByRole("combobox", { name: /호환 정책/ }), policy.policy_key);
    await userEvent.click(screen.getByRole("button", { name: "정책 연결" }));

    expect(await screen.findByText("customer-ap-matrix")).toBeInTheDocument();
    const attachCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/action-priority-policy") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((attachCall?.[1] as RequestInit).body)).policy_key).toBe(policy.policy_key);
  });

  it("adds a PFMEA process step and renders the traceability chain", async () => {
    const study = {
      study_id: "PFMEA-TRACE", name: "Connector Assembly", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 1, parent_digest: null, digest: "b".repeat(64),
      items: [], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null, action_priority_policy_key: null,
      process_steps: [], characteristics: [], control_plan_items: [],
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.includes("/fmea-action-priority-policies")) return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
      if (url.endsWith("/process-steps") && init?.method === "POST") {
        return new Response(JSON.stringify({
          study_id: study.study_id,
          storage_version: 2,
          etag: "c".repeat(64),
          study: { ...study, revision: 2, process_steps: [{ step_id: "STEP-010", sequence: 10, name: "Connector insertion", operation: "Seat connector" }] },
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ study_id: study.study_id, storage_version: 1, etag: "a".repeat(64), study }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/fmea/PFMEA-TRACE"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "공정 단계" }));
    await userEvent.type(screen.getByRole("textbox", { name: "단계명" }), "Connector insertion");
    await userEvent.type(screen.getByRole("textbox", { name: "작업 내용" }), "Seat connector");
    await userEvent.click(screen.getByRole("button", { name: "공정 단계 저장" }));

    expect(await screen.findByText("STEP-010")).toBeInTheDocument();
    const stepCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/process-steps") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((stepCall?.[1] as RequestInit).body))).toMatchObject({ expected_storage_version: 1, step_id: "STEP-010", sequence: 10, name: "Connector insertion" });
  });

  it("links a stored SPC Run to a Control Plan item and shows the reference", async () => {
    const control = {
      control_id: "CP-001", phase: "production", characteristic_id: "CHAR-001", failure_item_ids: [],
      measurement_method: "Caliper", sample_size: 5, frequency: "Each lot", control_method: "I-MR",
      reaction_plan: "Stop line", reaction_owner: "quality.engineer", analysis_evidence: [],
    };
    const study = {
      study_id: "PFMEA-EVIDENCE", name: "Connector Assembly", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 3, parent_digest: null, digest: "b".repeat(64),
      items: [], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null, action_priority_policy_key: null,
      process_steps: [{ step_id: "STEP-001", sequence: 1, name: "Assembly", operation: "Seat connector" }],
      characteristics: [{ characteristic_id: "CHAR-001", process_step_id: "STEP-001", name: "Depth", specification: "10 ± 1", characteristic_type: "process", special_classification: null }],
      control_plan_items: [control],
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.includes("/fmea-action-priority-policies")) return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
      if (url.endsWith("/control-plan-items/CP-001/analysis-evidence") && init?.method === "POST") {
        return new Response(JSON.stringify({ study_id: study.study_id, storage_version: 4, etag: "c".repeat(64), study: { ...study, revision: 4, control_plan_items: [{ ...control, analysis_evidence: [{ run_id: "RUN-SPC-001", analysis_type: "spc.imr", run_etag: "d".repeat(64), input_digest: "e".repeat(64) }] }] } }), { status: 200 });
      }
      return new Response(JSON.stringify({ study_id: study.study_id, storage_version: 3, etag: "a".repeat(64), study }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/fmea/PFMEA-EVIDENCE"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "SPC/MSA 결과 연결" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Control Plan 항목" }), "CP-001");
    await userEvent.type(screen.getByRole("textbox", { name: "저장된 SPC/MSA Run ID" }), "RUN-SPC-001");
    await userEvent.click(screen.getByRole("button", { name: "실행 결과 연결" }));

    expect(await screen.findByText(/실행 RUN-SPC-001/)).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/control-plan-items/CP-001/analysis-evidence") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({ expected_storage_version: 3, run_id: "RUN-SPC-001", actor: "quality.engineer" });
  });

  it("adds and completes an FMEA action with revised risk ratings", async () => {
    const item = {
      item_id: "FA-001", structure_element: "Connector", function: "Maintain contact", requirement: "Resistance", failure_mode: "Incomplete insertion", effect: "Open circuit", cause: "Fixture drift", prevention_control: "Checklist", detection_control: "Continuity test",
      initial_ratings: { severity: 8, occurrence: 4, detection: 5, rpn: 160 }, current_ratings: { severity: 8, occurrence: 4, detection: 5, rpn: 160 }, action_priority: null, action_priority_reason: "policy_not_supplied",
    };
    const baseStudy = { study_id: "PFMEA-001", name: "Connector Assembly", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 2, parent_digest: "a", digest: "b".repeat(64), items: [item], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null };
    const openAction = { action_id: "ACT-001", item_id: "FA-001", description: "Add fixture sensor", owner: "process.engineer", due_date: "2026-11-30", status: "open", result: null, evidence_refs: [] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/recommended-actions") && init?.method === "POST") return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 3, etag: "c".repeat(64), study: { ...baseStudy, revision: 3, actions: [openAction] } }), { status: 200 });
      if (url.endsWith("/recommended-actions/ACT-001/complete") && init?.method === "POST") return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 4, etag: "d".repeat(64), study: { ...baseStudy, revision: 4, items: [{ ...item, current_ratings: { severity: 8, occurrence: 2, detection: 2, rpn: 32 } }], actions: [{ ...openAction, status: "complete", result: "Validated", evidence_refs: ["VAL-014"] }] } }), { status: 200 });
      return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 2, etag: "a".repeat(64), study: baseStudy }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/fmea/PFMEA-001"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "권고조치 추가" }));
    await userEvent.type(screen.getByRole("textbox", { name: "권고조치" }), "Add fixture sensor");
    await userEvent.type(screen.getByRole("textbox", { name: "담당자" }), "process.engineer");
    await userEvent.type(screen.getByLabelText("완료 예정일"), "2026-11-30");
    await userEvent.click(screen.getByRole("button", { name: "권고조치 저장" }));
    expect(await screen.findByText(/ACT-001 · Add fixture sensor/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "완료 및 재평가" }));
    await userEvent.type(screen.getByRole("textbox", { name: "실행 결과" }), "Validated");
    await userEvent.type(screen.getByRole("textbox", { name: /증거 참조/ }), "VAL-014");
    const occurrence = screen.getByRole("spinbutton", { name: "재평가 O" });
    const detection = screen.getByRole("spinbutton", { name: "재평가 D" });
    await userEvent.clear(occurrence); await userEvent.type(occurrence, "2");
    await userEvent.clear(detection); await userEvent.type(detection, "2");
    await userEvent.click(screen.getByRole("button", { name: "완료 저장" }));
    expect(await screen.findByText("완료")).toBeInTheDocument();
    expect(await screen.findByText(/결과:/)).toBeInTheDocument();

    const completeCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/recommended-actions/ACT-001/complete"));
    expect(JSON.parse(String((completeCall?.[1] as RequestInit).body))).toMatchObject({ expected_storage_version: 3, evidence_refs: ["VAL-014"], revised_ratings: { severity: 8, occurrence: 2, detection: 2 } });
  });

  it("approves an in-review FMEA revision", async () => {
    const study = { study_id: "PFMEA-001", name: "Connector Assembly", study_type: "process", standard_version: "customer-standard-2026", status: "in_review", revision: 5, parent_digest: "a", digest: "b".repeat(64), items: [], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 6, etag: "c".repeat(64), study: { ...study, status: "approved", revision: 6 } }), { status: 200 });
      return new Response(JSON.stringify({ study_id: "PFMEA-001", storage_version: 5, etag: "a".repeat(64), study }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/fmea/PFMEA-001"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "승인 서명" }));
    await userEvent.type(screen.getByRole("textbox", { name: "승인자 ID" }), "quality.approver");
    await userEvent.type(screen.getByLabelText("비밀번호"), "correct horse battery staple");
    await userEvent.click(screen.getByRole("button", { name: "재인증 후 승인" }));
    expect(await screen.findByText("승인됨")).toBeInTheDocument();
    const approveCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/approve") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((approveCall?.[1] as RequestInit).body))).toEqual({ expected_storage_version: 5, user_id: "quality.approver", password: "correct horse battery staple", meaning: "approval" });
  });

  it("shows the report for the current FMEA revision", async () => {
    const digest = "b".repeat(64);
    const study = { study_id: "PFMEA-REPORT", name: "Report Study", study_type: "process", standard_version: "customer-standard-2026", status: "draft", revision: 1, parent_digest: null, digest, items: [], actions: [], audit_events: [], action_priority_policy_id: null, action_priority_policy_digest: null, process_steps: [], characteristics: [], control_plan_items: [] };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/report")) return new Response(JSON.stringify({ report_type: "statpro.fmea.study_review.v1", study_id: study.study_id, study_name: study.name, study_type: "process", standard_version: study.standard_version, revision: 1, snapshot_digest: digest, status: "draft", action_priority_policy: { policy_id: null, policy_digest: null }, seven_step_progress: [], rows: [], approval_record: null, audit_events: [], analysis_evidence_checks: [{ control_id: "CP-001", run_id: "RUN-SPC-001", status: "mismatch" }], limitations: ["Actor names are self-reported workflow fields."] }), { status: 200 });
      if (url.includes("/fmea-action-priority-policies")) return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
      return new Response(JSON.stringify({ study_id: study.study_id, storage_version: 1, etag: "a".repeat(64), study }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/fmea/PFMEA-REPORT"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "현재 revision 보기" }));
    expect(screen.getByRole("link", { name: "HTML 보고서" })).toHaveAttribute("href", "/api/v1/fmea-studies/PFMEA-REPORT/report.html");
    expect(screen.getByRole("button", { name: "PDF 보고서" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "Excel 보고서" })).toHaveAttribute("href", "/api/v1/fmea-studies/PFMEA-REPORT/report.xlsx");
    expect(await screen.findByText("보고할 고장 분석 항목이 없습니다.")).toBeInTheDocument();
    expect(screen.getByText("승인 기록 없음")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "보고서 조회 시 SPC/MSA Run 식별값 재검증" })).toBeInTheDocument();
    expect(screen.getByText("내용 불일치")).toBeInTheDocument();
    expect(screen.getByText("연결된 SPC/MSA Run 중 재검증되지 않은 결과가 있습니다.").closest('[role="alert"]')).toBeInTheDocument();
    expect(screen.getByText("Actor names are self-reported workflow fields.")).toBeInTheDocument();
  });

  it("guides a PDF report user to the HTML fallback when the local renderer is unavailable", async () => {
    const result = { analysis_type: "msa.example", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {} };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/msa-report.pdf")) return new Response(JSON.stringify({ ok: false, error: { code: "pdf_renderer_unavailable", message: "A local Edge or Chrome PDF renderer is required." } }), { status: 422 });
      return new Response(JSON.stringify({ run_id: "msa-pdf-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/msa-pdf-001"]}><App /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "PDF 보고서" }));
    expect((await screen.findByText(/HTML 보고서를 내려받은 뒤 브라우저의 인쇄 기능에서 PDF로 저장하세요\./)).closest('[role="alert"]')).toBeInTheDocument();
  });

  it("validates the DOE response count before creating an analysis run", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/doe/full-factorial"]}><App /></MemoryRouter>);
    const responses = await screen.findByRole("textbox", { name: /^응답값/ });
    await userEvent.clear(responses);
    await userEvent.type(responses, "10 11 12");
    await userEvent.click(screen.getByRole("button", { name: "DOE 분석 실행" }));

    expect(await screen.findByText(/응답값 16개가 필요합니다/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(false);
    expect(responses).toHaveFocus();
  });

  it("submits DOE prediction settings and a bounded optimization goal", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/full-factorial"]}><App /></MemoryRouter>);

    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "블록 수" }), "2");
    await userEvent.click(await screen.findByRole("button", { name: "DOE 분석 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.prediction_points).toEqual([{ 온도: 200, 압력: 65, 시간: 30 }]);
    expect(body.optimization_goal).toBe("maximize");
    expect(body.blocks).toBe(2);
  });

  it("renders DOE effects, ANOVA, and residual diagnostics", async () => {
    const result = {
      analysis_type: "doe.full_factorial_2level_analysis", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {},
      diagnostics: { response_name: "Strength", r_squared: 0.94366, adjusted_r_squared: 0.90141, residual_standard_deviation: 1.4142, block_count: 2, blocked_resolution_label: "III" },
      tables: {
        coefficients: [
          { term: "Constant", order: 0, coefficient: 14.5, effect: null, sum_of_squares: null, f_value: null, p_value: null },
          { term: "A", order: 1, coefficient: 3.5, effect: 7, sum_of_squares: 98, f_value: 49, p_value: 0.002192 },
          { term: "B", order: 1, coefficient: 1.5, effect: 3, sum_of_squares: 18, f_value: 9, p_value: 0.03994 },
          { term: "A:B", order: 2, coefficient: 1.5, effect: 3, sum_of_squares: 18, f_value: 9, p_value: 0.03994 },
        ],
        anova: [{ source: "Model", degrees_of_freedom: 3, sum_of_squares: 134, mean_square: 44.6667, f_value: 22.3333, p_value: 0.0059 }],
        block_generators: [{ contrast: "Blk1", terms: ["A", "B"], expression: "Blk1=A*B" }],
        block_aliases: [{ contrast: "Blk1", generator_terms: "A*B", treatment_alias_set: ["A*B"] }],
        block_effects: [{ contrast: "Blk1", coefficient: 2, effect: 4, generator_terms: "A*B", treatment_alias_set: ["A*B"] }],
        confounded_terms: [{ term: "A:B", reason: "confounded_with_block" }],
        residuals: [{ run_order: 1, standard_order: 1, point_type: "factorial", block: 1, observed: 10, fitted: 11, residual: -1, scaled_residual: -0.7071 }],
        predictions: [{ point: 1, actual: { A: 0.75, B: 15 }, coded: { A: 0.5, B: 0 }, predicted_response: 16.25 }],
        optimization: [{ goal: "maximize", standard_order: 4, actual: { A: 1, B: 20 }, coded: { A: 1, B: 1 }, predicted_response: 21, candidate_count: 4 }],
      },
      plots: {},
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "효과 크기" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "HTML 보고서" })).toHaveAttribute("href", "/api/v1/analysis-runs/doe-001/report.html");
    expect(screen.getByRole("link", { name: "Excel 보고서" })).toHaveAttribute("href", "/api/v1/analysis-runs/doe-001/report.xlsx");
    expect(screen.getByRole("link", { name: "그래프·Excel·CSV·JSON 묶음" })).toHaveAttribute("href", "/api/v1/analysis-runs/doe-001/export");
    expect(screen.getByRole("combobox", { name: "DOE 보고서 양식" })).toHaveValue("standard");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "DOE 보고서 양식" }), "customer_review");
    expect(screen.getByRole("link", { name: "HTML 보고서" })).toHaveAttribute("href", "/api/v1/analysis-runs/doe-001/report.html?template_id=customer_review");
    expect(screen.getByRole("link", { name: "Excel 보고서" })).toHaveAttribute("href", "/api/v1/analysis-runs/doe-001/report.xlsx?template_id=customer_review");
    expect(screen.getByRole("link", { name: "그래프·Excel·CSV·JSON 묶음" })).toHaveAttribute("href", "/api/v1/analysis-runs/doe-001/export?template_id=customer_review");
    expect(screen.getByRole("img", { name: /가장 큰 절대 효과는 A/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ANOVA" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "적합값과 잔차" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "블록 효과와 처리효과 교락" })).toBeInTheDocument();
    expect(screen.getByText(/처리 모형에서 제외된 블록 교락 항: A:B/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "조건별 예측" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "최적 설정" })).toBeInTheDocument();
    expect(screen.getAllByText("A:B").length).toBeGreaterThan(0);
  });

  it("shows only the supported native report formats for an MSA run", async () => {
    const result = {
      analysis_type: "msa.example", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, diagnostics: {}, tables: {}, plots: {},
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "msa-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/msa-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "분석 결과 요약" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "HTML 보고서" })).toHaveAttribute("href", "/api/v1/analysis-runs/msa-001/msa-report.html");
    expect(screen.getByRole("button", { name: "PDF 보고서" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "Excel 보고서" })).toHaveAttribute("href", "/api/v1/analysis-runs/msa-001/msa-report.xlsx");
    expect(screen.queryByRole("link", { name: "그래프·Excel·CSV·JSON 묶음" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "DOE 보고서 양식" })).not.toBeInTheDocument();
  });

  it("submits a regular fractional factorial generator", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/fractional-factorial"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "일부요인배치 생성" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-fractional-factorial") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.generators).toEqual([{ factor: "D", terms: ["A", "B", "C"] }]);
    expect(body.factors).toHaveLength(4);
    expect(body.foldover).toBe(false);
  });

  it("submits automatic minimum-aberration fractional selection", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/fractional-factorial"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("radio", { name: "자동 선택 · 최소 이상률" }));
    expect(screen.getByRole("combobox", { name: "Foldover 방식" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "일부요인배치 생성" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-fractional-factorial-auto") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body).toMatchObject({ runs: 8, minimum_resolution: 3, foldover: false });
    expect(body.block_generators).toEqual([]);
    expect(body.generators).toBeUndefined();
  });

  it("submits fractional block generators with a single-factor foldover", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/fractional-factorial"]}><App /></MemoryRouter>);

    await userEvent.type(await screen.findByRole("textbox", { name: "블록 생성식 (선택, 줄마다 하나)" }), "A B");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Foldover 방식" }), "factor");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "반전 요인" }), "D");
    await userEvent.click(screen.getByRole("button", { name: "일부요인배치 생성" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-fractional-factorial") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.block_generators).toEqual([["A", "B"]]);
    expect(body.foldover).toBe(false);
    expect(body.foldover_factor).toBe("D");
  });

  it("submits fractional responses for main-effect analysis", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/fractional-factorial"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("checkbox", { name: "응답을 함께 분석" }));
    await userEvent.type(screen.getByRole("textbox", { name: /실행순서 응답/ }), "5 9 11 15 5 9 11 15");
    await userEvent.click(screen.getByRole("button", { name: "일부요인 응답 분석" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-fractional-factorial-analysis") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.responses).toHaveLength(8);
    expect(body).toMatchObject({ response_name: "Response", foldover: false, alpha: 0.05 });
  });

  it("renders fractional defining relation, aliases, and design matrix", async () => {
    const result = {
      analysis_type: "doe.fractional_factorial_2level", engine_version: "0.6.0", input_digest: "d".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { resolution: 4, resolution_label: "IV", fraction: "1/2", design_notation: "2^(4-1)", generator_selection_mode: "automatic", selection_objective: "minimum_aberration_at_requested_runs", candidate_sets_examined: 4, word_length_pattern: { "3": 0, "4": 1 }, block_count: 2, blocked_resolution_label: "III" },
      tables: {
        generators: [{ factor: "D", terms: ["A", "B", "C"], expression: "D=A*B*C" }],
        block_generators: [{ contrast: "Blk1", terms: ["A", "B"], expression: "Blk1=A*B" }],
        block_aliases: [{ contrast: "Blk1", generator_terms: "A*B", treatment_alias_set: ["A*B", "C*D"] }],
        defining_relation: [{ identity: "I", words: ["A*B*C*D"], expression: "I = A*B*C*D" }],
        main_effect_aliases: [{ effect: "A", alias_set: ["A", "B*C*D"] }],
        two_factor_aliases: [{ effect: "A*B", alias_set: ["A*B", "C*D"] }],
        design: [{ run_order: 1, standard_order: 1, replicate: 1, block: 1, coded: { A: -1, B: -1, C: -1, D: -1 }, actual: { A: 0, B: 0, C: 0, D: 0 } }],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-frac-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-frac-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "정의관계" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "블록 생성식과 처리효과 별칭" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "자동 생성자 선택 근거" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "선택된 생성식" })).toBeInTheDocument();
    expect(screen.getByText("I = A*B*C*D")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "주효과 별칭구조" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "실행 설계표" })).toBeInTheDocument();
  });

  it("renders fractional effects with alias interpretation", async () => {
    const effect = { term: "A", coefficient: 2, effect: 4, sum_of_squares: 32, standard_error: 1, standardized_effect: 4, p_value: 0.01, significant: true, alias_set: ["A", "B*C*D"], clear_of_two_factor_interactions: false, absolute_effect: 4, display_value: 4 };
    const result = {
      analysis_type: "doe.fractional_factorial_2level_analysis", engine_version: "0.6.0", input_digest: "f".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: { foldover: false, foldover_factor: "D" },
      diagnostics: { response_name: "Yield", inference_method: "residual_error", pareto_reference_line: 2.4, residual_degrees_of_freedom: 2, r_squared: 0.9, resolution_label: "III", augmented_resolution: 3, foldover_mode: "single_factor", foldover_factor: "D", cleared_main_effects: ["D"], main_effects_clear_of_two_factor_interactions: false },
      tables: { coefficients: [effect], ranked_effects: [effect], residuals: [], defining_relation: [], main_effect_aliases: [] },
      plots: {},
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-frac-analysis", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-frac-analysis"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "부분요인 주효과 Pareto" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /가장 큰 절대 효과는 A/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "별칭 및 확인 범위" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "단일요인 fold 별칭 분리 범위" })).toBeInTheDocument();
    expect(screen.getByText(/선택 요인 D의 부호만 반전했습니다/)).toBeInTheDocument();
  });

  it("submits central composite responses for quadratic analysis", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/central-composite"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("checkbox", { name: "응답을 함께 분석" }));
    await userEvent.type(screen.getByRole("textbox", { name: /실행순서 응답/ }), "4 0 8 20 20 12 4 16 10 10 10 10 10");
    await userEvent.click(screen.getByRole("button", { name: "2차 모형 분석" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-central-composite-analysis") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.responses).toHaveLength(13);
    expect(body).toMatchObject({ design_type: "rotatable", center_points: 5, response_name: "Response" });
  });

  it("submits a Box-Behnken design with automatic center points", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/box-behnken"]}><App /></MemoryRouter>);

    expect(await screen.findByText("예상 실행 수: 15회 · 중심점 3회")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Box–Behnken 설계 생성" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-box-behnken") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.factors).toHaveLength(3);
    expect(body.center_points).toBeUndefined();
    expect(body).toMatchObject({ replicates: 1, randomize: true, seed: 0 });
  });

  it("renders a Box-Behnken design matrix and estimability summary", async () => {
    const result = {
      analysis_type: "doe.box_behnken", engine_version: "0.6.0", input_digest: "b".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { factor_count: 3, edge_block_count: 3, edge_point_count: 12, center_point_count: 3, total_run_count: 15, quadratic_model_estimable: true },
      tables: { design: [{ run_order: 1, standard_order: 1, replicate: 1, block: 1, point_type: "edge_midpoint", coded: { A: -1, B: -1, C: 0 }, actual: { A: 0, B: 0, C: 15 } }] },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-bbd-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-bbd-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Box–Behnken 실행 설계표" })).toBeInTheDocument();
    expect(screen.getByText("추정 가능")).toBeInTheDocument();
    expect(screen.getByText("Edge midpoint")).toBeInTheDocument();
  });

  it("submits Box-Behnken responses for quadratic analysis", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/box-behnken"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("checkbox", { name: "응답을 함께 분석" }));
    await userEvent.type(screen.getByRole("textbox", { name: /실행순서 응답/ }), "58 52 42 56 52 56 60 64 47 41 55 49 50 50 50");
    await userEvent.click(screen.getByRole("button", { name: "2차 모형 분석" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-box-behnken-analysis") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.responses).toHaveLength(15);
    expect(body.center_points).toBeUndefined();
    expect(body).toMatchObject({ response_name: "Response", alpha: 0.05 });
  });

  it("submits Box-Behnken responses for stationary-point surface exploration", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/box-behnken"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("checkbox", { name: "응답을 함께 분석" }));
    await userEvent.type(screen.getByRole("textbox", { name: /실행순서 응답/ }), "58 52 42 56 52 56 60 64 47 41 55 49 50 50 50");
    await userEvent.click(screen.getByRole("checkbox", { name: "정상점과 2요인 응답표면 격자 탐색" }));
    const gridSize = screen.getByRole("spinbutton", { name: "격자 크기" });
    await userEvent.clear(gridSize);
    await userEvent.type(gridSize, "11");
    await userEvent.click(screen.getByRole("button", { name: "응답표면 탐색" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-box-behnken-surface") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.responses).toHaveLength(15);
    expect(body.center_points).toBeUndefined();
    expect(body).toMatchObject({ plot_factors: ["A", "B"], hold_values: {}, grid_size: 11, contour_levels: 7 });
  });

  it("renders Box-Behnken quadratic coefficients and ANOVA", async () => {
    const result = {
      analysis_type: "doe.box_behnken_analysis", engine_version: "0.6.0", input_digest: "d".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { response_name: "Yield", alpha: 0.05, r_squared: 0.99, adjusted_r_squared: 0.98, residual_degrees_of_freedom: 5, lack_of_fit_degrees_of_freedom: 3 },
      tables: {
        coefficients: [{ term: "A^2", kind: "square", coefficient: 6, standard_error: 0.5, t_value: 12, p_value: 0.001, significant: true }],
        anova: [{ source: "Model", degrees_of_freedom: 9, sum_of_squares: 100, mean_square: 11.1, f_value: 10, p_value: 0.01 }],
        residuals: [{ run_order: 1, observed: 58, fitted: 57.9, residual: 0.1 }],
        design: [],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-bbd-analysis-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-bbd-analysis-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "2차 모형 계수" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Box–Behnken 2차 모형 요약" })).toBeInTheDocument();
    expect(screen.getByText("Edge-midpoint design")).toBeInTheDocument();
  });

  it("submits central composite responses for stationary-point surface exploration", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/central-composite"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("checkbox", { name: "응답을 함께 분석" }));
    await userEvent.type(screen.getByRole("textbox", { name: /실행순서 응답/ }), "8 8 8 8 8 8 8 8 10 10 10 10 10");
    await userEvent.click(screen.getByRole("checkbox", { name: "정상점과 2요인 응답표면 격자 탐색" }));
    const gridSize = screen.getByRole("spinbutton", { name: "격자 크기" });
    await userEvent.clear(gridSize);
    await userEvent.type(gridSize, "11");
    await userEvent.click(screen.getByRole("button", { name: "응답표면 탐색" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-central-composite-surface") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.responses).toHaveLength(13);
    expect(body).toMatchObject({ plot_factors: ["A", "B"], hold_values: {}, grid_size: 11, contour_levels: 7 });
  });

  it("renders central composite quadratic coefficients and ANOVA", async () => {
    const result = {
      analysis_type: "doe.central_composite_analysis", engine_version: "0.6.0", input_digest: "c".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { response_name: "Yield", alpha: 1.4142, rotatable: true, r_squared: 0.95, adjusted_r_squared: 0.9, residual_degrees_of_freedom: 7, lack_of_fit_degrees_of_freedom: 3 },
      tables: {
        coefficients: [{ term: "A^2", kind: "square", coefficient: 5, standard_error: 0.5, t_value: 10, p_value: 0.001, significant: true }],
        anova: [{ source: "Model", degrees_of_freedom: 5, sum_of_squares: 100, mean_square: 20, f_value: 10, p_value: 0.01 }],
        residuals: [{ run_order: 1, observed: 4, fitted: 4.1, residual: -0.1 }],
        design: [],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-ccd-analysis", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-ccd-analysis"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "2차 모형 계수" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "반응표면 분산분석" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "적합값과 잔차" })).toBeInTheDocument();
    expect(screen.getByText("A^2")).toBeInTheDocument();
  });

  it("renders stationary-point classification and accessible surface grid", async () => {
    const result = {
      analysis_type: "doe.central_composite_surface", engine_version: "0.6.0", input_digest: "d".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { response_name: "Yield", plot_factors: ["A", "B"], surface_grid_size: 3, contour_level_count: 1 },
      tables: {
        stationary_point: [{ classification: "maximum", available: true, coded: { A: 0.25, B: -0.5 }, actual: { A: 6.25, B: 5 }, predicted_response: 100, inside_factorial_cube: true }],
        canonical_axes: [{ axis: 1, eigenvalue: -4 }, { axis: 2, eigenvalue: -2 }],
        surface_grid: [{ x_index: 0, y_index: 0, x_coded: -1, y_coded: -1, x_actual: 0, y_actual: 0, predicted_response: 92 }],
        surface_slice_extrema: [{ kind: "minimum", x_index: 0, y_index: 0, x_coded: -1, y_coded: -1, x_actual: 0, y_actual: 0, predicted_response: 92 }, { kind: "maximum", x_index: 1, y_index: 1, x_coded: 0, y_coded: 0, x_actual: 5, y_actual: 10, predicted_response: 100 }],
        surface_contours: [{ level: 96, x1_coded: -1, y1_coded: 0, x2_coded: 1, y2_coded: 0, x1_actual: 0, y1_actual: 10, x2_actual: 10, y2_actual: 10 }],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-surface", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-surface"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "정상점 분석" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Canonical eigenvalues" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "응답표면 격자" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "응답표면 등고선" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /등고선 1개 수준, 선분 1개/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "3D 응답표면 와이어프레임" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /예측 응답의 3D 와이어프레임/ })).toBeInTheDocument();
    expect(screen.getByText("최대점")).toBeInTheDocument();
  });

  it("renders Box-Behnken surface results through the shared surface view", async () => {
    const result = {
      analysis_type: "doe.box_behnken_surface", engine_version: "0.6.0", input_digest: "e".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { response_name: "Yield", plot_factors: ["A", "B"], surface_grid_size: 1, contour_level_count: 0 },
      tables: {
        stationary_point: [{ classification: "maximum", available: true, coded: { A: 0.25, B: -0.5, C: 0.1 }, actual: { A: 6.25, B: 5, C: 16.5 }, predicted_response: 100, inside_factorial_cube: true }],
        canonical_axes: [{ axis: 1, eigenvalue: -4 }, { axis: 2, eigenvalue: -3 }, { axis: 3, eigenvalue: -2 }],
        surface_grid: [{ x_index: 0, y_index: 0, x_coded: 0, y_coded: 0, x_actual: 5, y_actual: 10, predicted_response: 99 }],
        surface_slice_extrema: [{ kind: "minimum", x_index: 0, y_index: 0, x_coded: 0, y_coded: 0, x_actual: 5, y_actual: 10, predicted_response: 99 }, { kind: "maximum", x_index: 0, y_index: 0, x_coded: 0, y_coded: 0, x_actual: 5, y_actual: 10, predicted_response: 99 }],
        surface_contours: [],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-bbd-surface", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-bbd-surface"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "정상점 분석" })).toBeInTheDocument();
    expect(screen.getByText("최대점")).toBeInTheDocument();
    expect(screen.getByText("C")).toBeInTheDocument();
  });

  it("submits a Plackett-Burman screening design", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/plackett-burman"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "선별설계 생성" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-plackett-burman") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.factors).toHaveLength(4);
    expect(body.runs).toBeUndefined();
    expect(body).toMatchObject({ replicates: 1, center_points: 0, randomize: true, seed: 0 });
  });

  it("renders Plackett-Burman diagnostics and design matrix", async () => {
    const result = {
      analysis_type: "doe.plackett_burman", engine_version: "0.6.0", input_digest: "e".repeat(64), warnings: ["Confirm selected factors."], assumptions: [], provenance: [], parameters: {}, plots: {},
      diagnostics: { factor_count: 2, base_run_count: 12, total_run_count: 12, unused_factor_columns: 9, resolution_label: "III", balanced: true, pairwise_orthogonal: true, construction: "published-cyclic-seed" },
      tables: { design: [{ run_order: 1, standard_order: 1, replicate: 1, point_type: "factorial", coded: { A: 1, B: 1 }, actual: { A: 10, B: 20 } }] },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-pb-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-pb-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "설계 검증" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "선별 실행 설계표" })).toBeInTheDocument();
    expect(screen.getByText("published-cyclic-seed")).toBeInTheDocument();
    expect(screen.getAllByText("통과")).toHaveLength(2);
  });

  it("submits Plackett-Burman responses for screening analysis", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/plackett-burman"]}><App /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("checkbox", { name: "응답을 함께 분석" }));
    await userEvent.clear(screen.getByRole("textbox", { name: "응답 이름" }));
    await userEvent.type(screen.getByRole("textbox", { name: "응답 이름" }), "Yield");
    await userEvent.type(screen.getByRole("textbox", { name: /응답값/ }), "1,2,3,4,5,6,7,8,9,10,11,12");
    await userEvent.click(screen.getByRole("button", { name: "응답 분석 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-plackett-burman-analysis") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.responses).toHaveLength(12);
    expect(body).toMatchObject({ response_name: "Yield", alpha: 0.05, replicates: 1, center_points: 0 });
  });

  it("renders Plackett-Burman Pareto and confirmation workflow", async () => {
    const result = {
      analysis_type: "doe.plackett_burman_analysis", engine_version: "0.6.0", input_digest: "f".repeat(64), warnings: ["Confirm selected factors."], assumptions: [], provenance: [], parameters: {},
      diagnostics: { response_name: "Yield", inference_method: "lenth_pse", residual_degrees_of_freedom: 0, pareto_reference_line: 1.2, r_squared: 0.95 },
      plots: { pareto: { terms: ["A", "B"], values: [8, 2], scale: "effect", reference_line: 1.2 } },
      tables: {
        coefficients: [
          { term: "A", coefficient: 4, effect: 8, standard_error: null, standardized_effect: null, p_value: null, significant: true },
          { term: "B", coefficient: 1, effect: 2, standard_error: null, standardized_effect: null, p_value: null, significant: false },
        ],
        ranked_effects: [
          { term: "A", coefficient: 4, effect: 8, absolute_effect: 8, display_value: 8, standard_error: null, standardized_effect: null, p_value: null, significant: true },
          { term: "B", coefficient: 1, effect: 2, absolute_effect: 2, display_value: 2, standard_error: null, standardized_effect: null, p_value: null, significant: false },
        ],
        confirmation_candidates: [{ factor: "A", effect: 8, direction_for_increase: "high", suggested_level: 10, opposite_level: 0, selection_method: "lenth_pse" }],
        curvature: [],
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-pb-analysis-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-pb-analysis-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "주효과 Pareto" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "확인실험 후보" })).toBeInTheDocument();
    expect(screen.getByText("Lenth PSE")).toBeInTheDocument();
    expect(screen.getAllByText("확인 후보")).toHaveLength(2);
  });

  it("submits multiple DOE response objectives with target boundaries", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({}), { status: init?.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/analyses/doe/response-optimizer"]}><App /></MemoryRouter>);

    const goals = await screen.findAllByRole("combobox", { name: "목표" });
    await userEvent.selectOptions(goals[0], "target");
    const uppers = screen.getAllByRole("spinbutton", { name: "Upper" });
    await userEvent.type(uppers[0], "20");
    await userEvent.type(screen.getByRole("textbox", { name: "요인 탐색 제약 (선택)" }), "A 0.2 0.6\nB 0.4 0.4");
    await userEvent.click(screen.getByRole("button", { name: "응답 최적화 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/doe-response-optimizer") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body.objectives).toHaveLength(2);
    expect(body.objectives[0]).toMatchObject({ name: "Yield", goal: "target", lower: 0, target: 10 });
    expect(body.factor_constraints).toEqual({ A: { lower: 0.2, upper: 0.6 }, B: { lower: 0.4, upper: 0.4 } });
    expect(body.randomize).toBe(false);
  });

  it("renders DOE composite and individual desirability results", async () => {
    const result = {
      analysis_type: "doe.full_factorial_2level_desirability", engine_version: "0.6.0", input_digest: "c".repeat(64), warnings: [], assumptions: [], provenance: [], parameters: { factor_constraints: { A: { lower: 0.2, upper: 0.6 } } },
      diagnostics: { global_optimum_proven: false },
      tables: {
        solution: [{ solution: 1, actual: { A: 1, B: 0 }, coded: { A: 1, B: -1 }, composite_desirability: 1, candidate_evaluations: 80, search_method: "deterministic_multistart_pattern" }],
        response_desirabilities: [
          { response: "Yield", goal: "maximize", prediction: 10, desirability: 1, lower: 0, target: 10, upper: null, weight: 1, importance: 1 },
          { response: "Cost", goal: "minimize", prediction: 0, desirability: 1, lower: null, target: 0, upper: 10, weight: 1, importance: 1 },
        ],
        models: [],
      },
      plots: {},
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "doe-opt-001", storage_version: 1, etag: "a".repeat(64), result }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/runs/doe-opt-001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "권장 요인 설정" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "적용된 요인 탐색 제약" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "응답별 예측과 만족도" })).toBeInTheDocument();
    expect(screen.getAllByText("복합 desirability")).toHaveLength(2);
    expect(screen.getByText("Yield")).toBeInTheDocument();
  });

  it("renders persisted worksheets with typed shape metadata", async () => {
    const worksheet = { worksheet_id: "ws-001", name: "Process Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 2, columns: [{ name: "value", data_type: "numeric", nullable: true, missing_count: 1, values: [10.5, null] }], transformations: [] };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const payload = String(input).endsWith("/health")
        ? { ok: true, engine_version: "0.6.0", local_only: true }
        : { items: [{ worksheet_id: "ws-001", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }], next_after: null };
      return new Response(JSON.stringify(payload), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "작업표" })).toBeInTheDocument();
    expect(await screen.findByText("Process Measurements")).toBeInTheDocument();
    expect(screen.getByText("ws-001")).toBeInTheDocument();
  });

  it("imports a CSV file and opens its worksheet", async () => {
    const worksheet = { worksheet_id: "ws-new", name: "Incoming Data", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns: [{ name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10.5] }], transformations: [] };
    const stored = { worksheet_id: "ws-new", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify(stored), { status: 201 });
      if (url.includes("/v1/worksheets/ws-new")) return new Response(JSON.stringify(stored), { status: 200 });
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data"]}><App /></MemoryRouter>);
    await userEvent.clear(await screen.findByRole("textbox", { name: "작업표 이름" }));
    await userEvent.type(screen.getByRole("textbox", { name: "작업표 이름" }), "Incoming Data");
    await userEvent.upload(screen.getByLabelText(/데이터 파일/), new File(["value\n10.5\n"], "incoming.csv", { type: "text/csv" }));
    await userEvent.click(screen.getByRole("button", { name: "가져오기" }));

    expect(await screen.findByRole("heading", { name: "Incoming Data" })).toBeInTheDocument();
    const importCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/v1/worksheets/import-csv") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((importCall?.[1] as RequestInit).body));
    expect(body.file_name).toBe("incoming.csv");
    expect(atob(body.content_base64)).toBe("value\n10.5\n");
  });

  it("routes an XLSX file to the values-only XLSX import contract", async () => {
    const worksheet = { worksheet_id: "ws-xlsx", name: "Incoming XLSX", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns: [{ name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10.5] }], transformations: [] };
    const stored = { worksheet_id: "ws-xlsx", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify(stored), { status: 201 });
      if (url.includes("/v1/worksheets/ws-xlsx")) return new Response(JSON.stringify(stored), { status: 200 });
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data"]}><App /></MemoryRouter>);
    await userEvent.clear(await screen.findByRole("textbox", { name: "작업표 이름" }));
    await userEvent.type(screen.getByRole("textbox", { name: "작업표 이름" }), "Incoming XLSX");
    await userEvent.upload(screen.getByLabelText(/데이터 파일/), new File(["xlsx-bytes"], "incoming.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    await userEvent.click(screen.getByRole("button", { name: "가져오기" }));

    expect(await screen.findByRole("heading", { name: "Incoming XLSX" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/worksheets/import-xlsx") && (init as RequestInit | undefined)?.method === "POST")).toBe(true);
  });

  it("routes a Parquet file to the flat scalar import contract", async () => {
    const worksheet = { worksheet_id: "ws-parquet", name: "Parquet Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns: [{ name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10.5] }], transformations: [] };
    const stored = { worksheet_id: "ws-parquet", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify(stored), { status: 201 });
      if (url.includes("/v1/worksheets/ws-parquet")) return new Response(JSON.stringify(stored), { status: 200 });
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data"]}><App /></MemoryRouter>);
    await userEvent.clear(await screen.findByRole("textbox", { name: "작업표 이름" }));
    await userEvent.type(screen.getByRole("textbox", { name: "작업표 이름" }), "Parquet Measurements");
    await userEvent.upload(screen.getByLabelText(/데이터 파일/), new File(["parquet-bytes"], "process.parquet", { type: "application/vnd.apache.parquet" }));
    await userEvent.click(screen.getByRole("button", { name: "가져오기" }));

    expect(await screen.findByRole("heading", { name: "Parquet Measurements" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/worksheets/import-parquet") && (init as RequestInit | undefined)?.method === "POST")).toBe(true);
  });

  it("routes a SQLite file and selected table to the read-only import contract", async () => {
    const worksheet = { worksheet_id: "ws-sqlite", name: "SQLite Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns: [{ name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10.5] }], transformations: [] };
    const stored = { worksheet_id: "ws-sqlite", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify(stored), { status: 201 });
      if (url.includes("/v1/worksheets/ws-sqlite")) return new Response(JSON.stringify(stored), { status: 200 });
      return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data"]}><App /></MemoryRouter>);
    await userEvent.clear(await screen.findByRole("textbox", { name: "작업표 이름" }));
    await userEvent.type(screen.getByRole("textbox", { name: "작업표 이름" }), "SQLite Measurements");
    await userEvent.upload(screen.getByLabelText(/데이터 파일/), new File(["sqlite-bytes"], "process.sqlite", { type: "application/vnd.sqlite3" }));
    await userEvent.type(screen.getByRole("textbox", { name: /SQLite 테이블 이름/ }), "measurements");
    await userEvent.click(screen.getByRole("button", { name: "가져오기" }));

    expect(await screen.findByRole("heading", { name: "SQLite Measurements" })).toBeInTheDocument();
    const importCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/v1/worksheets/import-sqlite") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((importCall?.[1] as RequestInit).body));
    expect(body).toMatchObject({ file_name: "process.sqlite", table_name: "measurements" });
  });

  it("edits a worksheet cell as a new revision", async () => {
    const column = { name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10.5] };
    const worksheet = { worksheet_id: "ws-001", name: "Process Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns: [column], transformations: [] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (init?.method === "PATCH") return new Response(JSON.stringify({ worksheet_id: "ws-001", storage_version: 2, etag: "b".repeat(64), worksheet: { ...worksheet, revision: 2, parent_digest: worksheet.digest, columns: [{ ...column, values: [11.25] }] }, dataset: null }), { status: 200 });
      return new Response(JSON.stringify({ worksheet_id: "ws-001", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data/ws-001"]}><App /></MemoryRouter>);
    const trigger = await screen.findByRole("button", { name: /행 1, 열 value, 값 10.5 편집/ });
    await userEvent.click(trigger);
    const editor = screen.getByRole("textbox", { name: /^새 값/ });
    expect(editor).toHaveFocus();
    await userEvent.clear(editor);
    await userEvent.type(editor, "11.25");
    await userEvent.click(screen.getByRole("button", { name: "새 revision으로 저장" }));

    expect(await screen.findByText(/revision 2/)).toBeInTheDocument();
    const patchCall = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === "PATCH");
    const body = JSON.parse(String((patchCall?.[1] as RequestInit).body));
    expect(body).toMatchObject({ expected_storage_version: 1, row_index: 0, column_name: "value", value: "11.25" });
  });

  it("filters missing worksheet values without requiring a filter value", async () => {
    const column = { name: "value", data_type: "numeric", nullable: true, missing_count: 1, values: [10.5, null] };
    const worksheet = { worksheet_id: "ws-filter", name: "Process Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 2, columns: [column], transformations: [] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/filter-rows") && init?.method === "POST") return new Response(JSON.stringify({ worksheet_id: "ws-filter", storage_version: 2, etag: "b".repeat(64), worksheet: { ...worksheet, revision: 2, row_count: 1, columns: [{ ...column, values: [null] }] }, dataset: null }), { status: 200 });
      return new Response(JSON.stringify({ worksheet_id: "ws-filter", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data/ws-filter"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("table", { name: "Process Measurements 데이터, 2행 1열" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "조건" }), "is_missing");
    expect(screen.getByRole("textbox", { name: "필터 값" })).toBeDisabled();
    expect(screen.getByText("이 조건은 값을 입력하지 않습니다.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "필터 revision 저장" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/filter-rows") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/filter-rows") && (init as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ expected_storage_version: 1, column_name: "value", operator: "is_missing" });
  });

  it("saves a source-ordered worksheet column selection as a new revision", async () => {
    const columns = [
      { name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10] },
      { name: "part", data_type: "text", nullable: false, missing_count: 0, values: ["A"] },
    ];
    const worksheet = { worksheet_id: "ws-select", name: "Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns, transformations: [] };
    const selectedWorksheet = { ...worksheet, revision: 2, parent_digest: worksheet.digest, columns: [columns[0]], transformations: [{ operation: "select_columns", column_names: ["value"] }] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/select-columns") && init?.method === "POST") return new Response(JSON.stringify({ worksheet_id: "ws-select", storage_version: 2, etag: "b".repeat(64), worksheet: selectedWorksheet, dataset: null }), { status: 200 });
      return new Response(JSON.stringify({ worksheet_id: "ws-select", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data/ws-select"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Measurements" });
    await userEvent.click(screen.getByRole("checkbox", { name: "part" }));
    await userEvent.click(screen.getByRole("button", { name: "선택 열 revision 저장" }));

    expect(await screen.findByText("새 revision 2이 저장되었습니다.")).toBeInTheDocument();
    const selectionCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/v1/worksheets/ws-select/select-columns") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((selectionCall?.[1] as RequestInit).body));
    expect(body).toMatchObject({ expected_storage_version: 1, column_names: ["value"] });
  });

  it("renames a worksheet column as a new revision", async () => {
    const columns = [{ name: "part", data_type: "text", nullable: false, missing_count: 0, values: ["A"] }];
    const worksheet = { worksheet_id: "ws-rename", name: "Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns, transformations: [] };
    const renamedWorksheet = { ...worksheet, revision: 2, parent_digest: worksheet.digest, columns: [{ ...columns[0], name: "component" }], transformations: [{ operation: "rename_column", column_name: "part", new_column_name: "component" }] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/rename-column") && init?.method === "POST") return new Response(JSON.stringify({ worksheet_id: "ws-rename", storage_version: 2, etag: "b".repeat(64), worksheet: renamedWorksheet, dataset: null }), { status: 200 });
      return new Response(JSON.stringify({ worksheet_id: "ws-rename", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data/ws-rename"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Measurements" });
    await userEvent.type(screen.getByRole("textbox", { name: "새 열 이름" }), "component");
    await userEvent.click(screen.getByRole("button", { name: "열 이름 revision 저장" }));

    expect(await screen.findByText("새 revision 2이 저장되었습니다.")).toBeInTheDocument();
    const renameCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/v1/worksheets/ws-rename/rename-column") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((renameCall?.[1] as RequestInit).body));
    expect(body).toMatchObject({ expected_storage_version: 1, column_name: "part", new_column_name: "component" });
  });

  it("keeps a non-numeric cell edit inside the editor with a Korean message", async () => {
    const worksheet = { worksheet_id: "ws-cell", name: "Cell Edit", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns: [{ name: "value", data_type: "numeric", nullable: true, missing_count: 0, values: [10.5] }], transformations: [] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ worksheet_id: "ws-cell", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/data/ws-cell"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Cell Edit" });
    await userEvent.click(screen.getByRole("button", { name: /10\.5/ }));
    const dialog = screen.getByRole("dialog");
    const input = within(dialog).getByRole("textbox", { name: /새 값/ });
    await userEvent.clear(input);
    await userEvent.type(input, "abc");
    await userEvent.click(within(dialog).getByRole("button", { name: "새 revision으로 저장" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("숫자 열에는 숫자만 입력할 수 있습니다");
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "PATCH" || (init as RequestInit | undefined)?.method === "POST")).toBe(false);
  });

  it("creates a traced left worksheet revision through the inner join form", async () => {
    const columns = [
      { name: "part", data_type: "text", nullable: false, missing_count: 0, values: ["A"] },
      { name: "value", data_type: "numeric", nullable: false, missing_count: 0, values: [10] },
    ];
    const worksheet = { worksheet_id: "ws-left", name: "Measurements", base_dataset_digest: "d".repeat(64), digest: "e".repeat(64), revision: 1, parent_digest: null, row_count: 1, columns, transformations: [] };
    const joinedWorksheet = {
      ...worksheet,
      revision: 2,
      parent_digest: worksheet.digest,
      columns: [...columns, { name: "operator", data_type: "text", nullable: false, missing_count: 0, values: ["Kim"] }],
      transformations: [{ operation: "inner_join_rows", right_worksheet_id: "ws-right", right_worksheet_digest: "f".repeat(64), left_column: "part", right_column: "part", joined_row_count: 1 }],
    };
    const rightWorksheet = { ...worksheet, worksheet_id: "ws-right", name: "Operators", columns: [{ name: "part", data_type: "text", nullable: false, missing_count: 0, values: ["A"] }, { name: "operator", data_type: "text", nullable: false, missing_count: 0, values: ["Kim"] }] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/inner-join") && init?.method === "POST") return new Response(JSON.stringify({ worksheet_id: "ws-left", storage_version: 2, etag: "b".repeat(64), worksheet: joinedWorksheet, dataset: null }), { status: 200 });
      if (url.includes("/v1/worksheets?")) return new Response(JSON.stringify({ items: [{ worksheet_id: "ws-left", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }, { worksheet_id: "ws-right", storage_version: 1, etag: "c".repeat(64), worksheet: rightWorksheet, dataset: null }], next_after: null }), { status: 200 });
      return new Response(JSON.stringify({ worksheet_id: "ws-left", storage_version: 1, etag: "a".repeat(64), worksheet, dataset: null }), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/data/ws-left"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Measurements" });
    expect(await screen.findByRole("option", { name: "Operators · 1행" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Measurements · 1행" })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /^오른쪽 키 열/ }), "part");
    await userEvent.click(screen.getByRole("button", { name: "내부 조인 revision 저장" }));

    expect(await screen.findByText("새 revision 2이 저장되었습니다.")).toBeInTheDocument();
    const joinCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/v1/worksheets/ws-left/inner-join") && (init as RequestInit | undefined)?.method === "POST");
    const body = JSON.parse(String((joinCall?.[1] as RequestInit).body));
    expect(body).toMatchObject({ expected_storage_version: 1, right_worksheet_id: "ws-right", left_column: "part", right_column: "part" });
  });

  it("creates a revisioned Fishbone and projects causes with D3", async () => {
    let stored: StoredFishbone = {
      diagram_id: "fishbone-ui",
      storage_version: 1,
      etag: "fishbone-1",
      diagram: {
        diagram_id: "fishbone-ui",
        title: "조립 스크래치 원인 분석",
        process_name: "조립 1라인",
        problem_statement: "외관 스크래치가 목표를 초과한다.",
        revision: 1,
        parent_digest: null,
        digest: "a".repeat(64),
        categories: ["사람(Man)", "설비(Machine)", "재료(Material)", "방법(Method)", "측정(Measurement)", "환경(Environment)"].map((name, index) => ({ category_id: ["man", "machine", "material", "method", "measurement", "environment"][index], name, causes: [] })),
      },
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      if (url.endsWith("/causes") && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        stored = {
          ...stored,
          storage_version: 2,
          etag: "fishbone-2",
          diagram: {
            ...stored.diagram,
            revision: 2,
            parent_digest: stored.diagram.digest,
            digest: "b".repeat(64),
            categories: stored.diagram.categories.map((category) => category.category_id === body.category_id ? { ...category, causes: [{ cause_id: body.cause_id, text: body.text, evidence_refs: body.evidence_refs, selected_for_verification: body.selected_for_verification }] } : category),
          },
        };
        return new Response(JSON.stringify(stored), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify(stored), { status: 201, headers: { "Content-Type": "application/json" } });
    });

    render(<MemoryRouter initialEntries={["/spc/tools/fishbone"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "특성요인도(Fishbone Diagram) 작업공간" })).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("문서 ID"));
    await userEvent.type(screen.getByLabelText("문서 ID"), "fishbone-ui");
    await userEvent.click(screen.getByRole("button", { name: "6M 작업공간 만들기" }));
    expect(await screen.findByRole("img", { name: "조립 스크래치 원인 분석" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("원인 후보"), "표준 작업 교육 부족");
    await userEvent.type(screen.getByLabelText(/증거 참조/), "run:pareto-01");
    await userEvent.click(screen.getByRole("checkbox", { name: /검증 과제로 선정/ }));
    await userEvent.click(screen.getByRole("button", { name: /원인 후보 추가/ }));
    expect((await screen.findAllByText("표준 작업 교육 부족")).length).toBeGreaterThanOrEqual(1);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/causes"))).toBe(true);
  });

  it("submits one-way ANOVA groups through the published analysis route", async () => {
    const stored = { run_id: "anova-ui", result: { analysis_type: "hypothesis.one_way_anova", diagnostics: { f_statistic: 27, p_value: 0.001, eta_squared: 0.9, reject_equal_means: true }, tables: { group_summary: { rows: [{ group: "조건 A", n: 3, mean: 99 }, { group: "조건 B", n: 3, mean: 102 }, { group: "조건 C", n: 3, mean: 105 }] }, anova: { rows: [] } }, warnings: [], notes: [] } };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify(stored), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/analyses/hypothesis/one-way-anova"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "일원 분산분석 설정" })).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Run ID"));
    await userEvent.type(screen.getByLabelText("Run ID"), "anova-ui");
    await userEvent.click(screen.getByRole("button", { name: "ANOVA 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/one-way-anova") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits pre-specified equivalence margins through the TOST route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "tost-ui", result: { analysis_type: "hypothesis.independent_tost_equivalence", diagnostics: {}, tables: { test: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/analyses/hypothesis/independent-tost-equivalence"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "등가성 검정 (TOST) 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "TOST 등가성 검정 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/independent-tost-equivalence") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits two-sample planning conditions through the power route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify({ run_id: "power-ui", result: { analysis_type: "power.two_sample_mean", diagnostics: { sample_size_per_group: 16, total_sample_size: 32, effect_size: 1 }, tables: { plan: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/analyses/power/two-sample-mean"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "표본크기 계획" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "필요 표본 수 계산" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/power-two-sample-mean") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits two expected defect rates through the proportion power route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "proportion-power-ui", result: { analysis_type: "power.two_sample_proportion", diagnostics: { sample_size_per_group: 76, total_sample_size: 152, absolute_difference: .15 }, tables: { plan: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/power/two-sample-proportion"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "두 비율 표본수 계획" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "필요 검사 수 계산" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/power-two-sample-proportion") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits target and expected defect rates through the one-proportion power route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "one-proportion-power-ui", result: { analysis_type: "power.one_sample_proportion", diagnostics: { required_sample_size: 141, absolute_difference: .07 }, tables: { plan: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/power/one-sample-proportion"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "단일 비율 표본수 계획" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "필요 검사 수 계산" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/power-one-sample-proportion") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits paired-difference conditions through the paired power route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "paired-power-ui", result: { analysis_type: "power.paired_mean", diagnostics: { required_pairs: 8, paired_effect_size: 1 }, tables: { plan: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/power/paired-mean"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "대응 평균 표본수 계획" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "필요 쌍 수 계산" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/power-paired-mean") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits a balanced multi-group design through the ANOVA power route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "anova-power-ui", result: { analysis_type: "power.one_way_anova", diagnostics: { sample_size_per_group: 45, total_sample_size: 180, achieved_power: .804, effect_size: .25 }, tables: { plan: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/power/one-way-anova"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "ANOVA 검정력·표본수 계획" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "필요 표본 수 계산" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/power-one-way-anova") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits a target and measurements through the one-sample t route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "one-sample-ui", result: { analysis_type: "hypothesis.one_sample_t", diagnostics: { difference: 3, p_value: 0.01, confidence_interval_lower: 1, confidence_interval_upper: 5, significant: true }, tables: { test: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/hypothesis/one-sample-t"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "단일 표본 t-검정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "단일 표본 t-검정 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/one-sample-t") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits defect counts through the one-sample proportion route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "proportion-ui", result: { analysis_type: "hypothesis.one_sample_proportion", diagnostics: { observed_proportion: .2, p_value: .01, wilson_lower: .13, wilson_upper: .29, significant: true }, tables: { test: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/hypothesis/one-sample-proportion"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "단일 비율 검정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "비율 검정 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/one-sample-proportion") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits two independent defect counts through the two-proportion route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).endsWith("/health") ? { ok: true, engine_version: "0.6.0", local_only: true } : { run_id: "two-proportion-ui", result: { analysis_type: "hypothesis.two_sample_proportion", diagnostics: { proportion_a: .2, proportion_b: .05, difference: .15, p_value: .002, confidence_interval_lower: .06, confidence_interval_upper: .24, significant: true }, tables: { test: { rows: [] } }, warnings: [], notes: [] } }), { status: 200 }));
    render(<MemoryRouter initialEntries={["/analyses/hypothesis/two-sample-proportion"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "두 비율 비교" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "두 비율 검정 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/two-sample-proportion") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits independent groups through the Kruskal–Wallis route", async () => {
    const stored = { run_id: "kruskal-ui", result: { analysis_type: "hypothesis.kruskal_wallis", diagnostics: {}, tables: { test: { rows: [] }, group_summary: { rows: [] } }, warnings: [], notes: [] } };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify(stored), { status: 200 });
    });
    render(<MemoryRouter initialEntries={["/analyses/hypothesis/kruskal-wallis"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Kruskal–Wallis 검정 설정" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Kruskal–Wallis 실행" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/kruskal-wallis") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });

  it("submits aligned measurements through the paired t-test route", async () => {
    const stored = { run_id: "paired-ui", result: { analysis_type: "hypothesis.paired_t", diagnostics: { difference: -3, standard_error: 0.2, degrees_of_freedom: 3, t_statistic: -15, p_value: 0.001, confidence_interval_lower: -3.6, confidence_interval_upper: -2.4, reject_equal_means: true }, tables: { test: { rows: [] } }, warnings: [], notes: [] } };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("/health")) return new Response(JSON.stringify({ ok: true, engine_version: "0.6.0", local_only: true }), { status: 200 });
      return new Response(JSON.stringify(stored), { status: 200 });
    });

    render(<MemoryRouter initialEntries={["/analyses/hypothesis/paired-t"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "대응표본 t-검정 설정" })).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Run ID"));
    await userEvent.type(screen.getByLabelText("Run ID"), "paired-ui");
    await userEvent.click(screen.getByRole("button", { name: "대응표본 t-검정 실행" }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/analysis-runs/paired-t") && (init as RequestInit | undefined)?.method === "POST")).toBe(true));
  });
});
