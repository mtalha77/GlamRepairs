import { strict as assert } from "node:assert";
import { test } from "node:test";

import { mapRows } from "./csv.ts";

const H = ["audience", "first_name", "last_name", "role_title", "email", "company", "website", "source_url", "second_source_url", "why_them", "notes"];
const row = (o: Partial<Record<string, string>>) => H.map((h) => o[h] ?? "");
const base = {
  audience: "brand",
  first_name: "Sana",
  role_title: "Founder",
  email: "sana@conatural.pk",
  company: "Conatural",
  website: "https://conatural.pk",
  source_url: "https://conatural.pk/about",
  why_them: "Conatural moved the rosehip serum into a 30ml size this autumn.",
};

test("the template's website column is not mistaken for source_url", () => {
  const r = mapRows([H, row(base)], "PK", "brand");
  assert.equal(r.error, null);
  assert.equal(r.contacts[0].source_url, "https://conatural.pk/about");
  assert.equal(r.contacts[0].custom.website, "https://conatural.pk");
  assert.equal(r.contacts[0].personal_line, base.why_them);
  assert.equal(r.contacts[0].country_code, "PK");
});

test("required fields drop the row, with the reason counted", () => {
  const r = mapRows(
    [
      H,
      row({ ...base, email: "a@x.pk", first_name: "" }),
      row({ ...base, email: "b@x.pk", role_title: "" }),
      row({ ...base, email: "c@x.pk", company: "" }),
      row({ ...base, email: "d@x.pk", source_url: "" }),
      row({ ...base, email: "e@x.pk", why_them: "" }),
      row({ ...base, email: "f@x.pk", audience: "practitioner" }),
      row({ ...base, email: "g@x.pk", audience: "practitioner", company: "", why_them: "Your clinic page lists barrier repair." }),
    ],
    "PK",
    "brand",
  );
  assert.equal(r.contacts.length, 0);
  assert.deepEqual(r.dropped, {
    "no first name": 1,
    "no role title": 1,
    "no company (brands)": 1,
    "no source URL": 1,
    "no why_them": 1,
    "audience is not this list's": 2,
  });
});

test("a why_them that fits another row is dropped from both", () => {
  const r = mapRows(
    [
      H,
      row({ ...base, email: "a@one.pk", company: "One", why_them: "I love One and your products are amazing." }),
      row({ ...base, email: "b@two.pk", company: "Two", why_them: "I love Two and your products are amazing!" }),
      row(base),
    ],
    "PK",
    "brand",
  );
  assert.equal(r.contacts.length, 1);
  assert.equal(r.contacts[0].email, "sana@conatural.pk");
  assert.equal(r.dropped["why_them is the same as another row"], 2);
});

test("em dashes in why_them become commas; experts are practitioners", () => {
  const r = mapRows(
    [H, row({ ...base, audience: "expert", company: "", why_them: "You posted about TikTok routines — that is most of what we read." })],
    "PK",
    "practitioner",
  );
  assert.equal(r.contacts[0].audience, "practitioner");
  assert.equal(r.contacts[0].personal_line, "You posted about TikTok routines, that is most of what we read.");
  assert.equal(r.emDashesReplaced, 1);
});

test("a file without the required columns is refused", () => {
  const r = mapRows([["email", "name"], ["a@b.pk", "A"]], "PK", "brand");
  assert.match(r.error ?? "", /Missing columns/);
});
