import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { PowerSetupPage } from "./PowerSetupPage";
import { TwoSampleProportionPage } from "./TwoSampleProportionPage";

const renderAt = (path: string, page: React.ReactElement) => render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);

describe("setup inputs come back on Back", () => {
  afterEach(() => sessionStorage.clear());

  it("keeps 표본크기 계획 inputs", () => {
    const first = renderAt("/analyses/power", <PowerSetupPage />);
    fireEvent.change(screen.getByLabelText("검출할 평균차"), { target: { value: "2.5" } });
    first.unmount();
    renderAt("/analyses/power", <PowerSetupPage />);
    expect(screen.getByLabelText<HTMLInputElement>("검출할 평균차").value).toBe("2.5");
  });

  it("keeps 두 비율 검정 inputs", () => {
    const first = renderAt("/analyses/two-proportions", <TwoSampleProportionPage />);
    const field = screen.getAllByRole("textbox").find((input) => (input as HTMLInputElement).value === "20") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "33" } });
    first.unmount();
    renderAt("/analyses/two-proportions", <TwoSampleProportionPage />);
    expect(screen.getAllByRole("textbox").some((input) => (input as HTMLInputElement).value === "33")).toBe(true);
  });
});
