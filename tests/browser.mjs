import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--enable-unsafe-webgpu",
    "--use-angle=swiftshader",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.on("console", (m) => console.log(m.text().slice(0, 300)));
  p.on("pageerror", console.error);
  await p.goto(process.env.URL || "http://127.0.0.1:4173/RiverMonster/?gl2");
  await p.waitForSelector("body[data-phase]", { timeout: 25000 });
  console.log(await p.locator("body").getAttribute("data-backend"));
  await p.waitForTimeout(2000);
  await p.screenshot({ path: "landing.png" });
  await p.keyboard.press("Escape");
  await p.getByText("Short fights", { exact: true }).click();
  await p.getByText("Resume ×").click();
  await p.mouse.click(480, 270);
  async function wait(phase) {
    await p.waitForSelector('body[data-phase="' + phase + '"]', {
      timeout: 60000,
    });
    console.log(phase);
  }
  await wait("take");
  await p.mouse.click(480, 270, { button: "right" });
  await wait("fight");
  await p.mouse.down();
  await p.getByText(/Bring alongside/).waitFor({ timeout: 90000 });
  await p.mouse.up();
  await p.keyboard.press("e");
  await wait("land");
  await p.screenshot({ path: "catch.png" });
  await p.keyboard.press("e");
  await wait("ready");
  await p.reload();
  await wait("ready");
  if (
    !(await p.evaluate(
      () => JSON.parse(localStorage.soundings).game.records["0-0"] === 1,
    ))
  )
    throw Error("Missing release");
  await p.keyboard.press("Tab");
  await p.getByText("Records", { exact: true }).click();
  await p.getByText(/1 releases/).waitFor();
  await p.screenshot({ path: "records.png" });
  await p.getByText("Map", { exact: true }).click();
  await p.getByText(/Sheltered lake ·/).click();
  await p.waitForTimeout(1600);
  await p.screenshot({ path: "boat.png" });
  await p.keyboard.press("u");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "below.png" });
  console.log("PASS");
} finally {
  await browser.close();
}
