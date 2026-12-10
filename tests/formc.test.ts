import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { needsOcr } from "@/lib/deal-pages";
import { parseFormC, thingsToCheck, totalDebt } from "@/lib/formc";

const xml = readFileSync(new URL("./fixtures/form-c.xml", import.meta.url), "utf8");

describe("parseFormC", () => {
  const f = parseFormC(xml);

  it("reads the offering, including namespaced tags and entities", () => {
    expect(f).toMatchObject({
      cik: "0009999999",
      name: "Made-Up Bread & Butter LLC",
      city: "Newport",
      state: "VA",
      securityType: "Revenue Share Agreement",
      targetAmount: 50000,
      maximumAmount: 124000,
    });
  });

  it("reads exact numbers, and leaves missing ones empty rather than zero", () => {
    expect(f.netIncome).toEqual({ latest: -174314.04, prior: null });
    expect(f.revenue.latest).toBe(1018);
    expect(f.taxesPaid).toEqual({ latest: null, prior: null });
    expect(totalDebt(f)).toBe(185724);
  });

  it("rejects other files", () => {
    expect(() => parseFormC("<html><body>Not a filing</body></html>")).toThrow(/Form C/);
  });
});

describe("thingsToCheck", () => {
  it("lists what the fixed rules find", () => {
    expect(thingsToCheck(parseFormC(xml))).toEqual([
      "The business is in VA, not New York.",
      "The company was 23 months old when it filed.",
      "It lost $174,314 on $1,018 of revenue last year.",
      "Year-end cash ($1,149) was less than one month of last year's loss.",
      "Debt ($185,724) is more than total assets ($145,993).",
    ]);
  });

  it("stays quiet for an older, profitable New York business", () => {
    const f = parseFormC(xml);
    const healthy = {
      ...f,
      state: "NY",
      organizedOn: "01-01-2015",
      netIncome: { latest: 20000, prior: 10000 },
      longTermDebt: { latest: 1000, prior: 0 },
    };
    expect(thingsToCheck(healthy)).toEqual([]);
  });
});

describe("needsOcr", () => {
  it("is true for blank pages and stray marks, false for real text", () => {
    expect(needsOcr("  \n 3 ")).toBe(true);
    expect(needsOcr("The company intends to use the proceeds for working capital.")).toBe(false);
  });
});
