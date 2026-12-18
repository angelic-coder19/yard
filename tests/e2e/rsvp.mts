// RSVP flow in a real browser (DESIGN.md §10, MOBILE.md §5.4). Uses the address e2e-test@<domain>
// and removes it afterwards. Run: npx tsx --env-file=.env.local tests/e2e/rsvp.mts [baseUrl]
import { chromium } from "playwright-core";
import { pool } from "@/lib/db";
import { getCampus } from "@/config/campuses";

const base = process.argv[2] ?? "http://localhost:3000";
const email = `e2e-test@${getCampus().emailDomains[0]}`;
const out: string[] = [];
const check = (ok: boolean, msg: string) => out.push(`${ok ? "PASS" : "FAIL"} ${msg}`);
const b = await chromium.launch({ channel: "chrome" });

try {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(base + "/events", { waitUntil: "networkidle" });
  const href = await p.evaluate(() => [...document.querySelectorAll("article h3 a")].map((a) => a.getAttribute("href"))[1]);
  await p.goto(base + href!, { waitUntil: "networkidle" });
  const count = async () => Number((await p.locator("main").innerText()).match(/(\d+) going/)?.[1] ?? 0);
  const before = await count();

  const rsvp = p.getByRole("button", { name: "RSVP", exact: true }).last();
  await rsvp.click();
  const dlg = p.getByRole("dialog", { name: "RSVP to this event" });
  check(await dlg.isVisible(), "email dialog opens on first RSVP");
  await dlg.getByLabel("Your school email").fill("someone@gmail.com");
  await dlg.getByRole("button", { name: "Count me in" }).click();
  await p.waitForTimeout(800);
  check((await dlg.innerText()).includes("Use your @"), "non-campus email is rejected with a clear message");

  await dlg.getByLabel("Your school email").fill(email.toUpperCase());
  await dlg.getByRole("button", { name: "Count me in" }).click();
  await p.waitForTimeout(1500);
  check(!(await dlg.isVisible()), "dialog closes after a good email");
  check((await p.locator("main").innerText()).includes("Going"), "button shows Going");
  check(await p.getByText("You're going. We'll see you there.").isVisible(), "success toast");
  check((await count()) === before + 1, `count went ${before} -> ${await count()}`);

  await p.reload({ waitUntil: "networkidle" });
  check((await p.locator("main").innerText()).includes("Going"), "Going survives a reload (this device)");

  await p.getByRole("button", { name: /You're going/ }).last().click();
  await p.waitForTimeout(1500);
  check(await p.getByText("RSVP removed.").isVisible(), "Can't go removes it, with a toast");
  check((await count()) === before, "count back to " + before);
  await p.getByRole("button", { name: "Undo" }).click();
  await p.waitForTimeout(1500);
  check((await p.locator("main").innerText()).includes("Going") && (await count()) === before + 1, "Undo re-RSVPs in one tap (email remembered)");

  // second event: one tap, no dialog
  await p.goto(base + "/events", { waitUntil: "networkidle" });
  const card = p.locator("article").nth(2);
  const pill = card.getByRole("button", { name: "RSVP", exact: true });
  await pill.click();
  await p.waitForTimeout(1500);
  check(!(await p.getByRole("dialog", { name: "RSVP to this event" }).isVisible()), "next RSVP is one tap (no dialog)");
  check((await card.locator("button[aria-pressed=true]").count()) > 0, "card button is pressed (Going; hover shows Can't go?)");

  const rows = await pool.query("SELECT count(*)::int n FROM rsvps r JOIN users u ON u.id = r.user_id WHERE u.email = $1", [email]);
  check(rows.rows[0].n === 2, `DB has 2 RSVP rows for the test email (got ${rows.rows[0].n}); stored lowercased`);
} finally {
  await pool.query("DELETE FROM users WHERE email = $1", [email]);
  await b.close();
  await pool.end();
  console.log(out.join("\n"));
}
