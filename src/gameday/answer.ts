import type { FaultKind } from "../engine/types";
export interface AnswerKey {
  instrumentPeers?: boolean;
  rootComponent: string;
  kind: FaultKind;
  onset: string;
  note: string;
}
