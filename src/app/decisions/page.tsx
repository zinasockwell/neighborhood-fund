import { ComingSoon } from "@/components/coming-soon";

export default function DecisionsPage() {
  return (
    <ComingSoon
      phase="Each deal · step 4"
      title="Decision log"
      summary="Where the group came out on each deal and why, including who disagreed."
      steps={[
        "Record the discussion outcome and dissent for each deal",
        "Track each member's own decision to invest (made individually through the portal)",
        "Compare each business's annual Form C-AR against our original thesis",
      ]}
    />
  );
}
