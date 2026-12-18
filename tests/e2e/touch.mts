import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:3000";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
const p = await ctx.newPage();
await p.addInitScript(() => sessionStorage.setItem("yard:deck-nudge", "1"));
await p.goto(base + "/", { waitUntil: "networkidle" });
const cdp = await ctx.newCDPSession(p);
const top = () => p.evaluate(() => document.querySelector('ul[aria-label="Upcoming events"] a[tabindex="0"]')?.getAttribute("href"));
const deckBox = async () => (await p.locator('ul[aria-label="Upcoming events"]').locator("..").boundingBox())!;
let box = await deckBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
const swipe = async (dx: number, dy: number) => {
  const pt = (x: number, y: number) => [{ x, y, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(cx, cy) });
  for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(cx + (dx * i) / 10, cy + (dy * i) / 10) }); await p.waitForTimeout(16); }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await p.waitForTimeout(1500);
};
const a = await top(); await swipe(-250, 10); const b2 = await top();
console.log(a !== b2 ? "PASS" : "FAIL", "touch fling left:", a, "->", b2);
await swipe(250, 5); const c = await top();
console.log(c !== b2 ? "PASS" : "FAIL", "touch fling right:", b2, "->", c);
const y0 = await p.evaluate(() => scrollY); await swipe(5, -250); const y1 = await p.evaluate(() => scrollY);
console.log(y1 > y0 && (await top()) === c ? "PASS" : "FAIL", `vertical swipe on the deck scrolls the page (${y0} -> ${y1}) and keeps the card`);
// header stays on top when the deck is scrolled underneath it
await p.evaluate(() => { window.scrollTo(0, 0); });
await p.waitForTimeout(200);
box = await deckBox();
await p.evaluate((y) => window.scrollTo(0, y), box.y - 20);
await p.waitForTimeout(150);
await p.evaluate(() => window.scrollBy(0, -20)); // scroll up a bit: header comes back
await p.waitForTimeout(400);
const onTop = await p.evaluate(() => { const el = document.elementFromPoint(window.innerWidth / 2, 28); return !!el?.closest("header"); });
console.log(onTop ? "PASS" : "FAIL", "header is above the deck cards when they scroll under it");
await b.close();
