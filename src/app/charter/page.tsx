import { ComingSoon } from "@/components/coming-soon";

export default function CharterPage() {
  return (
    <ComingSoon
      phase="Setup · step 2"
      title="Charter, rubric & deal structures"
      summary="What we decided in person, turned into criteria the AI can apply to every deal. Revisit any time."
      steps={[
        "Record the group's decisions as a written charter: mission, thesis and ground rules",
        "Generate hard screens and weighted criteria with plain descriptions of low, middle and high scores",
        "Keep a reference list of deal structures (revenue share, convertible notes, preferred equity, hybrids, debt) and when each fits",
      ]}
    />
  );
}
