import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  member: vi.fn(),
  saveDeal: vi.fn(),
  getDeal: vi.fn(),
  saveDocument: vi.fn(),
}));
vi.mock("@/lib/member", () => ({ getCurrentMember: mocks.member }));
vi.mock("@/lib/deals", () => ({ saveDeal: mocks.saveDeal, getDeal: mocks.getDeal, saveDocument: mocks.saveDocument }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { addDocument, createDeal } from "@/app/deals/actions";

const xml = readFileSync(new URL("./fixtures/form-c.xml", import.meta.url), "utf8");
const doc = { name: "document_1.pdf", pages: [{ text: "Hello", method: "ocr" as const, confidence: 90 }] };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.member.mockResolvedValue({ id: "tester", name: "Tester" });
  mocks.saveDeal.mockResolvedValue(7);
  mocks.getDeal.mockResolvedValue({ id: 7 });
});

describe("createDeal", () => {
  it("saves facts parsed on the server", async () => {
    expect(await createDeal(xml)).toEqual({ ok: true, id: 7 });
    expect(mocks.saveDeal).toHaveBeenCalledWith("tester", expect.objectContaining({ cik: "0009999999" }));
  });

  it("refuses signed-out users, other files and huge input", async () => {
    expect(await createDeal("<xml/>")).toMatchObject({ ok: false });
    expect(await createDeal("x".repeat(300_000))).toMatchObject({ ok: false });
    mocks.member.mockResolvedValue(undefined);
    expect(await createDeal(xml)).toMatchObject({ ok: false });
    expect(mocks.saveDeal).not.toHaveBeenCalled();
  });
});

describe("addDocument", () => {
  it("saves a document to an existing deal", async () => {
    expect(await addDocument(7, doc)).toEqual({ ok: true });
    expect(mocks.saveDocument).toHaveBeenCalledWith(7, doc);
  });

  it("refuses empty documents, unknown deals and signed-out users", async () => {
    expect(await addDocument(7, { name: "a.pdf", pages: [] })).toMatchObject({ ok: false });
    mocks.getDeal.mockResolvedValue(undefined);
    expect(await addDocument(8, doc)).toMatchObject({ ok: false });
    mocks.member.mockResolvedValue(undefined);
    expect(await addDocument(7, doc)).toMatchObject({ ok: false });
    expect(mocks.saveDocument).not.toHaveBeenCalled();
  });
});
