import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
const mode = process.argv[2] || "proof";
const lang = process.argv[3] || "en";
const gif = mode === "gif";
const width = Number(process.argv[4] || (gif ? 736 : 960)),
  height = width * 1.25;
const movie = mode === "film",
  fps = Number(process.argv[5] || (gif ? 12 : 24));
// Open on a fully lit tree. After the finale, the stars gather again
// and the spiral grows back into the opening pose.
const cover = 35.92;
function previewTime(t) {
  if (t < 2.5) return cover + ((48 - cover) * t) / 2.5;
  if (t < 6.5) return 48 + (t - 2.5) * 3;
  if (t < 7.5) return (t - 6.5) * 3.2;
  return 3.2 + ((t - 7.5) * (cover - 3.2)) / 4.5;
}
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
  ],
});
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  const url = new URL(process.env.BASE_URL || "http://127.0.0.1:43826/");
  url.searchParams.set("capture", "1");
  await page.goto(url.href);
  await page.waitForFunction(() => typeof window.frame === "function");
  const capture = async (t, format) =>
    Buffer.from(
      await page.evaluate(
        ([t, lang, format]) => window.frame(t, lang, 0.957, format),
        [t, lang, format],
      ),
      "base64",
    );
  if (movie || gif) {
    const dest = gif ? "docs/ai-tree.gif" : "intelligence-" + lang + ".mp4";
    const partial = dest.replace(/\.(mp4|gif)$/, ".partial.$1");
    if (gif) fs.writeFileSync("docs/ai-tree.png", await capture(cover, "png"));
    const encode = gif
      ? [
          "-vf",
          "scale=iw/2:ih/2:flags=lanczos,format=rgb24," +
            "lutrgb=r='if(lt(val,18),3,val)':g='if(lt(val,23),9,val)':b='if(lt(val,30),16,val)'," +
            "split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none",
          "-loop",
          "0",
        ]
      : [
          "-vf",
          "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
          "-c:v",
          "libx264",
          "-crf",
          "18",
          "-preset",
          "veryfast",
          "-colorspace",
          "bt709",
          "-color_primaries",
          "bt709",
          "-color_trc",
          "bt709",
          "-movflags",
          "+faststart",
        ];
    const child = spawn(
      "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-vcodec",
        "mjpeg",
        "-i",
        "-",
        ...encode,
        partial,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const finish = once(child, "exit");
    for (let i = 0; i < (gif ? 12 : 60) * fps; i++) {
      const bytes = await capture(gif ? previewTime(i / fps) : i / fps, "jpeg");
      if (!child.stdin.write(bytes)) await once(child.stdin, "drain");
      if (i % (4 * fps) === 0)
        console.log(i / fps, "s", Math.round(performance.now() / 1000));
    }
    child.stdin.end();
    const [code] = await finish;
    if (code !== 0) throw new Error("Encoding error " + code);
    fs.renameSync(partial, dest);
  } else {
    fs.mkdirSync("proof", { recursive: true });
    for (const t of mode === "proof"
      ? [0.95, 8.4, 14, 19.3, 29.5, 35.7, 42.3, 50.2, 54.2, 56.3, 59.5]
      : mode.split(",").map(Number)) {
      fs.writeFileSync(
        "proof/" + lang + "-" + t + ".png",
        await capture(t, "png"),
      );
    }
  }
} finally {
  await browser.close();
}
