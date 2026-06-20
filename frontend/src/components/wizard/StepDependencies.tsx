import { useState, type ReactNode } from "react";
import type { StepProps } from "./types";
import { StepHeader, NavButtons } from "./StepIdentity";

export default function StepDependencies({ state, dispatch, onNext, onBack }: StepProps) {
  const [apmInput, setApmInput] = useState("");
  const [mcpName, setMcpName] = useState("");
  const [mcpPkg, setMcpPkg] = useState("");

  function addApm() {
    const val = apmInput.trim();
    if (!val.includes("/")) return;
    if (state.apmDependencies.some((d) => d.repo === val)) return;
    dispatch({ type: "SET_APM_DEPS", deps: [...state.apmDependencies, { repo: val }] });
    setApmInput("");
  }

  function removeApm(repo: string) {
    dispatch({ type: "SET_APM_DEPS", deps: state.apmDependencies.filter((d) => d.repo !== repo) });
  }

  function addMcp() {
    if (!mcpName.trim() || !mcpPkg.trim()) return;
    dispatch({
      type: "SET_MCP_DEPS",
      deps: [...state.mcpDependencies, { name: mcpName.trim(), command: "npx", args: ["-y", mcpPkg.trim()] }],
    });
    setMcpName("");
    setMcpPkg("");
  }

  function removeMcp(name: string) {
    dispatch({ type: "SET_MCP_DEPS", deps: state.mcpDependencies.filter((d) => d.name !== name) });
  }

  return (
    <div>
      <StepHeader title="Dependencies" subtitle="Add APM packages and MCP servers your package depends on." />
      <div className="card" style={{ marginTop: 24 }}>

        <Section title="APM Packages">
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input
              className="field"
              style={{ flex: 1, background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "7px 10px" }}
              value={apmInput}
              onChange={(e) => setApmInput(e.target.value)}
              placeholder="owner/repo-name"
              onKeyDown={(e) => e.key === "Enter" && addApm()}
            />
            <button className="btn btn-ghost" onClick={addApm}>Add</button>
          </div>
          <DepList
            items={state.apmDependencies.map((d) => d.repo)}
            onRemove={removeApm}
            empty="No APM dependencies"
          />
        </Section>

        <Section title="MCP Servers" style={{ marginTop: 24 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, marginBottom: 12 }}>
            <input
              style={{ background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "7px 10px" }}
              value={mcpName}
              onChange={(e) => setMcpName(e.target.value)}
              placeholder="server-name"
            />
            <input
              style={{ background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "7px 10px" }}
              value={mcpPkg}
              onChange={(e) => setMcpPkg(e.target.value)}
              placeholder="@modelcontextprotocol/server-fetch"
              onKeyDown={(e) => e.key === "Enter" && addMcp()}
            />
            <button className="btn btn-ghost" onClick={addMcp}>Add</button>
          </div>
          {state.mcpDependencies.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: 12 }}>No MCP dependencies</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {state.mcpDependencies.map((d) => (
                <div key={d.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", background: "var(--bg-input)", borderRadius: 4, border: "1px solid var(--border)" }}>
                  <span style={{ color: "var(--text-dim)", fontSize: 12 }}>
                    <span style={{ color: "var(--green)" }}>{d.name}</span> — <code style={{ color: "var(--text-muted)" }}>npx -y {d.args[1]}</code>
                  </span>
                  <button className="btn btn-danger" style={{ padding: "2px 8px", fontSize: 11 }} onClick={() => removeMcp(d.name)}>✕</button>
                </div>
              ))}
            </div>
          )}
        </Section>

        <div style={{ marginTop: 24 }}>
          <NavButtons onBack={onBack} onNext={onNext} />
        </div>
      </div>
    </div>
  );
}

function Section({ title, children, style }: { title: string; children: ReactNode; style?: { marginTop?: number } }) {
  return (
    <div style={style}>
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-dim)", marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

function DepList({ items, onRemove, empty }: { items: string[]; onRemove: (item: string) => void; empty: string }) {
  if (items.length === 0) return <p style={{ color: "var(--text-muted)", fontSize: 12 }}>{empty}</p>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {items.map((item) => (
        <div key={item} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", background: "var(--bg-input)", borderRadius: 4, border: "1px solid var(--border)" }}>
          <code style={{ color: "var(--green)", fontSize: 12 }}>{item}</code>
          <button className="btn btn-danger" style={{ padding: "2px 8px", fontSize: 11 }} onClick={() => onRemove(item)}>✕</button>
        </div>
      ))}
    </div>
  );
}
