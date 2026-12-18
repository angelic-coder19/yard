import { test } from "node:test";
import assert from "node:assert/strict";
import { actionLink, actionOf, kindFromUrl, safeActionUrl } from "../lib/action-link";

test("only plain https links survive", () => {
  assert.equal(safeActionUrl("https://forms.gle/abc"), "https://forms.gle/abc");
  assert.equal(safeActionUrl("http://forms.gle/abc"), null);
  assert.equal(safeActionUrl("javascript:alert(1)"), null);
  assert.equal(safeActionUrl("https://user:pw@evil.com/"), null);
  assert.equal(safeActionUrl("WIFI:S:campus;T:WPA;P:secret;;"), null);
  assert.equal(safeActionUrl("https://localhost/"), null);
  assert.equal(safeActionUrl("https://a.co/" + "x".repeat(2100)), null);
});

test("kind is guessed from the URL when the AI gave none", () => {
  assert.equal(kindFromUrl("https://www.givecampus.com/campaigns/1/donations/new"), "donate");
  assert.equal(kindFromUrl("https://forms.gle/abc"), "register");
  assert.equal(kindFromUrl("https://www.eventbrite.com/e/1"), "tickets");
  assert.equal(kindFromUrl("https://uapb.edu/news"), "info");
  assert.deepEqual(actionLink("https://uapb.edu/x", "tickets"), { url: "https://uapb.edu/x", kind: "tickets" });
});

test("stored details are re-checked on read", () => {
  assert.equal(actionOf({ action: { url: "javascript:alert(1)", kind: "register" } }), null);
  assert.deepEqual(actionOf({ action: { url: "https://forms.gle/a", kind: "bogus" } }), { url: "https://forms.gle/a", kind: "register" });
  assert.equal(actionOf({}), null);
});
