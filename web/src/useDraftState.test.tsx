import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useDraftState } from "./useDraftState";

const at = (path: string) => ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;

describe("useDraftState", () => {
  it("brings back the inputs when the page is reached with Back, per route", () => {
    const first = renderHook(() => useDraftState("values", "기본"), { wrapper: at("/analyses/capability") });
    act(() => first.result.current[1]("수정"));
    first.unmount();
    expect(renderHook(() => useDraftState("values", "기본"), { wrapper: at("/analyses/capability") }).result.current[0]).toBe("수정");
    expect(renderHook(() => useDraftState("values", "기본"), { wrapper: at("/analyses/imr") }).result.current[0]).toBe("기본");
  });
});
