import { describe, expect, it } from "vitest";
import { check } from "../../scripts/i18n-check.mjs";

const en = { a: { hello: "Hello {{name}}", count_one: "{{count}} item", count_other: "{{count}} items" } };

describe("i18n:check", () => {
  it("accepts matching keys with only the _other plural form", () => {
    expect(check(en, { a: { hello: "ສະບາຍດີ {{name}}", count_other: "{{count}} ລາຍການ" } }, "lo")).toEqual([]);
  });

  it("reports missing and extra keys", () => {
    const errors = check(en, { a: { count_other: "{{count}}" }, b: "x" }, "th");
    expect(errors).toContain('th: missing key "a.hello"');
    expect(errors).toContain('th: extra key "b" not in en');
  });

  it("reports placeholder differences", () => {
    const errors = check(en, { a: { hello: "สวัสดี {{user}}", count_other: "{{count}} รายการ" } }, "th");
    expect(errors).toEqual(['th: "a.hello" placeholders {user} differ from en {name}']);
  });
});
