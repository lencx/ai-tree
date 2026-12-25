import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = process.env.BASE_URL || "http://127.0.0.1:43826/";
fs.mkdirSync("proof", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["mobile", 390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: name === "mobile",
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const shot = async (tag) => {
      console.log(name, tag);
      await page.screenshot({
        path: "proof/" + name + "-" + tag + ".png",
        timeout: 10000,
      });
    };
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector("#spot");
    await page.waitForTimeout(550);
    await shot("home");
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(
      await page.locator("p").filter({ hasText: "WebGL 2" }).count(),
      0,
    );
    const stamp = () => page.locator("#scale").getAttribute("aria-valuetext");
    assert.equal(
      await page.locator('a[href="https://github.com/lencx/ai-tree"]').count(),
      1,
    );
    assert.equal((await page.locator(".toolbar").innerText()).trim(), "");
    await page.locator("#present").click();
    await shot("tree");
    await page.locator("#origin").click();
    await page.waitForTimeout(375);
    assert((await stamp()) < "1950");
    await shot("early");
    await page.locator("#travel").click();
    const date = await stamp();
    const box = await page.locator("#scale").boundingBox();
    const x = width / 2,
      y = box.y + 20;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 144, y, { steps: 7 });
    await page.mouse.up();
    await page.waitForTimeout(550);
    assert((await stamp()) > date);
    await page.keyboard.press("End");
    await page.waitForFunction(
      () =>
        document.querySelector("#scale")?.getAttribute("aria-valuetext") ===
        "2026-12-23",
    );
    assert.equal(await stamp(), "2026-12-23");
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 114, height / 2, { steps: 5 });
    await shot("drag");
    await page.mouse.up();
    await page.locator("#timeline").click();
    await page
      .locator('a[href="https://github.com/lencx"]')
      .waitFor({ state: "visible" });
    const author = page.locator('footer a[href="https://lencx.me"]');
    assert.equal(await author.innerText(), "lencx");
    assert.match(await author.locator("..").innerText(), /Created by lencx/);
    const language = page.getByRole("dialog").locator(".language-toggle");
    const checkPanelFocus = async () => {
      await page.waitForFunction(
        () => document.activeElement?.getAttribute("role") === "dialog",
      );
      assert.equal(
        await language.evaluate((el) => getComputedStyle(el).outlineStyle),
        "none",
      );
    };
    await checkPanelFocus();
    await shot("archive");
    const resource = (kind) =>
      page.locator('article .reference[data-kind="' + kind + '"]');
    for (const kind of [
      "github",
      "huggingface",
      "article",
      "paper",
      "docs",
      "release",
      "changelog",
    ]) {
      const first = resource(kind).first();
      assert(await first.getAttribute("aria-label"));
      assert.equal(await first.locator("svg,img").count(), 1);
    }
    assert.equal(
      await resource("paper").filter({ hasText: "Paper" }).count(),
      await resource("paper").count(),
    );
    assert(
      await resource("huggingface")
        .first()
        .locator("img")
        .evaluate(async (img) => {
          await img.decode();
          return img.naturalWidth > 0;
        }),
    );
    assert.equal(
      await page
        .locator('article a[href*="pubmed.ncbi.nlm.nih.gov/2185863/"]')
        .getAttribute("data-kind"),
      "paper",
    );
    await page.keyboard.press("Tab");
    assert(
      await language.evaluate(
        (el) =>
          el.matches(":focus-visible") &&
          getComputedStyle(el).textDecorationLine === "underline",
      ),
    );
    await page.getByRole("button", { name: "Papers", exact: true }).click();
    await page
      .getByRole("searchbox")
      .fill("A Mathematical Theory of Communication");
    await page.locator('article a[href*="1948.tb01338.x"]').waitFor();
    await page.getByRole("searchbox").fill("");
    await page.getByRole("button", { name: "Text", exact: true }).click();
    assert((await page.locator("article").count()) > 200);
    await page.getByRole("button", { name: "Video", exact: true }).click();
    assert((await page.locator("article").count()) >= 25);
    await page.getByRole("button", { name: "Audio", exact: true }).click();
    assert((await page.locator("article").count()) >= 25);
    await page.getByRole("button", { name: "Image", exact: true }).click();
    assert((await page.locator("article").count()) >= 50);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await page.getByRole("combobox", { name: "All years" }).click();
    await page.getByRole("option", { name: "2025", exact: true }).click();
    const search = page.getByRole("searchbox");
    await search.fill("DeepSeek-R1");
    await page.getByRole("dialog").getByText("中文", { exact: true }).click();
    assert.equal(
      await language.evaluate((el) => getComputedStyle(el).outlineStyle),
      "none",
    );
    assert.equal(await search.inputValue(), "DeepSeek-R1");
    await shot("search");
    assert(
      await page
        .locator(
          'article a[href="https://huggingface.co/deepseek-ai/DeepSeek-R1"]',
        )
        .count(),
    );
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("导出 CSV", { exact: false }).click(),
    ]);
    assert(
      fs
        .readFileSync(await download.path(), "utf8")
        .includes("https://github.com/deepseek-ai/DeepSeek-R1"),
    );
    await page
      .locator("article button")
      .filter({ hasText: "DeepSeek-R1" })
      .first()
      .click();
    await page
      .getByRole("dialog")
      .getByText(/DeepSeek-R1/)
      .first()
      .waitFor();
    await page.locator(".archive").waitFor({ state: "detached" });
    await checkPanelFocus();
    await shot("detail");
    for (const kind of ["article", "changelog", "github", "huggingface"]) {
      await page
        .locator('.detail .reference[data-kind="' + kind + '"]')
        .first()
        .waitFor();
    }
    await language.click();
    assert.equal(await language.innerText(), "中文");
    assert.equal(
      await language.evaluate((el) => getComputedStyle(el).outlineStyle),
      "none",
    );
    await language.click();
    await page.keyboard.press("Escape");
    console.log("closed detail");
    await page.locator("#lang").click();
    console.log("lang");
    await page.locator("#fire").click();
    console.log("fireworks");
    await page.locator(".sky-hint").waitFor();
    await page.mouse.click(width * 0.71, height * 0.27);
    await page.locator("#fire").click();
    await page.waitForTimeout(1250);
    await shot("fire");
    if (name === "mobile") {
      // Let the full sequence run, including the return from embers.
      await page
        .getByRole("button", { name: "Restart", exact: true })
        .waitFor({ timeout: 65000 });
      assert.equal(await stamp(), "2026-12-23");
      await shot("rebuilt");
      await page.locator("#travel").click();
      await page.waitForTimeout(300);
      assert((await stamp()) < "1950");
    } else {
      await page.keyboard.press("Home");
      await page.locator("#spot").waitFor();
      await page.waitForFunction(
        () =>
          document.querySelector("#scale").getAttribute("aria-valuetext") ===
          "1928-07-01",
      );
    }
    await page.locator("#present").click();
    await page.locator("#spot").waitFor();
    assert.deepEqual(errors, []);
    console.log(name, "passed", page.url());
    await page.close();
  }
} catch (error) {
  console.error(error);
  throw error;
} finally {
  await browser.close();
}
