// Where the questionnaire chat points people who ask a question. Written by
// hand and checked by opening each link: the chat never explains things itself,
// it only picks from this list. Edit freely, but open any link you add first.
// `about` is a plain description of what the page covers, used to match
// questions to pages.

export type Source = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  about: string;
};

export const SOURCES: Source[] = [
  {
    id: "regcf-bulletin",
    title: "Updated Investor Bulletin: Regulation Crowdfunding for Investors",
    publisher: "SEC Investor.gov",
    url: "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated-11",
    about: "How investing through crowdfunding works: funding portals, risks, resale restrictions, valuation of private companies.",
  },
  {
    id: "regcf-limits",
    title: "Updated Investor Bulletin: Crowdfunding Investment Limits Increase",
    publisher: "SEC Investor.gov",
    url: "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-53",
    about: "How much a person is allowed to invest in crowdfunding offerings in a year.",
  },
  {
    id: "safe-bulletin",
    title: "Investor Bulletin: Be Cautious of SAFEs in Crowdfunding",
    publisher: "SEC Investor.gov",
    url: "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-52",
    about: "What a SAFE (simple agreement for future equity) is and why it may never convert into shares.",
  },
  {
    id: "finra-crowdfunding",
    title: "Crowdfunding: What Investors Should Know",
    publisher: "FINRA",
    url: "https://www.finra.org/investors/insights/crowdfunding/investors-should-know",
    about: "Risks of crowdfunding investments: losing everything, hard to sell, fraud, cancellation rights, what to check first.",
  },
  {
    id: "asset-allocation",
    title: "Asset Allocation and Diversification",
    publisher: "SEC Investor.gov",
    url: "https://www.investor.gov/introduction-investing/getting-started/asset-allocation",
    about: "Risk and return, spreading money across investments, time horizon and risk tolerance.",
  },
  {
    id: "investing-intro",
    title: "Introduction to Investing",
    publisher: "SEC Investor.gov",
    url: "https://www.investor.gov/introduction-investing",
    about: "Starting point for investing basics: types of investments, goals, how to get started.",
  },
  {
    id: "khan-core-finance",
    title: "Finance and capital markets",
    publisher: "Khan Academy",
    url: "https://www.khanacademy.org/economics-finance-domain/core-finance",
    about: "Free course on interest, stocks, bonds, how companies raise money and how markets work.",
  },
  {
    id: "khan-stocks-bonds",
    title: "Stocks and bonds (Unit 6)",
    publisher: "Khan Academy",
    url: "https://www.khanacademy.org/economics-finance-domain/core-finance/stock-and-bonds",
    about: "Equity versus debt, how companies raise capital, the life cycle of a company from startup funding onward, dilution.",
  },
  {
    id: "sba-plan",
    title: "Plan your business",
    publisher: "U.S. Small Business Administration",
    url: "https://www.sba.gov/counseling/plan-your-business/",
    about: "The early stage of a small business: market research, business plan, startup costs, funding.",
  },
  {
    id: "sba-grow",
    title: "Grow your business",
    publisher: "U.S. Small Business Administration",
    url: "https://www.sba.gov/counseling/grow-your-business/",
    about: "The growth stage of a small business: new funding, locations and customers.",
  },
  {
    id: "fed-sbcs",
    title: "Small Business Credit Survey",
    publisher: "Federal Reserve Banks",
    url: "https://www.fedsmallbusiness.org/reports/survey",
    about: "Yearly survey data on how small businesses are doing and how they get financing and debt.",
  },
  {
    id: "sec-dera-regcf",
    title: "Analysis of Crowdfunding (PDF)",
    publisher: "SEC Division of Economic and Risk Analysis",
    url: "https://www.sec.gov/files/dera-reg-cf-2505.pdf",
    about: "SEC staff statistics on Regulation Crowdfunding offerings and what happened to the companies, including acquisitions and later funding.",
  },
  {
    id: "sec-regcf-report",
    title: "Report to the Commission: Regulation Crowdfunding (PDF)",
    publisher: "SEC",
    url: "https://www.sec.gov/files/regulation-crowdfunding-2019_0.pdf",
    about: "SEC staff review of how Regulation Crowdfunding has worked, including what data exists on investor returns.",
  },
  {
    id: "kauffman-vc",
    title: "We Have Met the Enemy… and He Is Us (PDF)",
    publisher: "Kauffman Foundation",
    url: "https://www.kauffman.org/wp-content/uploads/2012/05/we_have_met_the_enemy_venture_capital_report_kauffman_foundation.pdf",
    about: "Research on how venture capital funds actually performed against public markets. About venture funds, not local small businesses.",
  },
];

export const findSource = (id: string) => SOURCES.find((s) => s.id === id);
