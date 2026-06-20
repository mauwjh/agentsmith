import { useEffect, useReducer, useState } from "react";
import type { WizardState, WizardStep } from "./types";
import { STEPS, STEP_LABELS } from "./types";
import type { Action } from "./components/wizard/actions";
import StepIndicator from "./components/StepIndicator";
import StepAuth from "./components/wizard/StepAuth";
import StepIdentity from "./components/wizard/StepIdentity";
import StepSelectPrimitives from "./components/wizard/StepSelectPrimitives";
import StepDefinePrimitives from "./components/wizard/StepDefinePrimitives";
import StepDependencies from "./components/wizard/StepDependencies";
import StepScripts from "./components/wizard/StepScripts";
import StepDeploymentTarget from "./components/wizard/StepDeploymentTarget";
import StepReview from "./components/wizard/StepReview";

function reducer(state: WizardState, action: Action): WizardState {
  switch (action.type) {
    case "SET_USER": return { ...state, user: action.user };
    case "SET_IDENTITY": return { ...state, name: action.name, version: action.version, description: action.description, author: action.author };
    case "SET_SELECTED_PRIMITIVES": return { ...state, selectedPrimitives: action.primitives };
    case "SET_INSTRUCTIONS": return { ...state, instructions: action.instructions };
    case "SET_SKILLS": return { ...state, skills: action.skills };
    case "SET_COMMUNITY_SKILLS": return { ...state, selectedCommunitySkills: action.skills };
    case "SET_AGENTS": return { ...state, agents: action.agents };
    case "SET_PROMPTS": return { ...state, prompts: action.prompts };
    case "SET_HOOKS": return { ...state, hooks: action.hooks };
    case "SET_APM_DEPS": return { ...state, apmDependencies: action.deps };
    case "SET_MCP_DEPS": return { ...state, mcpDependencies: action.deps };
    case "SET_SCRIPTS": return { ...state, scripts: action.scripts };
    case "SET_TARGET": return {
      ...state,
      deploymentTarget: action.target,
      selectedPrimitives: action.target !== "claude"
        ? state.selectedPrimitives.filter((p) => p !== "hooks")
        : state.selectedPrimitives,
      hooks: action.target !== "claude" ? [] : state.hooks,
    };
  }
}

const initial: WizardState = {
  user: null,
  name: "",
  version: "0.1.0",
  description: "",
  author: "",
  selectedPrimitives: [],
  instructions: [],
  skills: [],
  selectedCommunitySkills: [],
  agents: [],
  prompts: [],
  hooks: [],
  apmDependencies: [],
  mcpDependencies: [],
  scripts: {},
  deploymentTarget: "claude",
};

export default function App() {
  const [state, dispatch] = useReducer(reducer, initial);
  const [stepIndex, setStepIndex] = useState(0);

  const currentStep = STEPS[stepIndex] as WizardStep;

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#/auth/callback")) return;
    const params = new URLSearchParams(hash.split("?")[1] ?? "");
    const token = params.get("token");
    const username = params.get("username");
    if (token && username) {
      dispatch({
        type: "SET_USER",
        user: {
          token,
          username,
          name: params.get("name") ?? username,
          email: params.get("email") ?? "",
          avatar: params.get("avatar") ?? "",
        },
      });
      dispatch({
        type: "SET_IDENTITY",
        name: "",
        version: "0.1.0",
        description: "",
        author: params.get("name") ?? username,
      });
      window.history.replaceState(null, "", window.location.pathname);
      setStepIndex(1);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function advance() { setStepIndex((i) => Math.min(i + 1, STEPS.length - 1)); }
  function back() { setStepIndex((i) => Math.max(i - 1, 0)); }

  const stepProps = { state, dispatch, onNext: advance, onBack: back };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Header />
      <StepIndicator steps={STEPS} labels={STEP_LABELS} currentIndex={stepIndex} />
      <main style={{ flex: 1, display: "flex", justifyContent: "center", padding: "32px 16px" }}>
        <div style={{ width: "100%", maxWidth: 760 }}>
          {currentStep === "auth" && <StepAuth {...stepProps} />}
          {currentStep === "identity" && <StepIdentity {...stepProps} />}
          {currentStep === "deployment-target" && <StepDeploymentTarget {...stepProps} />}
          {currentStep === "select-primitives" && <StepSelectPrimitives {...stepProps} />}
          {currentStep === "define-primitives" && <StepDefinePrimitives {...stepProps} />}
          {currentStep === "dependencies" && <StepDependencies {...stepProps} />}
          {currentStep === "scripts" && <StepScripts {...stepProps} />}
          {currentStep === "review" && <StepReview {...stepProps} />}
        </div>
      </main>
    </div>
  );
}

function Header() {
  return (
    <header style={{
      display: "flex",
      alignItems: "center",
      gap: 12,
      padding: "16px 24px",
      borderBottom: "1px solid var(--border)",
      background: "var(--bg-card)",
    }}>
      <span style={{ color: "var(--green)", fontSize: 20, fontWeight: 700 }}>⬡ APM</span>
      <span style={{ color: "var(--text-dim)", fontSize: 13 }}>Agent Package Manager Wizard</span>
    </header>
  );
}
