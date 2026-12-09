import { ComingSoon } from "@/components/coming-soon";

export default function QuestionnairePage() {
  return (
    <ComingSoon
      phase="Setup · step 1"
      title="Member questionnaire"
      summary="Each member answers the same questions privately. Answers are only shown to the group in aggregate, without names."
      steps={[
        "Collect each member's goals, risk tolerance, time horizon, check size, sectors and definition of local",
        "Sort answers into where we agree, where we differ and what nobody addressed",
        "Draft a prioritized agenda with one concrete question per disagreement for our meeting",
      ]}
    />
  );
}
