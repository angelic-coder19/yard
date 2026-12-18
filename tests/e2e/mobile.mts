// Mobile acceptance pass (MOBILE.md §12), driving the installed Chrome via playwright-core.
// Run: npx tsx tests/e2e/mobile.mts [baseUrl] [outDir]   (dev server must be running)
import { chromium, devices, type Page } from "playwright-core";
import { mkdir } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const out = process.argv[3] ?? "test-results/mobile";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const viewports = [
  { name: "iphone13", ...devices["iPhone 13"] },
  { name: "pixel5", ...devices["Pixel 5"] },
  { name: "360x640", viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];
const results: string[] = [];
const check = (ok: boolean, msg: string) => results.push(`${ok ? "PASS" : "FAIL"} ${msg}`);

async function noSideScroll(p: Page, label: string) {
  const [sw, iw] = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  check(sw <= iw, `${label}: no sideways scroll (${sw} <= ${iw})`);
}

for (const vp of viewports) {
  const { name, ...opts } = vp;
  // devices[] presets use WebKit's UA; we only want the size/touch settings
  const ctx = await browser.newContext({ ...opts, userAgent: undefined, defaultBrowserType: undefined } as never);
  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));

  for (const [path, label] of [["/", "home"], ["/events", "upcoming"], ["/events?tab=past", "past"], ["/events?tab=school", "school"]] as const) {
    await p.goto(base + path, { waitUntil: "networkidle" });
    await p.waitForTimeout(400);
    await noSideScroll(p, `${name} ${label}`);
    await p.screenshot({ path: `${out}/${name}-${label}.png` });
    if (label === "home") {
      const lines = await p.evaluate(() => {
        const h = [...document.querySelectorAll("h1")].find((e) => (e as HTMLElement).offsetParent) as HTMLElement;
        return Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight));
      });
      check(lines <= 2, `${name} home headline is ${lines} lines (<= 2)`);
    }
    if (label === "upcoming" || label === "past") {
      const top = await p.evaluate(() => {
        const el = [...document.querySelectorAll("article")].find((a) => (a as HTMLElement).offsetParent !== null);
        return el ? el.getBoundingClientRect().top : -1;
      });
      check(top >= 0 && top <= 200, `${name} ${label}: first card top at ${Math.round(top)}px (<= 200)`);
    }
  }

  // detail page + flyer viewer
  await p.goto(base + "/events", { waitUntil: "networkidle" });
  const href = await p.evaluate(() => [...document.querySelectorAll("article h3 a")].map((a) => a.getAttribute("href")).find(Boolean));
  await p.goto(base + href!, { waitUntil: "networkidle" });
  await noSideScroll(p, `${name} detail`);
  await p.screenshot({ path: `${out}/${name}-detail.png` });
  const og = await p.evaluate(() => document.querySelector('meta[property="og:image"]')?.getAttribute("content"));
  check(!!og, `${name} detail: og:image = ${og}`);
  const expand = p.getByRole("button", { name: /View the full/ }).first();
  if (await expand.count()) {
    await expand.click();
    await p.waitForTimeout(300);
    const open = await p.getByRole("dialog").count();
    check(open > 0, `${name} viewer opens`);
    await p.screenshot({ path: `${out}/${name}-viewer.png` });
    await p.goBack();
    await p.waitForTimeout(400);
    check((await p.getByRole("dialog", { name: /flyer/ }).count()) === 0, `${name} viewer closes on Back`);
  }

  // filter sheet
  await p.goto(base + "/events", { waitUntil: "networkidle" });
  await p.getByRole("button", { name: /^Filters/ }).click();
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/${name}-filters.png` });
  check((await p.getByRole("dialog", { name: "Filters" }).count()) === 1, `${name} filter sheet opens`);
  const show = await p.getByRole("button", { name: /^Show/ }).boundingBox();
  const vh = p.viewportSize()!.height;
  check(!!show && show.y + show.height <= vh, `${name} "Show N events" is on screen at the 55% snap (${show && Math.round(show.y + show.height)} <= ${vh})`);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(900);
  check((await p.getByRole("dialog", { name: "Filters" }).count()) === 0, `${name} filter sheet closes on Escape`);

  // input font size (no iOS zoom)
  await p.getByRole("button", { name: "Search" }).click();
  const fs = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input[type="search"]:not([name])')!).fontSize));
  check(fs >= 16, `${name} search input font ${fs}px >= 16`);

  check(errors.length === 0, `${name} no page errors ${errors.join(" | ")}`);
  await ctx.close();
}

// desktop sanity
const d = await browser.newPage({ viewport: { width: 1280, height: 900 } });
for (const [path, label] of [["/", "home"], ["/events", "events"]] as const) {
  await d.goto(base + path, { waitUntil: "networkidle" });
  await d.waitForTimeout(500);
  await d.screenshot({ path: `${out}/desktop-${label}.png` });
}
await browser.close();
console.log(results.join("\n"));
