import { test } from "node:test";
import assert from "node:assert/strict";
import { en } from "../constants/en.ts";
import { ar } from "../constants/ar.ts";
import { fr } from "../constants/fr.ts";
import { formatDzd, formatPhone, isolate, ltr } from "../lib/utils.ts";
import { inAlgeria } from "../lib/area.server.ts";

test("all rider translations preserve the English placeholders", () => {
  const slots = (s) => s.match(/\{\w+\}/g)?.sort() ?? [];
  for (const dictionary of [ar, fr]) {
    assert.deepEqual(Object.keys(dictionary).sort(), Object.keys(en).sort());
    for (const [key, value] of Object.entries(dictionary)) {
      assert.ok(value.trim(), key);
      assert.deepEqual(slots(value), slots(en[key]), key);
    }
  }
});
test("DZD, Algerian phone and mixed-script isolation", () => {
  for (const locale of ["ar-DZ-u-nu-latn", "fr-DZ", "en-DZ"])
    assert.equal(ltr(formatDzd(330, locale)), "\u2066330 DZD\u2069");
  for (const phone of ["0550123456", "00213 550-12-34-56", "+213550123456"])
    assert.equal(formatPhone(phone), "+213 550 12 34 56");
  assert.equal(isolate("الجزائر Alger"), "\u2068الجزائر Alger\u2069");
});
test("Algerian service area includes Algiers, Oran and Tamanrasset but excludes Tunis and open water", () => {
  for (const [latitude, longitude, expected] of [
    [36.77, 3.06, true],
    [35.69, -0.64, true],
    [22.79, 5.52, true],
    [36.8, 10.18, false],
    [37.8, 3, false],
  ])
    assert.equal(inAlgeria({ latitude, longitude }), expected);
});
