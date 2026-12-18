import { test } from "node:test";
import assert from "node:assert/strict";
import { campusEmail } from "../lib/campus-email";
import { buildIcs } from "../lib/ics";

const email = campusEmail(["uapb.edu"]);

test("campus email: accepts and normalizes", () => {
  assert.equal(email.parse("  Jane.Doe@UAPB.edu "), "jane.doe@uapb.edu");
});

test("campus email: rejects other domains and look-alikes", () => {
  for (const bad of ["jane@gmail.com", "jane@uapb.edu.evil.com", "jane@notuapb.edu", "jane@mail.uapb.edu", "uapb.edu", ""]) {
    assert.equal(email.safeParse(bad).success, false, bad);
  }
});

test("ics: escapes text and uses UTC times", () => {
  const ics = buildIcs({
    id: "7", title: "Step Show; Red, White", description: null, location: "Gym\nMain floor",
    startsAt: new Date("2026-12-05T01:00:00Z"), endsAt: null, timeStated: true, timeZone: "America/Chicago",
    url: "http://localhost:3000/events/7",
  }, new Date("2026-12-01T00:00:00Z"));
  assert.match(ics, /SUMMARY:Step Show\; Red\\, White\r\n/);
  assert.match(ics, /LOCATION:Gym\\nMain floor/);
  assert.match(ics, /DTSTART:20261205T010000Z\r\nDTEND:20261205T030000Z/);
});

test("ics: date-only events are all-day on the campus-local day", () => {
  const ics = buildIcs({
    id: "8", title: "Fair", description: null, location: null,
    startsAt: new Date("2026-12-05T04:00:00Z"), endsAt: null, timeStated: false, timeZone: "America/Chicago",
    url: "x",
  });
  assert.match(ics, /DTSTART;VALUE=DATE:20261204\r\nDTEND;VALUE=DATE:20261205/);
});
