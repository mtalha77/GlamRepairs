import assert from "node:assert/strict";
import test from "node:test";

import { hoursLeft, reportDeadline, reportWithinPhrase } from "./reportDeadline.ts";

const base = { consentAt: "2026-12-22T10:00:00.000Z", createdAt: "2026-12-22T09:59:00.000Z", paymentVerifiedAt: null };

test("free plan: 48 hours from submission", () => {
  const d = reportDeadline({ ...base, selectedPlan: "free", paymentStatus: "pending" });
  assert.equal(d?.hours, 48);
  assert.equal(d?.dueAt, "2026-12-24T10:00:00.000Z");
});

test("paid plan: no deadline until payment is confirmed", () => {
  assert.equal(reportDeadline({ ...base, selectedPlan: "transform", paymentStatus: "pending" }), null);
});

test("paid plan: 24 hours from confirmed payment", () => {
  const d = reportDeadline({ ...base, selectedPlan: "transform", paymentStatus: "verified", paymentVerifiedAt: "2026-12-22T12:30:00.000Z" });
  assert.equal(d?.hours, 24);
  assert.equal(d?.dueAt, "2026-12-23T12:30:00.000Z");
});

test("waived (full gift) paid plan: 24 hours from submission", () => {
  const d = reportDeadline({ ...base, selectedPlan: "transform", paymentStatus: "waived" });
  assert.equal(d?.dueAt, "2026-12-23T10:00:00.000Z");
});

test("phrasing and hours left", () => {
  assert.equal(reportWithinPhrase("free"), "within 48 hours");
  assert.equal(reportWithinPhrase("transform"), "within 24 hours");
  assert.equal(hoursLeft("2026-12-22T12:00:00.000Z", Date.parse("2026-12-22T10:30:00.000Z")), 1);
  assert.equal(hoursLeft("2026-12-22T12:00:00.000Z", Date.parse("2026-12-22T12:30:00.000Z")), -1);
});
