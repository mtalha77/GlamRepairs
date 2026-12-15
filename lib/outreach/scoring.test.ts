import { strict as assert } from "node:assert";
import { test } from "node:test";

import { gate, scoreContact, targetingRates, type IcpSignal } from "./scoring.ts";

const BRAND: IcpSignal[] = [
  { key: "pk_skincare", kind: "signal", label: "Pakistani skincare", weight: 25, active: true },
  { key: "sells_direct", kind: "signal", label: "Sells direct", weight: 20, active: true },
  { key: "trading", kind: "signal", label: "Trading", weight: 20, active: true },
  { key: "audience", kind: "signal", label: "Audience", weight: 15, active: true },
  { key: "needs_guidance", kind: "signal", label: "Needs guidance", weight: 20, active: true },
  { key: "mlm", kind: "disqualifier", label: "Multi-level marketing", weight: 0, active: true },
  { key: "old", kind: "signal", label: "Retired signal", weight: 50, active: false },
];

const full = { decisionMaker: true, emailVerified: true, sourceUrl: "https://a.pk/about", secondSourceUrl: "https://linkedin.com/in/x" };

test("score is the sum of met weights, and inactive signals count for nothing", () => {
  const r = scoreContact(BRAND, ["pk_skincare", "sells_direct", "trading", "old"]);
  assert.equal(r.score, 65);
  assert.equal(r.band, "eligible");
  assert.equal(r.reasons.length, 6);
  assert.ok(r.reasons.every((x) => typeof x.met === "boolean"));
});

test("bands: 0 to 39 reject, 40 to 59 hold, 60 up eligible", () => {
  assert.equal(scoreContact(BRAND, ["pk_skincare"]).band, "reject");
  assert.equal(scoreContact(BRAND, ["pk_skincare", "audience"]).band, "hold");
  assert.equal(scoreContact(BRAND, ["pk_skincare", "sells_direct", "audience"]).band, "eligible");
});

test("a hard disqualifier beats any score", () => {
  const r = scoreContact(BRAND, ["pk_skincare", "sells_direct", "trading", "audience", "needs_guidance", "mlm"]);
  assert.equal(r.score, 100);
  assert.equal(r.disqualified, true);
  assert.equal(r.band, "reject");
  assert.equal(gate({ score: r, ...full }).sendable, false);
});

test("eligible is not sendable without decision maker, verified mailbox and a distinct second source", () => {
  const s = scoreContact(BRAND, ["pk_skincare", "sells_direct", "trading"]);
  assert.equal(gate({ score: s, ...full }).sendable, true);
  assert.equal(gate({ score: s, ...full, decisionMaker: false }).sendable, false);
  assert.equal(gate({ score: s, ...full, emailVerified: false }).sendable, false);
  assert.equal(gate({ score: s, ...full, secondSourceUrl: null }).sendable, false);
  assert.equal(gate({ score: s, ...full, secondSourceUrl: "https://a.pk/about" }).sendable, false);
});

test("hold is never sendable", () => {
  const s = scoreContact(BRAND, ["pk_skincare", "audience"]);
  const g = gate({ score: s, ...full });
  assert.equal(g.sendable, false);
  assert.match(g.missing[0], /hold/);
});

test("rates: misdirect and positive over classified replies; no denominator, no rate", () => {
  const r = targetingRates({ sent: 50, bounced: 1, complained: 0, replies: { interested: 2, not_now: 1, wrong_person: 1 }, sourced: 20, qualified: 17 });
  assert.equal(r.classified, 4);
  assert.equal(r.misdirect, 25);
  assert.equal(r.positive, 75);
  assert.equal(r.bounce, 2);
  assert.equal(r.yield, 85);
  assert.equal(targetingRates({ sent: 0, bounced: 0, complained: 0, replies: {}, sourced: 0, qualified: 0 }).misdirect, null);
});
