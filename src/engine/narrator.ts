import type { EvidenceBundle } from "./pack";
import type { Ranking } from "./types";
export interface Narration {
  mode: "mock" | "model";
  text: string;
  citations: string[];
}
export interface Narrator {
  narrate(
    bundle: EvidenceBundle,
    ranking: Ranking,
  ): Narration | Promise<Narration>;
}
export class MockNarrator implements Narrator {
  narrate(bundle: EvidenceBundle, ranking: Ranking): Narration {
    const top = ranking.suspects[0];
    const citations = bundle.items
      .filter((i) => i.component === top?.component)
      .slice(0, 3)
      .map((i) => i.id);
    return {
      mode: "mock",
      citations,
      text:
        top && citations.length
          ? `${top.component} is the leading suspect for ${top.kind.replaceAll("_", " ")}. The available evidence ${citations.map((id) => `[${id}]`).join(" ")} supports investigation of this component. ${ranking.confidence >= 0.7 ? "The simulated PR gate is open; validate before applying any change." : "Confidence is below the PR threshold. Route this incident to a human."}`
          : "Insufficient packed evidence to name a supported suspect. Route to human.",
    };
  }
}
