import { describe, expect, it } from "vitest";
import { koreanMessage } from "./engineMessages";

describe("koreanMessage", () => {
  it("translates known engine warnings and keeps unknown text", () => {
    expect(koreanMessage("Runs are not randomized; time-related nuisance factors may be confounded with factor effects.")).toContain("무작위화");
    expect(koreanMessage("Negative operator variance estimate was truncated to zero.")).toBe("operator 분산 추정값이 음수라 0으로 처리했습니다.");
    expect(koreanMessage("Something new from the engine.")).toBe("Something new from the engine.");
  });
});
