import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  member: undefined as { id: string; name: string } | undefined,
  getDeal: vi.fn(),
  addView: vi.fn(),
  addNote: vi.fn(),
}));
vi.mock("@/lib/member", () => ({ getCurrentMember: async () => mocks.member }));
vi.mock("@/lib/deals", () => ({ getDeal: mocks.getDeal }));
vi.mock("@/lib/decisions", () => ({ addView: mocks.addView, addNote: mocks.addNote }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { saveGroupNote, saveMyView } from "@/app/deals/[id]/decision-actions";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const view = { dealId: "7", stance: "invest", reason: "Fair terms", amount: "100" };
const note = { dealId: "7", outcome: "pass", summary: "Too risky" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.member = { id: "malek", name: "Malek" };
  mocks.getDeal.mockResolvedValue({ id: 7 });
});

describe("saveMyView", () => {
  it("files the view under the signed-in member", async () => {
    expect(await saveMyView({}, form(view))).toEqual({ saved: true });
    expect(mocks.addView).toHaveBeenCalledWith(7, "malek", { stance: "invest", reason: "Fair terms", amount: 100 });
  });

  it("ignores a member id sent by the browser", async () => {
    await saveMyView({}, form({ ...view, memberId: "zina", member_id: "zina" }));
    expect(mocks.addView.mock.calls[0][1]).toBe("malek");
  });

  it("refuses signed-out users, bad input and unknown deals", async () => {
    expect((await saveMyView({}, form({ ...view, reason: "" }))).errors?.reason).toBeTruthy();
    mocks.getDeal.mockResolvedValue(undefined);
    expect((await saveMyView({}, form(view))).failed).toMatch(/no longer exists/);
    mocks.member = undefined;
    expect((await saveMyView({}, form(view))).failed).toMatch(/Pick your name/);
    expect(mocks.addView).not.toHaveBeenCalled();
  });

  it("reports a database failure without claiming success", async () => {
    mocks.addView.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect(await saveMyView({}, form(view))).toEqual({ failed: "Couldn't save. Please try again." });
  });
});

describe("saveGroupNote", () => {
  it("records the group's decision by any signed-in member", async () => {
    expect(await saveGroupNote({}, form(note))).toEqual({ saved: true });
    expect(mocks.addNote).toHaveBeenCalledWith(7, "malek", { outcome: "pass", summary: "Too risky", dissent: "" });
  });

  it("refuses signed-out users and incomplete notes", async () => {
    expect((await saveGroupNote({}, form({ ...note, summary: "" }))).errors?.summary).toBeTruthy();
    mocks.member = undefined;
    expect((await saveGroupNote({}, form(note))).failed).toMatch(/Pick your name/);
    expect(mocks.addNote).not.toHaveBeenCalled();
  });
});
