// Flyer deck gestures (MOBILE.md §3.3): fling -> next card on top, short drag -> springs back, tap -> opens.
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:3000";
const out: string[] = [];
const check = (ok: boolean, msg: string) => out.push(`${ok ? "PASS" : "FAIL"} ${msg}`);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.addInitScript(() => sessionStorage.setItem("yard:deck-nudge", "1")); // skip the nudge
await p.goto(base + "/", { waitUntil: "networkidle" });
const deck = p.locator('ul[aria-label="Upcoming events"]').locator("..");
const box = (await deck.boundingBox())!;
const top = () => p.evaluate(() => (document.querySelector('ul[aria-label="Upcoming events"] a[tabindex="0"]') as HTMLAnchorElement)?.getAttribute("href"));
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;

const first = await top();
await p.mouse.move(cx, cy); await p.mouse.down();
for (let i = 1; i <= 6; i++) { await p.mouse.move(cx - i * 40, cy + i * 2); await p.waitForTimeout(16); }
await p.mouse.up();
await p.waitForTimeout(1500);
const second = await top();
check(!!first && second !== first, `fling left brings the next card to the top (${first} -> ${second})`);

await p.mouse.move(cx, cy); await p.mouse.down();
await p.mouse.move(cx - 30, cy, { steps: 6 }); await p.waitForTimeout(200);
await p.mouse.up();
await p.waitForTimeout(1200);
const t = await p.evaluate(() => (document.querySelector('ul[aria-label="Upcoming events"] a[tabindex="0"]') as HTMLElement).style.transform);
check((await top()) === second && /translate\(0px, 0px\) scale\(1\) rotate\(0deg\)/.test(t.replace(/(-?\d+\.\d+)/g, (m) => String(Math.round(Number(m))))), `short drag springs back (${t})`);

const max = await p.evaluate(() => Math.max(...[...document.querySelectorAll('ul[aria-label="Upcoming events"] a')].map((a) => {
  const m = (a as HTMLElement).style.transform.match(/rotate\((-?[\d.]+)deg\)/); return m ? Math.abs(Number(m[1])) : 0;
})));
check(max <= 3.01, `resting tilts are within ±3° (max ${max})`);

await p.mouse.click(cx, cy);
await p.waitForURL(/\/events\/\d+/, { timeout: 5000 }).catch(() => {});
check(p.url().endsWith(second!), `tap opens the top card's event (${p.url()})`);
await b.close();
console.log(out.join("\n"));
