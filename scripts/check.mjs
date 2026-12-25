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
    // Sample the final Web Audio mix without recording the user's device.
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      const start = AudioBufferSourceNode.prototype.start;
      window.notes = [];
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.notes.push(this.buffer?.duration);
        return start.apply(this, args);
      };
      AudioNode.prototype.connect = function (target, ...args) {
        if (target === this.context.destination) {
          window.meter = this.context.createAnalyser();
          connect.call(this, window.meter);
        }
        return connect.call(this, target, ...args);
      };
    });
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
    const sound = page.locator("#sound");
    const audioState = (state) =>
      page.waitForFunction(
        (expected) => window.meter?.context.state === expected,
        state,
      );
    const hearSound = () =>
      page.waitForFunction(() => {
        const data = new Float32Array(window.meter.fftSize);
        window.meter.getFloatTimeDomainData(data);
        return data.some((sample) => Math.abs(sample) > 0.015);
      });
    assert.equal(await sound.getAttribute("aria-pressed"), "true");
    assert.equal(
      await page.getByText(/Replay with sound|播放有声开场/).count(),
      0,
    );
    await page.locator("#present").click();
    await audioState("running");
    await hearSound();
    await shot("tree");
    const show = async (mode) => {
      await page.locator("#view").click();
      await page.locator('[data-mode="' + mode + '"]').click();
      await page.locator('main[data-view="' + mode + '"]').waitFor();
      await page.waitForFunction(
        (value) => new URL(location.href).searchParams.get("view") === value,
        mode,
      );
    };
    await show("compact");
    assert(await page.locator("#scale").isVisible());
    assert(await page.locator("#spot").isHidden());
    await shot("compact");
    for (const mode of ["cinema", "tree", "particles", "globe", "floating"]) {
      await page.keyboard.press("h");
      await page.locator('main[data-view="' + mode + '"]').waitFor();
      assert(await page.locator(".toolbar").isHidden());
      assert(await page.locator("#scale").isHidden());
      await shot(mode + "-view");
    }
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 80, height / 2, { steps: 4 });
    await page.mouse.up();
    assert(await page.locator("#scale").isHidden());
    await page.keyboard.press("Escape");
    await page.locator("#scale").waitFor();
    await page.waitForFunction(
      () => !new URL(location.href).searchParams.has("view"),
    );
    await page.locator("#globe").click();
    await page.locator('main[data-view="floating"]').waitFor();
    const globeBar = page.locator(".globe-controls");
    const waitForGlobeBar = (open) =>
      page.locator('.globe-controls[data-open="' + open + '"]').waitFor();
    await waitForGlobeBar(false);
    if (name === "mobile") {
      await page.touchscreen.tap(width / 2, height - 30);
      await waitForGlobeBar(true);
      await page.touchscreen.tap(44, 150);
      await waitForGlobeBar(false);
      await page.locator(".globe-handle").tap();
    } else {
      await page.mouse.move(90, 160);
      await waitForGlobeBar(false);
      await page.mouse.move(90, height - 12);
      await waitForGlobeBar(true);
      await page.mouse.move(width / 2, height / 2);
      await waitForGlobeBar(false);
      await page.mouse.move(width / 2, height - 55);
    }
    await waitForGlobeBar(true);
    const stardust = globeBar.locator('[data-globe="globe"]');
    if (name === "mobile") await stardust.tap();
    else await stardust.click();
    await page.locator('main[data-view="globe"]').waitFor();
    const exitGlobe = page.locator(".globe-controls > button");
    if (name === "mobile") await exitGlobe.tap();
    else await exitGlobe.click();
    await show("particles");
    if (name === "mobile") await page.touchscreen.tap(56, 192);
    else await page.mouse.click(56, 192);
    await page.waitForTimeout(1000);
    assert(await page.locator("#scale").isHidden());
    await page.mouse.move(110, 250);
    await page.mouse.down();
    await page.waitForTimeout(750);
    await page.mouse.up();
    await page.locator("#scale").waitFor();
    assert.equal(await stamp(), "2026-12-23");
    await page.locator("#origin").click();
    await page.waitForTimeout(375);
    assert((await stamp()) < "1950");
    await shot("early");
    await page.keyboard.press("Space");
    await page.waitForTimeout(100);
    const date = await stamp();
    await page.mouse.click(width * 0.62, height * 0.46);
    await page.waitForTimeout(380);
    assert.equal(await stamp(), date);
    assert.equal(
      await page.locator("#travel").getAttribute("aria-label"),
      "Time travel",
    );
    await shot("dawn");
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
    await page.waitForTimeout(380);
    const before = await page.evaluate(() => window.notes.length);
    await page.mouse.click(width * 0.74, height * 0.28);
    await page.waitForFunction((n) => window.notes.length > n, before);
    assert.equal(await stamp(), "2026-12-23");
    assert.equal(
      await page.locator("#travel").getAttribute("aria-label"),
      "Time travel",
    );
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 114, height / 2, { steps: 5 });
    await shot("drag");
    await page.mouse.up();
    await page.locator("#timeline").click();
    await audioState("suspended");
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
      "pdf",
      "package",
      "docs",
      "release",
      "changelog",
    ]) {
      const first = resource(kind).first();
      assert(await first.getAttribute("aria-label"));
      assert.equal(await first.locator("svg,img").count(), 1);
    }
    assert(
      await page.locator("article .references").evaluateAll((groups) =>
        groups.every((group) => {
          const icons = [...group.querySelectorAll(".reference")];
          return (
            !group.textContent.trim() &&
            icons.length > 0 &&
            icons.every(
              (icon) => icon.getAttribute("aria-label") && !icon.title,
            ) &&
            new Set(icons.map((icon) => icon.dataset.kind)).size ===
              icons.length
          );
        }),
      ),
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
    const search = page.getByRole("searchbox");
    if (name === "desktop") {
      await resource("paper").first().hover();
      await page
        .getByRole("tooltip")
        .filter({ hasText: "Transmission of Information" })
        .waitFor();
      await search.hover();
    }
    for (const query of [
      "Hermes Agent",
      "Hermes Agent 1.0",
      "Pi Agent",
      "pi-agent-core",
      "Ollama",
    ]) {
      await search.fill(query);
      assert.equal(await page.locator("article").count(), 1, query);
      assert.equal(await resource("github").count(), 1);
      if (query === "Pi Agent")
        assert.equal(
          await resource("github").getAttribute("href"),
          "https://github.com/earendil-works/pi",
        );
    }
    if (name === "mobile") await resource("article").tap();
    else await resource("article").hover();
    const options = page.locator(".source-options");
    await options.waitFor();
    assert((await options.locator("a").count()) > 1);
    await search.click();
    await options.waitFor({ state: "hidden" });
    for (const query of [
      "o3 preview",
      "o3 预告",
      "o3-mini preview",
      "DeepSeek LLM",
      "DeepSeek Coder",
      "QwQ-32B-Preview",
      "DeepSeek-V4-Pro GA",
      "GPT-5.6 Sol Preview",
    ]) {
      await search.fill(query);
      assert.equal(await page.locator("article").count(), 1, query);
    }
    await search.fill("");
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
    await search.fill("DeepSeek-R1");
    assert.equal(await page.locator("article").count(), 1);
    await page.getByRole("dialog").getByText("中文", { exact: true }).click();
    assert.equal(
      await language.evaluate((el) => getComputedStyle(el).outlineStyle),
      "none",
    );
    assert.equal(await search.inputValue(), "DeepSeek-R1");
    await shot("search");
    const weights = resource("huggingface");
    if (name === "mobile") await weights.tap();
    else await weights.hover();
    for (const suffix of ["DeepSeek-R1", "DeepSeek-R1-0528"])
      await options
        .locator('a[href="https://huggingface.co/deepseek-ai/' + suffix + '"]')
        .waitFor();
    await search.click();
    await options.waitFor({ state: "hidden" });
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
    await audioState("running");
    assert.equal(await sound.getAttribute("aria-label"), "关闭声音");
    console.log("closed detail");
    await page.locator("#lang").click();
    console.log("lang");
    await page.locator("#fire").click();
    console.log("fireworks");
    await page.locator(".sky-hint").waitFor();
    await page.mouse.click(width * 0.71, height * 0.27);
    await page.locator("#fire").click();
    await page.waitForTimeout(1250);
    await hearSound();
    await sound.click();
    await audioState("closed");
    assert.equal(await sound.getAttribute("aria-pressed"), "false");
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
    await page.reload();
    await page.locator("#spot").waitFor();
    assert.equal(await sound.getAttribute("aria-pressed"), "false");
    assert.equal(await page.evaluate(() => !!window.meter), false);
    await sound.click();
    await audioState("running");
    await hearSound();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("ai-tree:sound")),
      "on",
    );
    await page.locator("#share").click();
    const preview = page.locator(".card-stage canvas[data-ready=true]");
    await preview.waitFor();
    await audioState("suspended");
    const nickname = page.locator(".card-person input").first();
    await nickname.fill("Winter · 冬");
    await page.locator("#card-lang").click();
    await page
      .locator(".card-stage canvas[data-ready=true][lang=zh]")
      .waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(await nickname.inputValue(), "Winter · 冬");
    const overlay = page.locator("#card-fireworks");
    await page.locator("[data-style=globe]").click();
    assert.equal(await overlay.isChecked(), false);
    assert.equal(
      await page.locator("[data-effect=snow]").getAttribute("aria-pressed"),
      "true",
    );
    await page.locator("[data-format=square]").click();
    await page.waitForFunction(() => {
      const canvas = document.querySelector(".card-stage canvas");
      return canvas?.width === 1440 && canvas.height === 1440;
    });
    await shot("globe-card");
    await page.locator('.studio [data-globe="floating"]').click();
    await page
      .locator('.studio [data-globe="floating"][aria-pressed=true]')
      .waitFor();
    await shot("floating-card");
    await page.locator("[data-style=aurora]").click();
    await overlay.check();
    await page.locator("[data-effect=snow]").click();
    assert(await overlay.isChecked());
    await overlay.uncheck();
    await page.locator("#shuffle").click();
    await preview.waitFor();
    assert.equal(
      await page.locator("[data-effect=snow]").getAttribute("aria-pressed"),
      "false",
    );
    await page.locator("[data-style=nova]").click();
    assert.equal(await overlay.isChecked(), false);
    await overlay.check();
    await page.locator("[data-font=script]").click();
    await preview.waitFor();
    assert(
      await page.evaluate(() =>
        document.fonts.check('400 72px "Ma Shan Zheng"', "冬"),
      ),
    );
    await page.locator("[data-format=landscape]").click();
    await page.waitForFunction(
      () => document.querySelector(".card-stage canvas")?.width === 1920,
    );
    await shot("share");
    const [saved] = await Promise.all([
      page.waitForEvent("download"),
      page.locator(".save-card").click(),
    ]);
    const image = fs.readFileSync(await saved.path());
    assert.equal(image.toString("ascii", 1, 4), "PNG");
    assert.equal(image.readUInt32BE(16), 1920);
    assert.equal(image.readUInt32BE(20), 1080);
    await page.keyboard.press("Escape");
    await page.locator(".studio").waitFor({ state: "detached" });
    await audioState("running");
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
