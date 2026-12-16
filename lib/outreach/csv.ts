/**
 * CSV for outreach lists (Handover 68 §4.1). No dependency: RFC 4180 quoting,
 * commas, CRLF or LF. A CSV is still an upload (Handover 59), so it is
 * checked as one: size and row caps, UTF-8 text only (a NUL byte or a binary
 * signature means it is not a CSV, whatever the file name says).
 */

export const MAX_BYTES = 1_000_000;
export const MAX_ROWS = 2_000;
/** More invalid rows than this and the whole file is refused: it is usually the wrong file. */
export const MAX_INVALID_SHARE = 0.05;

const BINARY_SIGNATURES = [
  [0x50, 0x4b, 0x03, 0x04], // zip, xlsx
  [0x25, 0x50, 0x44, 0x46], // pdf
  [0xd0, 0xcf, 0x11, 0xe0], // old Office
  [0x89, 0x50, 0x4e, 0x47], // png
  [0xff, 0xd8, 0xff], // jpeg
];

export function checkCsvBytes(bytes: Uint8Array): string | null {
  if (bytes.length === 0) return "The file is empty.";
  if (bytes.length > MAX_BYTES) return "The file is over 1 MB. Split it into smaller lists.";
  if (BINARY_SIGNATURES.some((sig) => sig.every((b, i) => bytes[i] === b))) {
    return "That is not a CSV file. If it is a spreadsheet, export it as CSV first.";
  }
  if (bytes.includes(0)) return "That is not a text CSV file.";
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return "The file is not UTF-8 text. Export it as CSV (UTF-8).";
  }
  return null;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
const URL_RE = /^https?:\/\/\S+\.\S+/i;
export const WHY_THEM_MAX = 400;

/**
 * One row of the outreach import (spec: outreach-import-template.csv).
 *
 * Required on every row: audience (matching the list), first_name,
 * role_title, email, source_url, why_them; company too for brands.
 * second_source_url is required before sending, not at import: it can be
 * added when the contact is qualified. last_name, website and notes are
 * kept in `custom` for the person qualifying the row.
 */
export type ParsedContact = {
  email: string;
  audience: "brand" | "practitioner";
  first_name: string;
  company: string | null;
  role_title: string;
  country_code: string | null;
  source_url: string;
  second_source_url: string | null;
  personal_line: string;
  custom: { last_name?: string; website?: string; notes?: string };
};

type Field =
  | "email"
  | "audience"
  | "first_name"
  | "last_name"
  | "company"
  | "role_title"
  | "country_code"
  | "website"
  | "source_url"
  | "second_source_url"
  | "why_them"
  | "notes";

/** The template's own header first; the aliases only catch older files. An exact name always wins. */
const HEADER_ALIASES: Record<Field, string[]> = {
  email: ["email", "email address", "e-mail", "work email"],
  audience: ["audience", "type", "segment"],
  first_name: ["first_name", "first name", "firstname", "first"],
  last_name: ["last_name", "last name", "lastname", "surname"],
  company: ["company", "brand", "organisation", "organization", "company name", "clinic", "salon"],
  role_title: ["role_title", "role", "title", "job title", "position"],
  country_code: ["country_code", "country", "country code"],
  website: ["website", "site", "web"],
  source_url: ["source_url", "source url", "source"],
  second_source_url: ["second_source_url", "second source url", "second source", "source 2"],
  why_them: ["why_them", "why them", "personal_line", "personal line"],
  notes: ["notes", "note", "comments"],
};

export type DropReason =
  | "no audience"
  | "audience is not this list's"
  | "no first name"
  | "no role title"
  | "no company (brands)"
  | "no source URL"
  | "no why_them"
  | "why_them too long"
  | "why_them is the same as another row";

function normAudience(v: string | null): "brand" | "practitioner" | null {
  const x = (v ?? "").trim().toLowerCase();
  if (["brand", "brands"].includes(x)) return "brand";
  if (["practitioner", "practitioners", "expert", "experts"].includes(x)) return "practitioner";
  return null;
}

/**
 * A why_them line that could be sent to any other contact is not why_them.
 * Compare the lines with each row's own name and company taken out, so
 * "I love {company}'s products" on two rows is caught as one template.
 */
function genericKey(line: string, c: { first_name: string; company: string | null }): string {
  let x = line.toLowerCase();
  for (const word of [c.company, c.first_name]) {
    if (word && word.trim().length > 1) x = x.split(word.trim().toLowerCase()).join(" ");
  }
  return x.replace(/[^a-z0-9]+/g, " ").trim();
}

export type MappedRows = {
  contacts: ParsedContact[];
  invalid: number;
  dropped: Partial<Record<DropReason, number>>;
  emDashesReplaced: number;
  error: string | null;
};

/** Header row mapped by name, so column order does not matter. */
export function mapRows(rows: string[][], defaultCountry: string | null, listAudience: "brand" | "practitioner" | null): MappedRows {
  const empty = (error: string): MappedRows => ({ contacts: [], invalid: 0, dropped: {}, emDashesReplaced: 0, error });
  if (rows.length < 2) return empty("The file needs a header row and at least one contact.");
  if (rows.length - 1 > MAX_ROWS) return empty(`At most ${MAX_ROWS} contacts per file.`);
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/^﻿/, ""));
  const col = (k: Field) => {
    const exact = header.indexOf(k);
    return exact >= 0 ? exact : header.findIndex((h) => HEADER_ALIASES[k].includes(h));
  };
  const idx = Object.fromEntries((Object.keys(HEADER_ALIASES) as Field[]).map((k) => [k, col(k)])) as Record<Field, number>;
  const missing = (["email", "first_name", "role_title", "source_url", "why_them"] as Field[]).filter((k) => idx[k] < 0);
  if (missing.length) return empty(`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Use the outreach import template.`);
  if (idx.audience < 0 && !listAudience) return empty("No audience column, and no audience chosen for the list.");

  const seen = new Set<string>();
  const contacts: ParsedContact[] = [];
  const dropped: Partial<Record<DropReason, number>> = {};
  const drop = (why: DropReason, n = 1) => (dropped[why] = (dropped[why] ?? 0) + n);
  let invalid = 0;
  let emDashesReplaced = 0;

  for (const r of rows.slice(1)) {
    if (r.every((cell) => !cell.trim())) continue;
    const get = (k: Field, max = 120) => {
      const i = idx[k];
      return i >= 0 ? (r[i] ?? "").trim().slice(0, max) || null : null;
    };
    const email = (get("email", 254) ?? "").toLowerCase();
    if (!EMAIL_RE.test(email)) {
      invalid++;
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);

    const audience = idx.audience >= 0 ? normAudience(get("audience")) : listAudience;
    if (!audience) {
      drop("no audience");
      continue;
    }
    if (listAudience && audience !== listAudience) {
      drop("audience is not this list's");
      continue;
    }
    const firstName = get("first_name")?.split(/\s+/)[0] ?? null;
    if (!firstName) {
      drop("no first name");
      continue;
    }
    const role = get("role_title");
    if (!role) {
      drop("no role title");
      continue;
    }
    const company = get("company");
    if (audience === "brand" && !company) {
      drop("no company (brands)");
      continue;
    }
    const url = (k: Field) => {
      const v = get(k, 500);
      return v && URL_RE.test(v) ? v : null;
    };
    const source = url("source_url");
    if (!source) {
      drop("no source URL");
      continue;
    }
    let why = get("why_them", 2000);
    if (!why) {
      drop("no why_them");
      continue;
    }
    if (why.includes("—")) {
      why = why.replace(/\s*—\s*/g, ", ");
      emDashesReplaced++;
    }
    if (why.length > WHY_THEM_MAX) {
      drop("why_them too long");
      continue;
    }
    const second = url("second_source_url");
    const country = (get("country_code") ?? defaultCountry ?? "").toUpperCase();
    const custom: ParsedContact["custom"] = {};
    const lastName = get("last_name");
    const website = get("website", 300);
    const notes = get("notes", 500);
    if (lastName) custom.last_name = lastName;
    if (website) custom.website = website;
    if (notes) custom.notes = notes;

    contacts.push({
      email,
      audience,
      first_name: firstName,
      company,
      role_title: role,
      country_code: /^[A-Z]{2}$/.test(country) ? country : null,
      source_url: source,
      second_source_url: second && second.toLowerCase() !== source.toLowerCase() ? second : null,
      personal_line: why,
      custom,
    });
  }

  // The spec's test: a line that fits another row is not why_them.
  const byKey = new Map<string, number>();
  for (const c of contacts) {
    const k = genericKey(c.personal_line, c);
    byKey.set(k, (byKey.get(k) ?? 0) + 1);
  }
  const specific = contacts.filter((c) => (byKey.get(genericKey(c.personal_line, c)) ?? 0) < 2);
  if (specific.length < contacts.length) drop("why_them is the same as another row", contacts.length - specific.length);

  const total = rows.length - 1;
  if (total > 0 && invalid / total > MAX_INVALID_SHARE) {
    return { ...empty(`${invalid} of ${total} rows are not valid email addresses. That is usually the wrong file, so nothing was imported.`), invalid };
  }
  return { contacts: specific, invalid, dropped, emDashesReplaced, error: null };
}
