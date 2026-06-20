import { useState } from "react";
import type { StepProps } from "./types";
import { StepHeader, NavButtons } from "./StepIdentity";

export default function StepScripts({ state, dispatch, onNext, onBack }: StepProps) {
  const [key, setKey] = useState("");
  const [val, setVal] = useState("");

  function add() {
    if (!key.trim() || !val.trim()) return;
    dispatch({ type: "SET_SCRIPTS", scripts: { ...state.scripts, [key.trim()]: val.trim() } });
    setKey("");
    setVal("");
  }

  function remove(k: string) {
    const next = { ...state.scripts };
    delete next[k];
    dispatch({ type: "SET_SCRIPTS", scripts: next });
  }

  const entries = Object.entries(state.scripts);

  return (
    <div>
      <StepHeader
        title="Scripts"
        subtitle='Optional. Define apm run commands (e.g. "apm run lint").'
      />
      <div className="card" style={{ marginTop: 24 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto", gap: 8, marginBottom: 16 }}>
          <input
            style={{ background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "7px 10px", fontFamily: "var(--mono)", fontSize: 13 }}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="script-name"
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <input
            style={{ background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "7px 10px", fontFamily: "var(--mono)", fontSize: 13 }}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder="command to run"
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <button className="btn btn-ghost" onClick={add}>Add</button>
        </div>

        {entries.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: 12, marginBottom: 16 }}>No scripts defined (optional)</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
            {entries.map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: "var(--bg-input)", borderRadius: 4, border: "1px solid var(--border)" }}>
                <span style={{ fontSize: 12 }}>
                  <code style={{ color: "var(--green)" }}>{k}</code>
                  <span style={{ color: "var(--text-muted)", margin: "0 8px" }}>→</span>
                  <code style={{ color: "var(--text-dim)" }}>{v}</code>
                </span>
                <button className="btn btn-danger" style={{ padding: "2px 8px", fontSize: 11 }} onClick={() => remove(k)}>✕</button>
              </div>
            ))}
          </div>
        )}

        <NavButtons onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}
