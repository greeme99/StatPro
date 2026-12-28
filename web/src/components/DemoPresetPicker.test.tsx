import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoPresetPicker } from "./DemoPresetPicker";

const presets = [{ key: "etch", label: "에칭 재작업" }, { key: "mold", label: "사출 성형" }] as const;
const renderAt = (path: string, onApply = vi.fn()) => render(<MemoryRouter initialEntries={[path]}><DemoPresetPicker presets={presets} onApply={onApply} /></MemoryRouter>);

describe("DemoPresetPicker", () => {
  afterEach(() => sessionStorage.clear());

  it("keeps the chosen case when the page is reached with Back, without applying it again", () => {
    const onApply = vi.fn();
    const first = renderAt("/analyses/doe/full-factorial", onApply);
    fireEvent.change(screen.getByLabelText("플레이북 데모 사례"), { target: { value: "mold" } });
    expect(onApply).toHaveBeenCalledWith(presets[1]);
    first.unmount();

    const again = vi.fn();
    renderAt("/analyses/doe/full-factorial", again);
    expect(screen.getByLabelText<HTMLSelectElement>("플레이북 데모 사례").value).toBe("mold");
    expect(again).not.toHaveBeenCalled();
  });

  it("starts at 사례 선택 on another setup page", () => {
    sessionStorage.setItem("statpro-draft:/analyses/doe/full-factorial:demo-preset", JSON.stringify("mold"));
    renderAt("/analyses/doe/fractional");
    expect(screen.getByLabelText<HTMLSelectElement>("플레이북 데모 사례").value).toBe("");
  });
});
