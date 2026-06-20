import { useState } from "react";
import type { StepProps } from "./types";

export default function StepIdentity({ state, dispatch, onNext, onBack }: StepProps) {
  const [name, setName] = useState(state.name);
  const [version, setVersion] = useState(state.version);
  const [description, setDescription] = useState(state.description);
  const [author, setAuthor] = useState(state.author || state.user?.name || "");
  const [error, setError] = useState("");

  function validate(): boolean {
    if (!name.match(/^[a-z][a-z0-9-]{0,62}$/)) {
      setError("Package name must be lowercase, start with a letter, and contain only letters, numbers, and hyphens (max 63 chars).");
      return false;
    }
    if (!version.match(/^\d+\.\d+\.\d+/)) {
      setError("Version must follow semver format (e.g. 0.1.0).");
      return false;
    }
    if (!description.trim()) {
      setError("Description is required.");
      return false;
    }
    if (!author.trim()) {
      setError("Author is required.");
      return false;
    }
    return true;
  }

  function handleNext() {
    setError("");
    if (!validate()) return;
    dispatch({ type: "SET_IDENTITY", name, version, description, author });
    onNext();
  }

  return (
    <div>
      <StepHeader title="Package Identity" subtitle="Name and describe your APM package." />

      <div className="card" style={{ marginTop: 24 }}>
        <div className="field">
          <label>Package Name *</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="my-code-reviewer"
            autoFocus
          />
          <span className="hint">Lowercase, hyphens only. This becomes the GitHub repo name.</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div className="field">
            <label>Version *</label>
            <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="0.1.0" />
          </div>
          <div className="field">
            <label>Author *</label>
            <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Jane Doe" />
          </div>
        </div>

        <div className="field">
          <label>Description *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="A package that provides TypeScript code review capabilities..."
            rows={3}
          />
        </div>

        {error && <div className="error-msg" style={{ marginBottom: 16 }}>{error}</div>}

        <NavButtons onBack={onBack} onNext={handleNext} />
      </div>
    </div>
  );
}

export function StepHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--green)", marginBottom: 4 }}>{title}</h2>
      <p style={{ color: "var(--text-dim)", fontSize: 13 }}>{subtitle}</p>
    </div>
  );
}

export function NavButtons({ onBack, onNext, nextLabel = "Continue →", nextDisabled = false }: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
}) {
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
      {onBack && (
        <button className="btn btn-ghost" onClick={onBack}>← Back</button>
      )}
      {onNext && (
        <button className="btn btn-primary" onClick={onNext} disabled={nextDisabled}>{nextLabel}</button>
      )}
    </div>
  );
}
