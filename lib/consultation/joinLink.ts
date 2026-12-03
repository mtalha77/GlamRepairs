import "server-only";

import { checkExpiring, signExpiring } from "@/lib/links/expiringLink";
import { getPublicAppUrl } from "@/lib/leads/photoShortLink";

/**
 * Tracked join links: Handover 78, "whether it happened".
 *
 * Nothing used to record a join, because clients were sent RingCentral's
 * own URL. This short glamrepairs.com link records the first time each
 * side opens it during the call window, then forwards to the room. It is
 * also shorter and sturdier to paste or forward than RingCentral's URL.
 *
 * Signed per appointment AND per side, so a client link can never stamp
 * the practitioner's join. Valid for 60 days, comfortably past any call.
 */
export type JoinSide = "client" | "practitioner";

const KIND: Record<JoinSide, string> = { client: "join-c", practitioner: "join-p" };

export function trackedJoinUrl(appointmentId: string, side: JoinSide): string {
  const { e, s } = signExpiring(KIND[side], appointmentId, 60 * 86_400_000);
  return `${getPublicAppUrl()}/j/${appointmentId}?w=${side === "client" ? "c" : "p"}&e=${e}&s=${s}`;
}

export function checkJoinLink(appointmentId: string, w: string | null, e: string | null, s: string | null): JoinSide | null {
  const side: JoinSide | null = w === "c" ? "client" : w === "p" ? "practitioner" : null;
  if (!side || !/^[0-9a-f-]{36}$/.test(appointmentId)) return null;
  return checkExpiring(KIND[side], appointmentId, e ?? undefined, s ?? undefined) === "ok" ? side : null;
}

/**
 * A join counts only from 30 minutes before the start to the end. Mail
 * scanners and link previewers open links the moment an email arrives,
 * hours earlier; this keeps them from recording a join nobody made.
 */
export function insideJoinWindow(startsAt: string, endsAt: string, now = Date.now()): boolean {
  return now >= new Date(startsAt).getTime() - 30 * 60_000 && now <= new Date(endsAt).getTime();
}
