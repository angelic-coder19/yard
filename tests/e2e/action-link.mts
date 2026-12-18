// QR action link on the event page: visible beside RSVP, labelled by purpose, opens the organizer's host in a new tab,
// hidden on past events. Run: npx tsx tests/e2e/action-link.mts [baseUrl] [outDir]  (needs seeded data + running server)
import { chromium, devices } from "playwright-core";
import { mkdir } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const out = process.argv[3] ?? "test-results/action-link";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const results: string[] = [];
const check = (ok: boolean, msg: string) => results.push(`${ok ? "PASS" : "FAIL"} ${msg}`);

for (const [name, ctxOpts] of [["phone", devices["iPhone 13"]], ["desktop", { viewport: { width: 1280, height: 900 } }]] as const) {
  const p = await (await browser.newContext(ctxOpts)).newPage();
  for (const [title, label, hostName] of [["Giving Tuesday", "Donate", "givecampus.com"], ["Graduate Education Webinar", "Register", "forms.cloud.microsoft"]]) {
    await p.goto(`${base}/events`);
    const href = await p.locator(`a:has-text("${title}")`).first().getAttribute("href");
    await p.goto(base + href);
    await p.locator("h1:visible").waitFor();
    const link = p.locator(`a[target=_blank]:visible:has-text("${label}")`);
    const n = await link.count();
    check(n === 1, `${name}: "${title}" shows one ${label} link`);
    if (n) {
      const [h, rel, text] = [await link.getAttribute("href"), await link.getAttribute("rel"), await link.innerText()];
      check(!!h?.startsWith("https://") && h.includes(hostName) && text.includes(hostName), `${name}: ${label} goes to ${hostName} and prints the host`);
      check(!!rel?.includes("noopener"), `${name}: rel=noopener`);
      await link.scrollIntoViewIfNeeded();
    }
    check(await p.locator('button:visible:has-text("RSVP"), button:visible:has-text("Going")').count() > 0, `${name}: Yard RSVP still there`);
    await p.screenshot({ path: `${out}/${name}-${label}.png` });
  }
  // past event with a QR: no action link
  await p.goto(`${base}/events/43`);
  await p.locator("h1:visible").waitFor();
  check(await p.locator('a[target=_blank]:visible:has-text("Register")').count() === 0, `${name}: past event hides the link`);
}
await browser.close();
console.log(results.join("\n"));
if (results.some((r) => r.startsWith("FAIL"))) process.exit(1);
