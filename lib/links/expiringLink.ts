import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, expiring links for things a client opens from an email without
 * signing in (Handover 78: "No login, ever. Signed expiring links").
 *
 * The signature covers the kind, the id AND the expiry, so neither the
 * target nor the deadline can be edited. A link is good until `e` (unix
 * seconds) and refused after it.
 */
function key(): string {
  const k = process.env.PAYMENT_LINK_SECRET || process.env.CONSULTATION_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error("No key available to sign links.");
  return k;
}

function mac(kind: string, id: string, e: number): string {
  return createHmac("sha256", key()).update(`${kind}:${id}:${e}`).digest("base64url");
}

export function signExpiring(kind: string, id: string, ttlMs: number): { e: number; s: string } {
  const e = Math.floor((Date.now() + ttlMs) / 1000);
  return { e, s: mac(kind, id, e) };
}

export type LinkCheck = "ok" | "expired" | "invalid";

export function checkExpiring(kind: string, id: string, e: string | number | undefined, s: string | undefined): LinkCheck {
  const exp = typeof e === "number" ? e : Number(e);
  if (!s || !Number.isSafeInteger(exp)) return "invalid";
  const expected = Buffer.from(mac(kind, id, exp));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";
  return exp * 1000 < Date.now() ? "expired" : "ok";
}
