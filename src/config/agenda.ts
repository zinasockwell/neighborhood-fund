import type { Agenda } from "@/lib/summary-ai";

// Agenda items the group has decided to always include, whatever the AI drafts.
// They are added when the summary is shown, so they also appear on summaries
// generated before the item existed, and as decision boxes on the charter.
export const FIXED_AGENDA_ITEMS: Agenda["agenda"] = [
  {
    title: "Get everyone up to speed on investing",
    question:
      "Everyone does the Khan Academy overview module before we decide anything. Which parts, and by when?",
    whyItMatters:
      "Experience varies, and a shared baseline helps everyone take part in the decisions that follow.",
    basedOn: ["experience"],
  },
];
