const { _electron, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");

(async () => {
  const root = path.resolve(__dirname, "..");
  const out = path.join(root, "test-results");
  await fs.mkdir(out, { recursive: true });
  const run = await fs.mkdtemp(path.join(out, "erd-run-"));
  const app = await _electron.launch(
    process.argv[2]
      ? { executablePath: path.resolve(process.argv[2]), args: ["--test"] }
      : { args: [root, "--test"] },
  );
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const enterErd = async (button) => {
      await page.getByRole("button", { name: button, exact: true }).click();
      await page.getByLabel("Нотация", { exact: true }).selectOption("ERD");
      await page
        .getByRole("button", { name: "Продолжить", exact: true })
        .click();
    };
    await enterErd("Новый проект");
    const tables = page.locator("[data-erd-table]");
    await expect(tables).toHaveCount(0);
    const addTable = page.getByRole("button", { name: "Таблица", exact: true });
    await addTable.click();
    await addTable.click();
    await expect(tables).toHaveCount(2);
    await page
      .getByRole("button", { name: "Добавить столбец", exact: true })
      .click();
    const panel = page.locator(".erd-column-form:visible");
    await panel.getByLabel("Имя столбца").fill("reader_id");
    await panel.getByLabel("Тип данных").fill("INTEGER");
    await panel.getByLabel("Разрешить NULL").uncheck();
    const fk = panel.getByLabel("Внешний ключ (FK)");
    const ref = await fk
      .locator('optgroup[label="Таблица 1"] option')
      .first()
      .getAttribute("value");
    await fk.selectOption(ref);
    await expect(tables.nth(1)).toContainText(/FK\s+reader_id/);
    await page.getByRole("button", { name: "Связь", exact: true }).click();
    await page
      .getByRole("button", { name: "Таблица 1", exact: true })
      .press("Enter");
    await page
      .getByRole("button", { name: "Таблица 2", exact: true })
      .press("Enter");
    await page
      .getByLabel("Кардинальность первой таблицы")
      .selectOption("zeroOrOne");
    await page
      .getByLabel("Кардинальность второй таблицы")
      .selectOption("oneOrMore");
    await expect(page.locator('[data-erd-end="source"]')).toHaveAttribute(
      "data-cardinality",
      "zeroOrOne",
    );
    await expect(page.locator('[data-erd-end="target"]')).toHaveAttribute(
      "data-cardinality",
      "oneOrMore",
    );
    await expect(page.locator('[data-erd-end="source"]')).toHaveText("1");
    await expect(page.locator('[data-erd-end="target"]')).toHaveText("∞");
    const dest = path.join(run, "erd-ui.idef.json");
    const mockSave = async (file) =>
      app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      }, file);
    await mockSave(dest);
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect.poll(async () => (await fs.stat(dest).catch(() => null))?.size ?? 0, { timeout: 12000 }).toBeGreaterThan(0);
    const saved = JSON.parse(await fs.readFile(dest, "utf8"));
    const d = saved.diagrams[saved.rootId];
    if (
      saved.notation !== "ERD" ||
      d.nodes[1].columns[1].reference.tableId !== d.nodes[0].id
    )
      throw Error("ERD save lost data.");
    const svgFile = path.join(run, "erd-ui.svg");
    await mockSave(svgFile);
    await page.getByRole("button", { name: "Экспорт", exact: true }).click();
    await page.getByRole("button", { name: "SVG · векторная схема" }).click();
    await expect.poll(async () => (await fs.stat(svgFile).catch(() => null))?.size ?? 0, { timeout: 12000 }).toBeGreaterThan(0);
    const svg = await fs.readFile(svgFile, "utf8");
    if (
      !svg.includes('data-cardinality="zeroOrOne"') ||
      !svg.includes("reader_id")
    )
      throw Error("ERD export lost shapes.");
    const pdfFile = path.join(run, "erd-ui.pdf");
    await mockSave(pdfFile);
    await page.getByRole("button", { name: "Экспорт", exact: true }).click();
    await page.getByRole("button", { name: "PDF · текущая диаграмма" }).click();
    await expect.poll(async () => (await fs.readFile(pdfFile).catch(() => null))?.subarray(0, 5).toString() ?? "", { timeout: 12000 }).toBe("%PDF-");
    await enterErd("Открыть учебный пример");
    await expect(tables).toHaveCount(3);
    await expect(
      page.getByRole("heading", { name: "Библиотека", exact: true }),
    ).toBeVisible();
    const overlap = await page
      .locator("[data-testid=diagram]")
      .evaluate((diagram) => {
        const boxes = (selector) =>
          [...diagram.querySelectorAll(selector)].map((el) =>
            el.getBoundingClientRect(),
          );
        return boxes("[data-erd-end]").some((mark) =>
          boxes("[data-arrow-label] text").some(
            (label) =>
              mark.left < label.right &&
              mark.right > label.left &&
              mark.top < label.bottom &&
              mark.bottom > label.top,
          ),
        );
      });
    expect(overlap).toBe(false);
    await page.screenshot({ path: path.join(out, "erd-library.png") });
    await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0];
      if (w.isMaximized()) w.unmaximize();
      w.setSize(1050, 720);
    });
    await page.locator(".theme-button").click();
    await page.getByRole("button", { name: "Читатели", exact: true }).click();
    await page.getByRole("button", { name: /reader_id.*PK/ }).click();
    const props = page.locator(".properties");
    await expect
      .poll(() => props.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThan(2);
    await page.screenshot({ path: path.join(out, "erd-properties-dark.png") });

    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, dest);
    await page.getByRole("button", { name: "Открыть", exact: true }).click();
    await expect(tables).toHaveCount(2);
    await expect(tables.nth(1)).toContainText("reader_id");
    await expect(page.locator('[data-erd-end="target"]')).toHaveAttribute(
      "data-cardinality",
      "oneOrMore",
    );
    if (errors.length) throw Error(errors.join("\n"));
    console.log(
      "ERD project creation, FK, keyboard links, cardinality, save/open, SVG/PDF and library example passed",
    );
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
