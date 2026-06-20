import type { PrimitiveType } from "../../types";
import type { StepProps } from "./types";
import { StepHeader, NavButtons } from "./StepIdentity";

const ALL_PRIMITIVES: { type: PrimitiveType; label: string; desc: string; icon: string }[] = [
  { type: "instructions", label: "Instructions", desc: "Coding guidelines applied to matching file globs", icon: "📋" },
  { type: "skills", label: "Skills", desc: "Slash commands that extend the AI assistant", icon: "⚡" },
  { type: "agents", label: "Agents", desc: "Autonomous agent definitions (*.agent.md)", icon: "🤖" },
  { type: "prompts", label: "Prompts", desc: "Reusable prompt templates (*.prompt.md)", icon: "💬" },
  { type: "hooks", label: "Hooks", desc: "Event-driven shell hook definitions (Claude Code only)", icon: "🪝" },
];

export default function StepSelectPrimitives({ state, dispatch, onNext, onBack }: StepProps) {
  const selected = state.selectedPrimitives;
  const primitives = state.deploymentTarget === "claude"
    ? ALL_PRIMITIVES
    : ALL_PRIMITIVES.filter((p) => p.type !== "hooks");

  function toggle(type: PrimitiveType) {
    const next = selected.includes(type)
      ? selected.filter((t) => t !== type)
      : [...selected, type];
    dispatch({ type: "SET_SELECTED_PRIMITIVES", primitives: next });
  }

  return (
    <div>
      <StepHeader
        title="Select Primitives"
        subtitle="Choose which primitive types to include in your package. Select at least one."
      />
      <div className="card" style={{ marginTop: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
          {primitives.map(({ type, label, desc, icon }) => {
            const active = selected.includes(type);
            return (
              <button
                key={type}
                onClick={() => toggle(type)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "14px 16px",
                  background: active ? "var(--green-glow)" : "var(--bg-input)",
                  border: `1px solid ${active ? "var(--green)" : "var(--border)"}`,
                  borderRadius: 6,
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.15s",
                }}
              >
                <span style={{ fontSize: 22, lineHeight: 1 }}>{icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: active ? "var(--green)" : "var(--text)",
                    marginBottom: 2,
                  }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{desc}</div>
                </div>
                <span style={{
                  width: 18,
                  height: 18,
                  borderRadius: 3,
                  border: `2px solid ${active ? "var(--green)" : "var(--border)"}`,
                  background: active ? "var(--green)" : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  color: "#000",
                  flexShrink: 0,
                }}>
                  {active && "✓"}
                </span>
              </button>
            );
          })}
        </div>

        <NavButtons
          onBack={onBack}
          onNext={onNext}
          nextDisabled={selected.length === 0}
        />
      </div>
    </div>
  );
}
