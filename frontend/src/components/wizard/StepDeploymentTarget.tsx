import type { DeploymentTarget } from "../../types";
import type { StepProps } from "./types";
import { StepHeader, NavButtons } from "./StepIdentity";

const TARGETS: { value: DeploymentTarget; label: string; desc: string; dir: string }[] = [
  { value: "claude", label: "Claude Code", desc: "Deploy to .claude/ directory — for Anthropic Claude Code users", dir: ".claude/" },
  { value: "copilot", label: "GitHub Copilot", desc: "Deploy to .github/ directory — for GitHub Copilot users", dir: ".github/" },
  { value: "codex", label: "Codex", desc: "Deploy to .codex/ directory — for OpenAI Codex users", dir: ".codex/" },
];

export default function StepDeploymentTarget({ state, dispatch, onNext, onBack }: StepProps) {
  const selected = state.deploymentTarget;

  return (
    <div>
      <StepHeader
        title="Deployment Target"
        subtitle="Choose which AI assistant this package targets."
      />
      <div className="card" style={{ marginTop: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
          {TARGETS.map(({ value, label, desc, dir }) => {
            const active = selected === value;
            return (
              <button
                key={value}
                onClick={() => dispatch({ type: "SET_TARGET", target: value })}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "16px 18px",
                  background: active ? "var(--green-glow)" : "var(--bg-input)",
                  border: `1px solid ${active ? "var(--green)" : "var(--border)"}`,
                  borderRadius: 6,
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.15s",
                }}
              >
                <span style={{
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  border: `2px solid ${active ? "var(--green)" : "var(--border)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}>
                  {active && (
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green)", display: "block" }} />
                  )}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, color: active ? "var(--green)" : "var(--text)", marginBottom: 3 }}>{label}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{desc}</div>
                </div>
                <code style={{ fontSize: 11, color: "var(--text-muted)", background: "var(--border)", padding: "2px 6px", borderRadius: 3 }}>{dir}</code>
              </button>
            );
          })}
        </div>

        <NavButtons onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}
