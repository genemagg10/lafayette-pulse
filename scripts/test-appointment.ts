import assert from "node:assert/strict";
import { test } from "node:test";
import {
  membershipIsAppointed,
  seatIsAppointed,
} from "../lib/appointment.ts";

test("commission members of an appointed body are appointed", () => {
  assert.equal(membershipIsAppointed("Commissioner", true), true);
  assert.equal(membershipIsAppointed("Committee Member", true), true);
  assert.equal(membershipIsAppointed("Chair", true), true);
  assert.equal(membershipIsAppointed("Vice Chair", true), true);
  assert.equal(membershipIsAppointed("Co-chair", true), true);
  assert.equal(membershipIsAppointed("Task Force Member", true), true);
  assert.equal(membershipIsAppointed("Member", true), true);
});

test("liaisons, staff, and former roles are not labeled appointed", () => {
  assert.equal(membershipIsAppointed("Council Liaison, Primary", true), false);
  assert.equal(membershipIsAppointed("City Council Liaison, Alternate", true), false);
  assert.equal(membershipIsAppointed("Planning & Building Director", true), false);
  assert.equal(membershipIsAppointed("Senior Planner", true), false);
  assert.equal(membershipIsAppointed("Senior Engineer / Staff Liaison", true), false);
  assert.equal(membershipIsAppointed("Assistant City Manager / Staff Liaison", true), false);
  assert.equal(membershipIsAppointed("Former Planning Commissioner", true), false);
  assert.equal(membershipIsAppointed("", true), false);
  assert.equal(membershipIsAppointed(null, true), false);
});

test("the same member role on a body with no appointed seat is unlabeled", () => {
  assert.equal(membershipIsAppointed("Board Member", false), false);
  assert.equal(membershipIsAppointed("Commissioner", false), false);
});

test("only an appointed seat_type is an appointed seat", () => {
  assert.equal(seatIsAppointed("appointed"), true);
  assert.equal(seatIsAppointed("elected"), false);
  assert.equal(seatIsAppointed("staff"), false);
  assert.equal(seatIsAppointed("other"), false);
  assert.equal(seatIsAppointed(null), false);
});
