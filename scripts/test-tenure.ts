import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatTenureRange,
  isCurrentTenure,
  tenureStatus,
  tenureSuffix,
} from "../lib/tenure.ts";

const asOf = new Date("2026-06-15T18:00:00Z");

test("a future start is upcoming, not current, even with a null end", () => {
  assert.equal(tenureStatus("2026-07-01", null, asOf), "upcoming");
  assert.equal(isCurrentTenure(null, asOf, "2026-07-01"), false);
  assert.equal(tenureSuffix("upcoming"), " (upcoming)");
});

test("a start on the civil day itself is current", () => {
  assert.equal(tenureStatus("2026-06-15", null, asOf), "current");
  assert.equal(isCurrentTenure(null, asOf, "2026-06-15"), true);
});

test("an open membership that already started is current", () => {
  assert.equal(tenureStatus("2020-01-01", null, asOf), "current");
  assert.equal(isCurrentTenure(null, asOf, "2020-01-01"), true);
  assert.equal(tenureStatus(null, null, asOf), "current");
  assert.equal(isCurrentTenure(null, asOf), true);
});

test("an end date before today is past; an end date today is still current", () => {
  assert.equal(tenureStatus("2020-01-01", "2026-06-14", asOf), "past");
  assert.equal(isCurrentTenure("2026-06-14", asOf, "2020-01-01"), false);
  assert.equal(tenureStatus(null, "2026-06-15", asOf), "current");
  assert.equal(isCurrentTenure("2026-06-15", asOf), true);
  assert.equal(tenureSuffix("past"), " (past)");
  assert.equal(tenureSuffix(undefined, false), " (past)");
  assert.equal(tenureSuffix("current"), "");
});

test("a future start wins over a recorded end", () => {
  assert.equal(tenureStatus("2026-08-01", "2026-12-01", asOf), "upcoming");
});

test("tenure lines keep past ranges and name a future start", () => {
  assert.equal(formatTenureRange("2022-01-01", null, asOf), "2022-01-01 – present");
  assert.equal(formatTenureRange("2020-12-01", "2024-12-01", asOf), "2020-12-01 – 2024-12-01");
  assert.equal(formatTenureRange(null, null, asOf), "Current");
  assert.equal(formatTenureRange(null, "2024-12-01", asOf), "until 2024-12-01");
  assert.equal(formatTenureRange("2026-09-01", null, asOf), "starts 2026-09-01");
  assert.equal(
    formatTenureRange("2026-09-01", "2027-01-01", asOf),
    "upcoming 2026-09-01 – 2027-01-01"
  );
});
