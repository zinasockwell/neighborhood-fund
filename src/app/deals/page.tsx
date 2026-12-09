import { ComingSoon } from "@/components/coming-soon";

export default function DealsPage() {
  return (
    <ComingSoon
      phase="Each deal · step 3"
      title="Deal analysis"
      summary="Upload a business's Form C (or paste its EDGAR link) and get a one-page memo scored against our rubric."
      steps={[
        "Extract raise amount, terms, revenue, debt, use of proceeds and disclosed risks",
        "Score against our rubric with a page number and quote behind every score, and check each quote against the PDF",
        "Suggest alternative deal structures and draft questions for the founder",
      ]}
    />
  );
}
