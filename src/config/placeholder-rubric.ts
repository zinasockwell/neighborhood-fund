import type { Rubric } from "@/lib/rubric";

// Used only until the group drafts its own rubric from the charter. These are
// generic stand-ins, not anything the group has agreed to.
const basis = "Placeholder, not from our charter";

export const PLACEHOLDER_RUBRIC: Rubric = {
  hardScreens: [{ name: "Local", rule: "The business operates in New York City.", basis }],
  criteria: [
    {
      name: "Financial health",
      description: "Revenue, profit or loss, cash on hand and debt.",
      weight: 30,
      low: "Large losses, very little cash, or debt greater than assets.",
      mid: "Real revenue, modest losses, manageable debt.",
      high: "Profitable, with cash to cover several months.",
      lookIn: "Financial statements",
      basis,
    },
    {
      name: "Repayment terms",
      description: "What investors get back, how and when.",
      weight: 25,
      low: "Return depends on a sale or uncertain growth, with no timeline.",
      mid: "A defined payback, but slow or dependent on strong growth.",
      high: "A clear payback cap or rate and a realistic schedule from current revenue.",
      lookIn: "Offering terms",
      basis,
    },
    {
      name: "Use of proceeds",
      description: "How specifically the money will be spent.",
      weight: 15,
      low: "Vague, such as general corporate purposes only.",
      mid: "Broad categories with some amounts.",
      high: "Itemized amounts tied to earning revenue.",
      lookIn: "Use of proceeds",
      basis,
    },
    {
      name: "Business traction",
      description: "Evidence that customers pay for the product or service.",
      weight: 15,
      low: "Little or no paying business yet.",
      mid: "Some paying customers, early growth.",
      high: "Established, repeat paying customers.",
      lookIn: "Business description",
      basis,
    },
    {
      name: "Conflicts and management risk",
      description: "Related-party loans, conflicts of interest and dependence on one person.",
      weight: 15,
      low: "Material conflicts or related-party debts and one key person.",
      mid: "Some conflicts or dependence, disclosed and limited.",
      high: "Experienced team and no material conflicts.",
      lookIn: "Management and ownership",
      basis,
    },
  ],
  founderQuestions: [],
};
