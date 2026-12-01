/**
 * Amount to Safepay's lowest denomination: Handover 76 Part 4.
 *
 * Rs 3,000 is 300000, not 3000. This is the single most expensive line in
 * the integration to get wrong, so it lives in exactly one place and has
 * its own tests (minorUnits.test.ts).
 *
 * ⚠️ The exponents are ISO 4217, written out, and deliberately NOT read
 * from Intl.NumberFormat. Intl reports 0 fraction digits for PKR (that is
 * CLDR's display preference, because paisa are not used in cash), which
 * would charge Rs 3,000 as 3000 paisa, Rs 30. Safepay follows ISO 4217,
 * where PKR has 2.
 *
 * Dependency free on purpose, so `node --test` runs it without a build.
 */
const ISO_4217_EXPONENT: Record<string, number> = {
  PKR: 2,
  USD: 2,
  GBP: 2,
  EUR: 2,
  AED: 2,
  SAR: 2,
  CAD: 2,
  INR: 2,
  NGN: 2,
};

export function minorUnitExponent(currency: string): number {
  const exponent = ISO_4217_EXPONENT[currency.trim().toUpperCase()];
  if (exponent === undefined) throw new Error(`No minor-unit exponent for currency "${currency}".`);
  return exponent;
}

/**
 * The final price, after any discount (the database applies discounts to
 * `leads.final_price` before this is called), in the currency's smallest
 * unit. Throws rather than guess on anything that is not a positive,
 * finite amount in a known currency.
 */
export function toMinorUnits(amount: number | string, currency: string): number {
  const value = typeof amount === "string" ? Number(amount.trim()) : amount;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Not a payable amount: ${String(amount)}`);
  }
  const factor = 10 ** minorUnitExponent(currency);
  // toFixed first, so 19.99 * 100 = 1998.9999999999998 becomes 1999, not 1998.
  const minor = Math.round(Number((value * factor).toFixed(6)));
  if (!Number.isSafeInteger(minor) || minor <= 0) throw new Error(`Amount out of range: ${String(amount)}`);
  return minor;
}
