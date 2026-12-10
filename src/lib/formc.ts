// Reads a Form C cover form (primary_doc.xml from EDGAR). These are the numbers
// the company certified to the SEC, so code reads them exactly; no AI involved.

export type Years = { latest: number | null; prior: number | null };

export type FormC = {
  cik: string;
  name: string;
  filingType: string;
  city: string;
  state: string;
  website: string;
  legalForm: string;
  organizedOn: string; // MM-DD-YYYY, as filed
  signedOn: string; // MM-DD-YYYY
  portal: string;
  portalFee: string;
  securityType: string;
  targetAmount: number | null;
  maximumAmount: number | null;
  deadline: string;
  employees: number | null;
  totalAssets: Years;
  cash: Years;
  receivables: Years;
  shortTermDebt: Years;
  longTermDebt: Years;
  revenue: Years;
  costOfGoods: Years;
  taxesPaid: Years;
  netIncome: Years;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function textOf(xml: string, tag: string): string {
  // Tags may carry a namespace prefix, e.g. <com:city>.
  const m = xml.match(new RegExp(`<(?:\\w+:)?${tag}>([^<]*)</(?:\\w+:)?${tag}>`));
  return m ? m[1].replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENTITIES[e]).trim() : "";
}

function numberOf(xml: string, tag: string): number | null {
  const raw = textOf(xml, tag);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function parseFormC(xml: string): FormC {
  const filingType = textOf(xml, "submissionType");
  const name = textOf(xml, "nameOfIssuer");
  const cik = textOf(xml, "filerCik");
  if (!filingType.startsWith("C") || !name || !/^\d+$/.test(cik)) {
    throw new Error("That doesn't look like a Form C cover file (primary_doc.xml).");
  }

  const years = (stem: string): Years => ({
    latest: numberOf(xml, `${stem}MostRecentFiscalYear`),
    prior: numberOf(xml, `${stem}PriorFiscalYear`),
  });
  const securityType = textOf(xml, "securityOfferedType");

  return {
    cik,
    name,
    filingType,
    city: textOf(xml, "city"),
    state: textOf(xml, "stateOrCountry"),
    website: textOf(xml, "issuerWebsite"),
    legalForm: textOf(xml, "legalStatusForm"),
    organizedOn: textOf(xml, "dateIncorporation"),
    signedOn: textOf(xml, "signatureDate"),
    portal: textOf(xml, "companyName"),
    portalFee: textOf(xml, "compensationAmount"),
    securityType: securityType === "Other" ? textOf(xml, "securityOfferedOtherDesc") || "Other" : securityType,
    targetAmount: numberOf(xml, "offeringAmount"),
    maximumAmount: numberOf(xml, "maximumOfferingAmount"),
    deadline: textOf(xml, "deadlineDate"),
    employees: numberOf(xml, "currentEmployees"),
    totalAssets: years("totalAsset"),
    cash: years("cashEqui"),
    receivables: years("actReceived"),
    shortTermDebt: years("shortTermDebt"),
    longTermDebt: years("longTermDebt"),
    revenue: years("revenue"),
    costOfGoods: years("costGoodsSold"),
    taxesPaid: years("taxPaid"),
    netIncome: years("netIncome"),
  };
}

export const money = (n: number | null) =>
  n === null ? "Not reported" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function totalDebt(f: FormC): number | null {
  const { latest: s } = f.shortTermDebt;
  const { latest: l } = f.longTermDebt;
  return s === null && l === null ? null : (s ?? 0) + (l ?? 0);
}

// "05-01-2024" -> Date
function filedDate(value: string): Date | null {
  const m = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? new Date(Date.UTC(Number(m[3]), Number(m[1]) - 1, Number(m[2]))) : null;
}

// Things worth a second look, worked out by fixed rules. Facts, not a verdict.
export function thingsToCheck(f: FormC): string[] {
  const out: string[] = [];
  const loss = f.netIncome.latest !== null && f.netIncome.latest < 0 ? -f.netIncome.latest : null;
  const cash = f.cash.latest;
  const debt = totalDebt(f);

  if (f.state && f.state !== "NY") out.push(`The business is in ${f.state}, not New York.`);

  const organized = filedDate(f.organizedOn);
  const signed = filedDate(f.signedOn);
  if (organized && signed) {
    const months = Math.floor((signed.getTime() - organized.getTime()) / (30.44 * 86_400_000));
    if (months < 36) out.push(`The company was ${months} months old when it filed.`);
  }

  if (loss !== null) out.push(`It lost ${money(loss)} on ${money(f.revenue.latest)} of revenue last year.`);
  if (loss !== null && cash !== null && cash < loss / 12) {
    out.push(`Year-end cash (${money(cash)}) was less than one month of last year's loss.`);
  }
  if (debt !== null && f.totalAssets.latest !== null && debt > f.totalAssets.latest) {
    out.push(`Debt (${money(debt)}) is more than total assets (${money(f.totalAssets.latest)}).`);
  }
  return out;
}
