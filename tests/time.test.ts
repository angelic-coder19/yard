import { test } from "node:test";
import assert from "node:assert/strict";
import { isPast, relativeLabel, isToday } from "@/lib/time";

const TZ = "America/Chicago";
const at = (s: string) => new Date(s);

test("timed event: past one minute after it ends, not before", () => {
  const e = { startsAt: at("2026-12-01T23:00:00Z"), endsAt: at("2026-12-02T01:00:00Z") };
  assert.equal(isPast(e, at("2026-12-02T00:59:00Z")), false);
  assert.equal(isPast(e, at("2026-12-02T01:01:00Z")), true);
});

test("no end time: past once the start time passes", () => {
  const e = { startsAt: at("2026-12-01T18:00:00Z"), endsAt: null };
  assert.equal(isPast(e, at("2026-12-01T17:59:00Z")), false);
  assert.equal(isPast(e, at("2026-12-01T18:01:00Z")), true);
});

test("multi-day event stays current until its last day ends", () => {
  const e = { startsAt: at("2026-12-01T06:00:00Z"), endsAt: at("2026-12-04T05:59:59Z") };
  assert.equal(isPast(e, at("2026-12-03T12:00:00Z")), false);
  assert.equal(isPast(e, at("2026-12-04T06:00:00Z")), true);
});

test("TBA event is never past", () => {
  assert.equal(isPast({ startsAt: null, endsAt: null }, at("2030-01-01T00:00:00Z")), false);
});

test("'today' uses the campus time zone around midnight", () => {
  // 11:30 PM Monday in Chicago is already Tuesday in UTC.
  const now = at("2026-12-01T05:30:00Z"); // Mon Nov 30, 11:30 PM CST
  assert.equal(isToday(at("2026-11-30T20:00:00Z"), TZ, now), true);
  assert.equal(isToday(at("2026-12-01T15:00:00Z"), TZ, now), false);
});

test("relative labels", () => {
  const now = at("2026-12-01T18:00:00Z"); // Dec 1 noon CST
  assert.equal(relativeLabel("2026-12-01", TZ, now), "Today");
  assert.equal(relativeLabel("2026-12-02", TZ, now), "Tomorrow");
  assert.equal(relativeLabel("2026-12-04", TZ, now), "in 3 days");
  assert.equal(relativeLabel("2026-12-15", TZ, now), "in 2 weeks");
  assert.equal(relativeLabel("2027-02-10", TZ, now), "Feb 10");
});

import { whenRange } from "../lib/time";
test("whenRange: weekend is the coming Fri..Sun, or the rest of this one", () => {
  assert.deepEqual(whenRange("weekend", "2026-12-02"), ["2026-12-04", "2026-12-06"]); // Wed
  assert.deepEqual(whenRange("weekend", "2026-12-05"), ["2026-12-05", "2026-12-06"]); // Sat
  assert.deepEqual(whenRange("weekend", "2026-12-06"), ["2026-12-06", "2026-12-06"]); // Sun
  assert.deepEqual(whenRange("week", "2026-12-30"), ["2026-12-30", "2027-01-05"]);
  assert.deepEqual(whenRange("today", "2026-12-02"), ["2026-12-02", "2026-12-02"]);
});
