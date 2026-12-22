import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import appSource from "./App.tsx?raw";
import { AUTH_SESSION_KEY } from "./auth";
import { demoWorksheets, findDemoWorksheet } from "./demoData";
import { manualSections } from "./manual";
import { playbooks } from "./playbooks";

const routePatterns = [...appSource.matchAll(/<Route path="([^"]+)"/g)].map(([, path]) => path).filter((path) => path !== "*");

function hasRoute(to: string) {
  const path = to.split(/[?#]/)[0];
  return routePatterns.some((pattern) => new RegExp(`^${pattern.replace(/:[^/]+/g, "[^/]+")}$`).test(path));
}

beforeEach(() => {
  sessionStorage.setItem(AUTH_SESSION_KEY, "true");
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("playbook registry", () => {
  it("links every menu step and screen to an existing route and every dataset to a demo worksheet", () => {
    for (const playbook of playbooks) {
      const ids = playbook.chapters.flatMap((chapter) => chapter.scenarios.map((scenario) => scenario.id));
      expect(new Set(ids).size).toBe(ids.length);
      for (const scenario of playbook.chapters.flatMap((chapter) => chapter.scenarios)) {
        expect(scenario.screens.length).toBeGreaterThan(0);
        for (const screenLink of scenario.screens) {
          expect(hasRoute(screenLink.to), `${scenario.id} → ${screenLink.to}`).toBe(true);
          for (const step of screenLink.path) if (step.to) expect(hasRoute(step.to), `${scenario.id} 경로 ${step.label}`).toBe(true);
        }
        for (const key of scenario.datasets) expect(findDemoWorksheet(key), `${scenario.id} 데이터 ${key}`).toBeDefined();
      }
    }
  });

  it("offers seventeen demo worksheets", () => {
    expect(demoWorksheets).toHaveLength(17);
  });

  it("lists Playbook-01 and Playbook-02 with their own scenario ids", () => {
    expect(playbooks.map((playbook) => playbook.code)).toEqual(["Playbook-01", "Playbook-02"]);
    const ids = playbooks.flatMap((playbook) => playbook.chapters.flatMap((chapter) => chapter.scenarios.map((scenario) => scenario.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("user manual registry", () => {
  it("links every topic to an existing screen with usage, terms and knowledge", () => {
    const ids = manualSections.flatMap((section) => section.topics.map((topic) => topic.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const topic of manualSections.flatMap((section) => section.topics)) {
      expect(hasRoute(topic.to), topic.to).toBe(true);
      expect(topic.howTo.length).toBeGreaterThan(0);
      expect(topic.terms.length).toBeGreaterThan(0);
      expect(topic.knowledge.length).toBeGreaterThan(0);
    }
  });
});

describe("guide menus and pages", () => {
  it("shows the playbook and manual as separate header menus", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /플레이북/ }));
    const playbookMenu = screen.getByRole("region", { name: "플레이북" });
    expect(within(playbookMenu).getByRole("link", { name: /Playbook-01 · 현장 품질개선 플레이북/ })).toHaveAttribute("href", "/playbooks/playbook-01");
    expect(within(playbookMenu).getByRole("link", { name: /측정\(Measure\)/ })).toHaveAttribute("href", "/playbooks/playbook-01#chapter-measure");
    expect(within(playbookMenu).getByRole("link", { name: /Playbook-02 · 현장 기초통계 활용 플레이북/ })).toHaveAttribute("href", "/playbooks/playbook-02");
    await user.click(screen.getByRole("button", { name: /사용설명서/ }));
    const manualMenu = screen.getByRole("region", { name: "사용설명서" });
    expect(within(manualMenu).getByRole("link", { name: /관리도\(SPC\)/ })).toHaveAttribute("href", "/manual#section-spc");
    expect(screen.queryByRole("region", { name: "플레이북" })).not.toBeInTheDocument();
  });

  it("opens the function screen from a scenario's menu path", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/playbooks/playbook-01"]}><App /></MemoryRouter>);
    const scenario = await screen.findByRole("article", { name: "개별값 관리도(I-MR)로 추세 잡기" });
    expect(within(scenario).getByRole("link", { name: "관리도" })).toHaveAttribute("href", "/spc/control-charts");
    expect(within(scenario).getByRole("table")).toBeInTheDocument();
    await user.click(within(scenario).getByRole("link", { name: /I-MR 관리도 열기/ }));
    expect(await screen.findByRole("heading", { level: 1, name: /I-MR/ })).toBeInTheDocument();
  });

  it("prefills the Pareto chart with the playbook test data", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/playbooks/playbook-01"]}><App /></MemoryRouter>);
    const scenario = await screen.findByRole("article", { name: "파레토로 공략할 불량 고르기" });
    await user.click(within(scenario).getByRole("link", { name: /파레토 차트 열기/ }));
    expect(await screen.findByDisplayValue("치수 불량")).toBeInTheDocument();
    expect(screen.getByDisplayValue("48")).toBeInTheDocument();
  });

  it("imports a scenario's test data as a worksheet and opens it", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/v1/worksheets?limit")) {
        expect(Number(new URL(url, "http://local").searchParams.get("limit"))).toBeLessThanOrEqual(100);
        return new Response(JSON.stringify({ items: [], next_after: null }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.endsWith("/v1/worksheets/import-csv") && init?.method === "POST") return new Response(JSON.stringify({ worksheet_id: "ws-imr" }), { status: 201, headers: { "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ detail: "not mocked" }), { status: 404, headers: { "Content-Type": "application/json" } });
    });
    render(<MemoryRouter initialEntries={["/playbooks/playbook-01"]}><App /></MemoryRouter>);
    const scenario = await screen.findByRole("article", { name: "개별값 관리도(I-MR)로 추세 잡기" });
    await user.click(within(scenario).getByRole("button", { name: "[데모] I-MR 개별 측정 작업표로 열기" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/v1/worksheets/import-csv"))).toBe(true));
    const post = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/v1/worksheets/import-csv"));
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({ worksheet_name: "[데모] I-MR 개별 측정" });
  });

  it("shows usage, terms and statistical knowledge on a manual topic", async () => {
    render(<MemoryRouter initialEntries={["/manual/capability"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { level: 1, name: "공정능력 분석" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "사용법" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "용어 설명" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "통계 지식" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /공정능력 분석 화면 열기/ })).toHaveAttribute("href", "/analyses/capability");
  });

  it("opens a Playbook-02 scenario screen with its inspection test data", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/playbooks/playbook-02"]}><App /></MemoryRouter>);
    const scenario = await screen.findByRole("article", { name: "협력사 로트의 불량률이 계약 기준을 넘는지 판단하기" });
    expect(within(scenario).getByRole("table", { name: /공급사 입고 검사 판정/ })).toBeInTheDocument();
    await user.click(within(scenario).getByRole("link", { name: /단일 비율 검정 열기/ }));
    expect(await screen.findByDisplayValue("20")).toBeInTheDocument();
  });
});
