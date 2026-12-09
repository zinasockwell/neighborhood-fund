// The people in our group. Each member's `id` never changes: it's what their
// saved answers will be filed under. `name` is what the app shows.
// To add someone, add a line here and redeploy.

export type Member = { id: string; name: string };

export const MEMBERS: Member[] = [
  { id: "zina", name: "Zina" },
  { id: "malek", name: "Malek" },
  { id: "jeremy", name: "Jeremy" },
  { id: "costis", name: "Costis" },
];

export function findMember(id: string | undefined): Member | undefined {
  return MEMBERS.find((m) => m.id === id);
}
