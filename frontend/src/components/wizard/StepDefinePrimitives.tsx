import { useState, useEffect, type ReactNode } from "react";
import type { StepProps } from "./types";
import type {
  PrimitiveInstruction,
  PrimitiveSkill,
  PrimitiveAgent,
  PrimitivePrompt,
  PrimitiveHook,
  CommunitySkill,
  GeneratedPrimitives,
} from "../../types";
import { generatePrimitives, getCommunitySkills } from "../../lib/api";
import { StepHeader, NavButtons } from "./StepIdentity";

// ── Community skills loading hook ─────────────────────────────────────────────

function useCommunitySkills() {
  const [skills, setSkills] = useState<CommunitySkill[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    getCommunitySkills()
      .then(setSkills)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return { skills, loading, error };
}

// ── Main component ────────────────────────────────────────────────────────────

export default function StepDefinePrimitives({ state, dispatch, onNext, onBack }: StepProps) {
  const [activeTab, setActiveTab] = useState(state.selectedPrimitives[0] ?? "instructions");
  const [aiDescription, setAiDescription] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiCached, setAiCached] = useState<boolean | null>(null);

  const { skills: communitySkills, loading: communityLoading } = useCommunitySkills();

  async function handleGenerate() {
    if (!aiDescription.trim() || !state.user) return;
    setAiLoading(true);
    setAiError("");
    try {
      const skillNames = communitySkills.map((s) => s.name);
      const { result, cached } = await generatePrimitives(
        aiDescription,
        state.selectedPrimitives,
        state.user.username,
        skillNames
      );
      setAiCached(cached);
      applyGenerated(result);
    } catch (err) {
      setAiError((err as Error).message);
    } finally {
      setAiLoading(false);
    }
  }

  function applyGenerated(result: GeneratedPrimitives) {
    if (result.instructions?.length) {
      dispatch({
        type: "SET_INSTRUCTIONS",
        instructions: result.instructions.map((i, idx) => ({
          filename: `rule-${idx + 1}`,
          description: i.description,
          applyTo: i.applyTo,
          content: i.content,
        })),
      });
    }
    // Map recommended skill names back to full CommunitySkill objects
    if (result.recommendedCommunitySkills?.length && communitySkills.length) {
      const matched = result.recommendedCommunitySkills
        .map((name) => communitySkills.find((s) => s.name === name))
        .filter((s): s is CommunitySkill => s !== undefined);
      if (matched.length) {
        dispatch({ type: "SET_COMMUNITY_SKILLS", skills: matched });
        // Auto-navigate to skills tab so user can review recommendations
        if (state.selectedPrimitives.includes("skills")) setActiveTab("skills");
      }
    }
    if (result.agents?.length) {
      dispatch({ type: "SET_AGENTS", agents: result.agents });
    }
    if (result.prompts?.length) {
      dispatch({ type: "SET_PROMPTS", prompts: result.prompts });
    }
    if (result.hooks?.length) {
      dispatch({
        type: "SET_HOOKS",
        hooks: result.hooks.map((h) => ({
          filename: h.filename,
          content: JSON.stringify(h.content, null, 2),
        })),
      });
    }
    if (result.suggestedMcpDeps?.length) {
      dispatch({ type: "SET_MCP_DEPS", deps: result.suggestedMcpDeps });
    }
  }

  return (
    <div>
      <StepHeader title="Define Primitives" subtitle="Fill out your primitives manually or generate with AI." />

      {/* AI Generation Panel */}
      <div className="card" style={{ marginTop: 24, marginBottom: 16, borderColor: "var(--yellow)", background: "rgba(204,170,0,0.04)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <span style={{ fontSize: 14 }}>✨</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--yellow)" }}>Generate with AI</span>
          {aiCached === true && <span className="tag tag-yellow" style={{ marginLeft: "auto", fontSize: 10 }}>cached</span>}
          {aiCached === false && <span className="tag tag-yellow" style={{ marginLeft: "auto", fontSize: 10 }}>fresh</span>}
        </div>
        <textarea
          style={{ width: "100%", background: "var(--bg-input)", border: "1px solid rgba(204,170,0,0.3)", borderRadius: 4, color: "var(--text)", padding: "8px 10px", resize: "vertical", outline: "none", fontFamily: "var(--mono)", fontSize: 13 }}
          rows={2}
          placeholder='Describe your agent… e.g. "a code review agent for TypeScript monorepos"'
          value={aiDescription}
          onChange={(e) => setAiDescription(e.target.value)}
        />
        {aiError && <div className="error-msg" style={{ marginTop: 8 }}>{aiError}</div>}
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
          <button
            className="btn btn-ai"
            onClick={handleGenerate}
            disabled={aiLoading || !aiDescription.trim()}
          >
            {aiLoading ? "Generating…" : "⚡ Generate Primitives"}
          </button>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
            {state.selectedPrimitives.includes("skills") && communitySkills.length > 0
              ? `Recommends from ${communitySkills.length} community skills · `
              : ""}
            Rate limited 10/day · Cached 7 days
          </span>
        </div>
      </div>

      {/* Primitive type tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 0 }}>
        {state.selectedPrimitives.map((pt) => {
          const badge = pt === "skills"
            ? state.selectedCommunitySkills.length + state.skills.length
            : null;
          return (
            <button
              key={pt}
              onClick={() => setActiveTab(pt)}
              style={{
                padding: "6px 14px",
                background: activeTab === pt ? "var(--bg-card)" : "transparent",
                border: `1px solid ${activeTab === pt ? "var(--border)" : "transparent"}`,
                borderBottom: activeTab === pt ? "1px solid var(--bg-card)" : "1px solid transparent",
                borderRadius: "4px 4px 0 0",
                color: activeTab === pt ? "var(--green)" : "var(--text-muted)",
                fontSize: 12,
                cursor: "pointer",
                fontFamily: "var(--mono)",
                fontWeight: activeTab === pt ? 600 : 400,
                position: "relative",
                bottom: -1,
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              {pt}
              {badge !== null && badge > 0 && (
                <span style={{ background: "var(--green)", color: "#000", borderRadius: 8, fontSize: 10, padding: "0 5px", fontWeight: 700 }}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="card" style={{ borderRadius: "0 6px 6px 6px" }}>
        {activeTab === "instructions" && state.selectedPrimitives.includes("instructions") && (
          <InstructionsEditor
            items={state.instructions}
            onChange={(items) => dispatch({ type: "SET_INSTRUCTIONS", instructions: items })}
          />
        )}
        {activeTab === "skills" && state.selectedPrimitives.includes("skills") && (
          <SkillsTabContent
            communitySkills={communitySkills}
            communityLoading={communityLoading}
            selectedCommunity={state.selectedCommunitySkills}
            customSkills={state.skills}
            onCommunityChange={(s) => dispatch({ type: "SET_COMMUNITY_SKILLS", skills: s })}
            onCustomChange={(s) => dispatch({ type: "SET_SKILLS", skills: s })}
          />
        )}
        {activeTab === "agents" && state.selectedPrimitives.includes("agents") && (
          <AgentsEditor
            items={state.agents}
            onChange={(items) => dispatch({ type: "SET_AGENTS", agents: items })}
          />
        )}
        {activeTab === "prompts" && state.selectedPrimitives.includes("prompts") && (
          <PromptsEditor
            items={state.prompts}
            onChange={(items) => dispatch({ type: "SET_PROMPTS", prompts: items })}
          />
        )}
        {activeTab === "hooks" && state.selectedPrimitives.includes("hooks") && (
          <HooksEditor
            items={state.hooks}
            onChange={(items) => dispatch({ type: "SET_HOOKS", hooks: items })}
          />
        )}

        <div style={{ marginTop: 20 }}>
          <NavButtons onBack={onBack} onNext={onNext} />
        </div>
      </div>
    </div>
  );
}

// ── Skills tab: Community + Custom sub-tabs ───────────────────────────────────

interface SkillsTabProps {
  communitySkills: CommunitySkill[];
  communityLoading: boolean;
  selectedCommunity: CommunitySkill[];
  customSkills: PrimitiveSkill[];
  onCommunityChange: (skills: CommunitySkill[]) => void;
  onCustomChange: (skills: PrimitiveSkill[]) => void;
}

function SkillsTabContent({
  communitySkills,
  communityLoading,
  selectedCommunity,
  customSkills,
  onCommunityChange,
  onCustomChange,
}: SkillsTabProps) {
  const [tab, setTab] = useState<"community" | "custom">("community");
  const [search, setSearch] = useState("");

  const filtered = communitySkills.filter(
    (s) =>
      search.trim() === "" ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase())
  );

  function toggleCommunity(skill: CommunitySkill) {
    const isSelected = selectedCommunity.some((s) => s.path === skill.path);
    onCommunityChange(
      isSelected
        ? selectedCommunity.filter((s) => s.path !== skill.path)
        : [...selectedCommunity, skill]
    );
  }

  return (
    <div>
      {/* Sub-tab toggle */}
      <div style={{ display: "flex", gap: 0, marginBottom: 16, borderBottom: "1px solid var(--border)" }}>
        <SubTab active={tab === "community"} onClick={() => setTab("community")}>
          Community Skills
          {selectedCommunity.length > 0 && (
            <span style={{ background: "var(--green)", color: "#000", borderRadius: 8, fontSize: 10, padding: "0 5px", marginLeft: 5, fontWeight: 700 }}>
              {selectedCommunity.length}
            </span>
          )}
        </SubTab>
        <SubTab active={tab === "custom"} onClick={() => setTab("custom")}>
          Custom Skill
          {customSkills.length > 0 && (
            <span style={{ background: "var(--green-dim)", color: "#fff", borderRadius: 8, fontSize: 10, padding: "0 5px", marginLeft: 5, fontWeight: 700 }}>
              {customSkills.length}
            </span>
          )}
        </SubTab>
      </div>

      {tab === "community" && (
        <div>
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
            Skills from{" "}
            <code style={{ color: "var(--green)" }}>github/awesome-copilot</code>.
            Selected skills are added as an APM dependency — they won't be copied into your package.
          </p>

          {/* Search */}
          <input
            style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "7px 10px", marginBottom: 12, fontFamily: "var(--mono)", fontSize: 13 }}
            placeholder="Search skills…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {communityLoading && (
            <div style={{ textAlign: "center", color: "var(--text-muted)", padding: 24, fontSize: 12 }}>
              Fetching skills from GitHub…
            </div>
          )}

          {!communityLoading && filtered.length === 0 && (
            <div style={{ textAlign: "center", color: "var(--text-muted)", padding: 24, fontSize: 12 }}>
              {search ? "No skills match your search." : "No community skills found."}
            </div>
          )}

          {!communityLoading && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {filtered.map((skill) => {
                const selected = selectedCommunity.some((s) => s.path === skill.path);
                return (
                  <button
                    key={skill.path}
                    onClick={() => toggleCommunity(skill)}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 12,
                      padding: "10px 12px",
                      background: selected ? "var(--green-glow)" : "var(--bg-input)",
                      border: `1px solid ${selected ? "var(--green)" : "var(--border)"}`,
                      borderRadius: 5,
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.12s",
                    }}
                  >
                    <span style={{
                      width: 16,
                      height: 16,
                      borderRadius: 3,
                      border: `2px solid ${selected ? "var(--green)" : "var(--border)"}`,
                      background: selected ? "var(--green)" : "transparent",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 10,
                      color: "#000",
                      flexShrink: 0,
                      marginTop: 1,
                    }}>
                      {selected && "✓"}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: selected ? "var(--green)" : "var(--text)", marginBottom: 2 }}>
                        {skill.name}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.5 }}>
                        {skill.description || "No description"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedCommunity.length > 0 && (
            <div style={{ marginTop: 12, padding: "8px 10px", background: "var(--bg-input)", borderRadius: 4, border: "1px solid var(--green)", fontSize: 11, color: "var(--text-dim)" }}>
              <span style={{ color: "var(--green)", fontWeight: 600 }}>
                {selectedCommunity.length} skill{selectedCommunity.length > 1 ? "s" : ""} selected
              </span>
              {" — "}will add <code style={{ color: "var(--green)" }}>github/awesome-copilot</code> to your APM dependencies
            </div>
          )}
        </div>
      )}

      {tab === "custom" && (
        <div>
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
            Define a skill unique to your workflow. The SKILL.md will be committed to{" "}
            <code style={{ color: "var(--text-dim)" }}>.apm/</code> in your package.
          </p>
          <SkillsEditor items={customSkills} onChange={onCustomChange} />
        </div>
      )}
    </div>
  );
}

function SubTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "6px 16px",
        background: "transparent",
        border: "none",
        borderBottom: `2px solid ${active ? "var(--green)" : "transparent"}`,
        color: active ? "var(--green)" : "var(--text-muted)",
        fontSize: 12,
        fontWeight: active ? 600 : 400,
        cursor: "pointer",
        fontFamily: "var(--mono)",
        display: "flex",
        alignItems: "center",
        transition: "all 0.12s",
      }}
    >
      {children}
    </button>
  );
}

// ── Instructions Editor ────────────────────────────────────────────────────────

function InstructionsEditor({ items, onChange }: { items: PrimitiveInstruction[]; onChange: (items: PrimitiveInstruction[]) => void }) {
  function add() {
    onChange([...items, { filename: `rule-${items.length + 1}`, description: "", applyTo: "**", content: "" }]);
  }
  function update(i: number, patch: Partial<PrimitiveInstruction>) {
    onChange(items.map((item, idx) => idx === i ? { ...item, ...patch } : item));
  }
  function remove(i: number) { onChange(items.filter((_, idx) => idx !== i)); }

  return (
    <PrimEditor label="Instructions" onAdd={add} addLabel="+ Add Instruction">
      {items.map((item, i) => (
        <PrimCard key={i} onRemove={() => remove(i)}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Filename</label>
              <input value={item.filename} onChange={(e) => update(i, { filename: e.target.value })} placeholder="rule-name" />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Apply To (glob)</label>
              <input value={item.applyTo} onChange={(e) => update(i, { applyTo: e.target.value })} placeholder="**/*.ts" />
            </div>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Description</label>
            <input value={item.description} onChange={(e) => update(i, { description: e.target.value })} placeholder="When to apply these rules" />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Content (Markdown)</label>
            <textarea value={item.content} onChange={(e) => update(i, { content: e.target.value })} rows={5} placeholder="# Rules&#10;- Always use strict TypeScript…" />
          </div>
        </PrimCard>
      ))}
    </PrimEditor>
  );
}

// ── Skills Editor (custom path) ───────────────────────────────────────────────

function SkillsEditor({ items, onChange }: { items: PrimitiveSkill[]; onChange: (items: PrimitiveSkill[]) => void }) {
  function add() { onChange([...items, { name: "", description: "", content: "" }]); }
  function update(i: number, patch: Partial<PrimitiveSkill>) {
    onChange(items.map((item, idx) => idx === i ? { ...item, ...patch } : item));
  }
  function remove(i: number) { onChange(items.filter((_, idx) => idx !== i)); }

  return (
    <PrimEditor label="Custom Skills" onAdd={add} addLabel="+ Add Custom Skill">
      {items.map((item, i) => (
        <PrimCard key={i} onRemove={() => remove(i)}>
          <div style={{ marginBottom: 10 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Name (lowercase-hyphens, max 64)</label>
              <input
                value={item.name}
                onChange={(e) => update(i, { name: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 64) })}
                placeholder="code-review"
              />
            </div>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Description (max 1024)</label>
            <textarea value={item.description} onChange={(e) => update(i, { description: e.target.value.slice(0, 1024) })} rows={2} placeholder="Reviews code for bugs and style issues" />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>SKILL.md Body (Markdown)</label>
            <textarea value={item.content} onChange={(e) => update(i, { content: e.target.value })} rows={6} placeholder="## Usage&#10;Run `/code-review` to…" />
          </div>
        </PrimCard>
      ))}
    </PrimEditor>
  );
}

// ── Agents Editor ──────────────────────────────────────────────────────────────

function AgentsEditor({ items, onChange }: { items: PrimitiveAgent[]; onChange: (items: PrimitiveAgent[]) => void }) {
  function add() { onChange([...items, { filename: "agent", content: "" }]); }
  function update(i: number, patch: Partial<PrimitiveAgent>) {
    onChange(items.map((item, idx) => idx === i ? { ...item, ...patch } : item));
  }
  function remove(i: number) { onChange(items.filter((_, idx) => idx !== i)); }

  return (
    <PrimEditor label="Agents" onAdd={add} addLabel="+ Add Agent">
      {items.map((item, i) => (
        <PrimCard key={i} onRemove={() => remove(i)}>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Filename (without .agent.md)</label>
            <input value={item.filename} onChange={(e) => update(i, { filename: e.target.value })} placeholder="my-agent" />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Agent Instructions (Markdown)</label>
            <textarea value={item.content} onChange={(e) => update(i, { content: e.target.value })} rows={8} placeholder="You are a specialized agent that…" />
          </div>
        </PrimCard>
      ))}
    </PrimEditor>
  );
}

// ── Prompts Editor ─────────────────────────────────────────────────────────────

function PromptsEditor({ items, onChange }: { items: PrimitivePrompt[]; onChange: (items: PrimitivePrompt[]) => void }) {
  function add() { onChange([...items, { filename: "prompt", content: "" }]); }
  function update(i: number, patch: Partial<PrimitivePrompt>) {
    onChange(items.map((item, idx) => idx === i ? { ...item, ...patch } : item));
  }
  function remove(i: number) { onChange(items.filter((_, idx) => idx !== i)); }

  return (
    <PrimEditor label="Prompts" onAdd={add} addLabel="+ Add Prompt">
      {items.map((item, i) => (
        <PrimCard key={i} onRemove={() => remove(i)}>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Filename (without .prompt.md)</label>
            <input value={item.filename} onChange={(e) => update(i, { filename: e.target.value })} placeholder="my-prompt" />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Prompt Template (Markdown)</label>
            <textarea value={item.content} onChange={(e) => update(i, { content: e.target.value })} rows={8} placeholder="You are a helpful assistant. Your task is to…" />
          </div>
        </PrimCard>
      ))}
    </PrimEditor>
  );
}

// ── Hooks Editor ───────────────────────────────────────────────────────────────

function HooksEditor({ items, onChange }: { items: PrimitiveHook[]; onChange: (items: PrimitiveHook[]) => void }) {
  function add() { onChange([...items, { filename: "hook", content: '{\n  "hooks": []\n}' }]); }
  function update(i: number, patch: Partial<PrimitiveHook>) {
    onChange(items.map((item, idx) => idx === i ? { ...item, ...patch } : item));
  }
  function remove(i: number) { onChange(items.filter((_, idx) => idx !== i)); }

  return (
    <PrimEditor label="Hooks" onAdd={add} addLabel="+ Add Hook">
      {items.map((item, i) => (
        <PrimCard key={i} onRemove={() => remove(i)}>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Filename (without .json)</label>
            <input value={item.filename} onChange={(e) => update(i, { filename: e.target.value })} placeholder="my-hook" />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>JSON Content</label>
            <textarea value={item.content} onChange={(e) => update(i, { content: e.target.value })} rows={8} placeholder='{"hooks": []}' style={{ fontFamily: "var(--mono)" }} />
          </div>
        </PrimCard>
      ))}
    </PrimEditor>
  );
}

// ── Shared sub-components ──────────────────────────────────────────────────────

function PrimEditor({ label, onAdd, addLabel, children }: { label: string; onAdd: () => void; addLabel: string; children: ReactNode }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-dim)" }}>{label}</span>
        <button className="btn btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} onClick={onAdd}>{addLabel}</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {children}
      </div>
    </div>
  );
}

function PrimCard({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <div style={{ background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 6, padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <button className="btn btn-danger" style={{ fontSize: 11, padding: "2px 8px" }} onClick={onRemove}>Remove</button>
      </div>
      {children}
    </div>
  );
}
