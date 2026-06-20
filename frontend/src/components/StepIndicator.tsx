import type { WizardStep } from "../types";

interface Props {
  steps: WizardStep[];
  labels: Record<WizardStep, string>;
  currentIndex: number;
}

export default function StepIndicator({ steps, labels, currentIndex }: Props) {
  return (
    <nav style={{
      display: "flex",
      alignItems: "center",
      gap: 0,
      padding: "12px 24px",
      background: "var(--bg-card)",
      borderBottom: "1px solid var(--border)",
      overflowX: "auto",
    }}>
      {steps.map((step, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <div key={step} style={{ display: "flex", alignItems: "center" }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 8px",
              borderRadius: 4,
              background: active ? "var(--green-glow)" : "transparent",
              border: `1px solid ${active ? "var(--green)" : "transparent"}`,
              whiteSpace: "nowrap",
            }}>
              <span style={{
                width: 20,
                height: 20,
                borderRadius: "50%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 10,
                fontWeight: 700,
                background: done ? "var(--green)" : active ? "var(--green-dim)" : "var(--border)",
                color: done || active ? "#000" : "var(--text-muted)",
                flexShrink: 0,
              }}>
                {done ? "✓" : i + 1}
              </span>
              <span style={{
                fontSize: 11,
                color: active ? "var(--green)" : done ? "var(--text-dim)" : "var(--text-muted)",
                fontWeight: active ? 600 : 400,
              }}>
                {labels[step]}
              </span>
            </div>
            {i < steps.length - 1 && (
              <span style={{ color: "var(--text-muted)", fontSize: 10, margin: "0 2px" }}>›</span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
