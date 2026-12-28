import { expect, test, type Page } from "@playwright/test";

// Target screens: 7-inch Galaxy Tab portrait (600), tablet portrait (820),
// Galaxy Z Fold7 unfolded portrait and landscape (984, 1092), tablet landscape (1180).
const screens = [
  { name: "7인치 태블릿 세로", width: 600, height: 960 },
  { name: "태블릿 세로", width: 820, height: 1180 },
  { name: "폴드7 펼침 세로", width: 984, height: 1092 },
  { name: "폴드7 펼침 가로", width: 1092, height: 984 },
  { name: "태블릿 가로", width: 1180, height: 820 },
];

const pages = ["/home", "/analyses", "/analyses/doe/full-factorial", "/spc"];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("statpro-demo-authenticated", "true");
    localStorage.setItem("statpro-theme", "light");
  });
  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = pathname === "/api/health"
      ? { ok: true, engine_version: "responsive-test", local_only: true }
      : { items: [], next_cursor: null };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
});

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const screen of screens) {
  test.describe(`${screen.name} ${screen.width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
    });

    for (const path of pages) {
      test(`${path} 화면이 가로로 넘치지 않고 차단 안내가 없다`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("#main-content")).toBeVisible();
        await expect(page.getByText("더 넓은 화면이 필요합니다")).toBeHidden();
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
      });
    }

    test("헤더가 한 줄로 유지된다", async ({ page }) => {
      await page.goto("/home");
      const header = page.locator(".app-header");
      await expect(header).toBeVisible();
      const heights = await page.locator(".app-header .favorite-menu-trigger").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
      for (const height of heights) expect(height).toBeLessThanOrEqual(44);
      const overflow = await header.evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });

    if (screen.width < 1200) {
      test("AI Assistant가 아래 시트로 열려 본문 위쪽이 보인다", async ({ page }) => {
        await page.goto("/analyses/doe/full-factorial");
        await page.getByRole("button", { name: "AI Assistant 보이기" }).click();
        const panel = page.getByRole("complementary", { name: "AI Assistant" });
        await expect(panel).toBeVisible();
        await expect.poll(async () => (await panel.boundingBox())?.y ?? 0).toBeGreaterThan(screen.height * 0.3);
        await expect(page.getByRole("heading", { name: "완전요인 DOE 분석" })).toBeInViewport();
      });
    }
  });
}

test("600px 미만에서는 화면 크기 안내를 보여 준다", async ({ page }) => {
  await page.setViewportSize({ width: 560, height: 900 });
  await page.goto("/home");
  await expect(page.getByText("더 넓은 화면이 필요합니다")).toBeVisible();
});
