import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

configure({ asyncUtilTimeout: 5_000 });

afterEach(() => {
  cleanup();
  globalThis.sessionStorage?.removeItem("statpro-copilot-messages");
  // Form drafts survive Back navigation in the app; tests start each case from the defaults.
  for (const key of Object.keys(globalThis.sessionStorage ?? {})) if (key.startsWith("statpro-draft:")) globalThis.sessionStorage.removeItem(key);
});
