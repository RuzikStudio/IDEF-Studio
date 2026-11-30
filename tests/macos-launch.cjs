const { _electron, expect } = require("@playwright/test");

(async () => {
  const app = await _electron.launch({ executablePath: process.argv[2], args: ["--test"], timeout: 30000 });
  try {
    const page = await app.firstWindow({ timeout: 30000 });
    await expect(page.getByTestId("diagram")).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Открыть учебный пример", exact: true }).click();
    await page.getByLabel("Нотация", { exact: true }).selectOption("ERD");
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page.locator("[data-erd-table]")).toHaveCount(3);
    await expect(page.locator('[data-erd-end="target"]').first()).toHaveText("∞");
    console.log("Installed macOS application launched and rendered the ERD example");
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
