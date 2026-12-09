// The member questionnaire. Edit questions here: wording, options and order.
// Each question's `id` is how answers are stored, so don't change an id once
// people have started answering (add a new question instead).

export type Question =
  | { id: string; type: "rank"; prompt: string; help?: string; items: string[] }
  | {
      id: string;
      type: "single";
      prompt: string;
      help?: string;
      options: string[];
      // Options run from "least" to "most", so we can say how far apart answers are.
      ordered?: boolean;
      // About money: the summary describes closeness in words and never names options.
      sensitive?: boolean;
    }
  | {
      id: string;
      type: "multi";
      prompt: string;
      help?: string;
      options: string[];
      otherText?: boolean; // adds a free-text box for anything not listed
    }
  | { id: string; type: "text"; prompt: string; help?: string };

export const QUESTIONS: Question[] = [
  {
    id: "goals",
    type: "rank",
    prompt: "Rank these goals in order of importance to you.",
    help: "Each rank can only be used once.",
    items: ["Financial return", "Community impact", "Learning how to invest"],
  },
  {
    id: "experience",
    type: "single",
    ordered: true,
    prompt: "How much investing experience do you have?",
    options: [
      "None",
      "Some, like a retirement account",
      "Active investor",
      "Have invested in private companies",
    ],
  },
  {
    id: "annual_amount",
    type: "single",
    ordered: true,
    sensitive: true,
    prompt: "How much do you expect to invest in total per year?",
    options: ["$0–500", "$500–2K", "$2K–5K", "$5K+"],
  },
  {
    id: "per_deal",
    type: "single",
    ordered: true,
    sensitive: true,
    prompt: "How much per deal?",
    options: ["$100–250", "$250–1K", "$1K+"],
  },
  {
    id: "loss_reaction",
    type: "single",
    ordered: true,
    prompt: "If a business failed and you lost your whole investment, how would you feel?",
    options: [
      "Expected, it's part of this",
      "Disappointed but fine",
      "Would change how I invest",
      "Would want to stop",
    ],
  },
  {
    id: "horizon",
    type: "single",
    ordered: true,
    prompt: "How long can your money be tied up?",
    options: ["Under 2 years", "2–5 years", "5+ years"],
  },
  {
    id: "return_target",
    type: "single",
    ordered: true,
    prompt: "What return would make a deal worth it to you?",
    options: ["Getting my money back", "Beating a savings account", "1.5×", "2× or more"],
  },
  {
    id: "stage",
    type: "single",
    ordered: true,
    prompt: "What stage of business are you comfortable with?",
    options: ["Pre-revenue startup", "Has revenue but not profitable", "Profitable 3+ years"],
  },
  {
    id: "local",
    type: "single",
    ordered: true,
    prompt: "What counts as “local”?",
    options: ["Walking distance", "Our neighborhood", "Our borough", "Anywhere in NYC"],
  },
  {
    id: "sectors",
    type: "multi",
    prompt: "Which sectors excite you?",
    help: "Pick as many as you like.",
    options: [
      "Food & drink",
      "Retail",
      "Health & wellness",
      "Services",
      "Arts & culture",
      "Childcare & education",
    ],
    otherText: true,
  },
  {
    id: "off_limits",
    type: "multi",
    prompt: "Anything off-limits?",
    options: ["Alcohol", "Cannabis", "Chains & franchises"],
    otherText: true,
  },
  {
    id: "decision_process",
    type: "single",
    prompt: "How should the group reach a view on a deal?",
    options: ["Consensus", "Majority", "Discuss, then each decides alone"],
  },
  {
    id: "anything_else",
    type: "text",
    prompt: "Anything else the group should know about how you think about this?",
  },
];
