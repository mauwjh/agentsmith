import type { WizardState } from "../../types";
import type { Action } from "./actions";

export interface StepProps {
  state: WizardState;
  dispatch: (action: Action) => void;
  onNext: () => void;
  onBack: () => void;
}
