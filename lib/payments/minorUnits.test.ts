import { strict as assert } from "node:assert";
import { test } from "node:test";

import { minorUnitExponent, toMinorUnits } from "./minorUnits.ts";

test("Rs 3,000 is 300000 paisa", () => {
  assert.equal(toMinorUnits(3000, "PKR"), 300000);
});

test("PKR uses ISO 4217 (2), not Intl's display preference (0)", () => {
  assert.equal(minorUnitExponent("PKR"), 2);
});

test("numeric strings from Postgres numeric columns", () => {
  assert.equal(toMinorUnits("3000.00", "PKR"), 300000);
  assert.equal(toMinorUnits("2700", "pkr"), 270000);
});

test("float artefacts round to the intended cent", () => {
  assert.equal(toMinorUnits(19.99, "USD"), 1999);
  assert.equal(toMinorUnits(0.1 + 0.2, "USD"), 30);
  assert.equal(toMinorUnits(1.005, "GBP"), 101);
});

test("a discounted price converts as given", () => {
  // 10% off Rs 3,000, applied before conversion.
  assert.equal(toMinorUnits(3000 * 0.9, "PKR"), 270000);
});

test("other currencies on the price list", () => {
  assert.equal(toMinorUnits(45, "AED"), 4500);
  assert.equal(toMinorUnits(12.5, "EUR"), 1250);
});

test("refuses anything that is not a positive amount", () => {
  for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "", "abc"]) {
    assert.throws(() => toMinorUnits(bad as number, "PKR"));
  }
});

test("refuses an unknown currency rather than guessing", () => {
  assert.throws(() => toMinorUnits(100, "JPY"));
  assert.throws(() => toMinorUnits(100, "XYZ"));
});
