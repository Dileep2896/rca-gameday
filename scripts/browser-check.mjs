import { chromium, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const artifacts = resolve(".cache/browser-artifacts");
mkdirSync(artifacts, { recursive: true });
mkdirSync(resolve(".cache/tmp"), { recursive: true });
const context = await chromium.launchPersistentContext(
  resolve(".cache/browser-profile"),
  {
    headless: true,
    executablePath:
      process.env.CHROME_PATH ??
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    viewport: { width: 1440, height: 1000 },
    args: [
      "--no-first-run",
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-crash-reporter",
    ],
    env: { ...process.env, TMPDIR: resolve(".cache/tmp") },
  },
);
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const base = process.env.APP_URL ?? "http://127.0.0.1:5173";
const results = [];
async function checkLayout(route, width) {
  await page.setViewportSize({ width, height: width < 768 ? 900 : 1000 });
  await page.goto(base + route);
  await page.locator("main").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2800);
  const layout = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  results.push({ route, ...layout });
  if (layout.scrollWidth > width || layout.bodyWidth > width)
    throw new Error(
      `Overflow at ${route}, ${width}: ${JSON.stringify(layout)}`,
    );
}
try {
  for (const width of [1440, 768, 414, 375, 320])
    for (const route of ["/", "/bench", "/story"]) {
      await checkLayout(route, width);
      if (width === 1440)
        await page.screenshot({ path: `docs/${route === "/" ? "console" : route.slice(1)}.png`, fullPage: false });
      if (width === 1440 || width === 375)
        await page.screenshot({
          path: `${artifacts}/${route === "/" ? "console" : route.slice(1)}-${width}.png`,
          fullPage: route !== "/story",
        });
    }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + "/?seed=1001");
  await page
    .getByRole("button", { name: "Reveal answer", exact: true })
    .click();
  await page.getByText("Ground truth", { exact: true }).waitFor();
  await page.getByLabel("Select incident").selectOption("1002");
  await expect(
    page.getByRole("heading", { name: "Incident #1002", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Ground truth", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Inspect web", exact: true }).click();
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `${artifacts}/light-console.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.goto(base + "/bench");
  await page.getByRole("button", { name: "Run GameDay", exact: true }).click();
  await page
    .getByText("Run complete · computed in your browser", { exact: true })
    .waitFor({ timeout: 120000 });
  if ((await page.locator('[aria-label="Scrollable scenario results"] tbody tr').count()) !== 36)
    throw new Error("Benchmark did not score 36 rows");
  await page.goto(base + "/story?autoplay=1");
  await page.locator("#pain").waitFor();
  await page.waitForTimeout(5200);
  const active = await page
    .locator('.scene-dots button[aria-current="step"]')
    .getAttribute("aria-label");
  if (active === "Go to scene 1") throw new Error("Autoplay did not advance");
  await page.getByRole("button", { name: "Pause autoplay" }).click();
  await page
    .getByRole("button", { name: "Go to scene 4", exact: true })
    .click();
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${artifacts}/story-diagram.png` });
  await page
    .getByRole("button", { name: "Go to scene 5", exact: true })
    .click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${artifacts}/story-impact.png` });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base + "/story?autoplay=1");
  await page.getByRole("button", { name: "Reduced motion" }).waitFor();
  await page.waitForTimeout(5000);
  if (
    (await page
      .locator('.scene-dots button[aria-current="step"]')
      .getAttribute("aria-label")) !== "Go to scene 1"
  )
    throw new Error("Reduced motion still autoplays");
  if (errors.length) throw new Error(errors.join("\n"));
  writeFileSync(
    `${artifacts}/results.json`,
    JSON.stringify(
      {
        results,
        errors,
        interactions:
          "reveal, switch, graph selection, theme, live benchmark, autoplay, pause, scene navigation, reduced motion passed",
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      layouts: results.length,
      errors,
      interactions: "passed",
      artifacts,
    }),
  );
} finally {
  await context.close();
}
