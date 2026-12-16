import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--enable-unsafe-webgpu",
    "--use-angle=swiftshader",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 1050, height: 450 } });
  await p.goto(process.env.URL);
  await p.waitForTimeout(8000);
  console.log(p.url(), await p.locator("body").getAttribute("data-backend"));
  await p.screenshot({ path: "wide.png" });
} finally {
  await b.close();
}
