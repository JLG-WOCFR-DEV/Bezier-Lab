// Planche de contact des captures existantes, sans modifier leurs pixels sources.
import { readFile, readdir, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "qa", "artifacts", "ergonomie");
const files = (await readdir(path.join(root, "qa", "visual-baselines"))).filter((file) => file.endsWith(".png")).sort();
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  for (let offset = 0; offset < files.length; offset += 9) {
    const figures = await Promise.all(
      files.slice(offset, offset + 9).map(async (name) => {
        const bytes = await readFile(path.join(root, "qa", "visual-baselines", name));
        return `<figure><figcaption>${name}</figcaption><img src="data:image/png;base64,${bytes.toString("base64")}"></figure>`;
      }),
    );
    await page.setContent(
      `<style>body{margin:0;padding:10px;background:#dedede;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;font:12px sans-serif}figure{margin:0;background:white}figcaption{padding:8px;overflow-wrap:anywhere}img{width:100%;display:block}</style>${figures.join("")}`,
    );
    await page.evaluate(() => Promise.all([...document.images].map((item) => item.decode())));
    const target = path.join(output, `planche-${offset / 9 + 1}.png`);
    await page.screenshot({ path: target, fullPage: true });
    console.log(target);
  }
} finally {
  await browser.close();
}
