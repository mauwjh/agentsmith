import { useState } from "react";
import type { StepProps } from "./types";
import type { PublishResult } from "../../types";
import { publishPackage } from "../../lib/api";
import { StepHeader } from "./StepIdentity";

export default function StepReview({ state, onBack }: StepProps) {
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState<PublishResult | null>(null);
  const [error, setError] = useState("");

  const apmYml = buildApmYml(state);
  const lockYaml = buildLockYaml(state);

  async function handlePublish() {
    if (!state.user) return;
    setPublishing(true);
    setError("");
    try {
      const res = await publishPackage({
        ...state,
        githubToken: state.user.token,
      });
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  if (result) {
    return <SuccessView result={result} />;
  }

  return (
    <div>
      <StepHeader
        title="Review & Publish"
        subtitle="Review the generated files, then create your GitHub repository."
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
        <Summary state={state} />

        <FilePreview label="apm.yml" content={apmYml} />
        <FilePreview label="apm.lock.yaml" content={lockYaml} />

        {error && <div className="error-msg">{error}</div>}

        <div className="card" style={{ background: "var(--green-glow)", borderColor: "var(--green)" }}>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 600, color: "var(--green)", marginBottom: 4 }}>Ready to publish</div>
            <div style={{ fontSize: 12, color: "var(--text-dim)" }}>
              This will create a public GitHub repository named{" "}
              <code style={{ color: "var(--green)" }}>{state.user?.username}/{state.name}</code> and push all files in a single commit.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-ghost" onClick={onBack}>← Back</button>
            <button
              className="btn btn-primary"
              onClick={handlePublish}
              disabled={publishing}
              style={{ flex: 1, justifyContent: "center" }}
            >
              {publishing ? "Publishing..." : "🚀 Publish to GitHub"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SuccessView({ result }: { result: PublishResult }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    void navigator.clipboard.writeText(result.installCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="card" style={{ textAlign: "center", padding: 40 }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
      <h2 style={{ color: "var(--green)", fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
        Package Published!
      </h2>
      <a
        href={result.repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: "var(--text-dim)", fontSize: 13, display: "block", marginBottom: 32 }}
      >
        {result.repoUrl}
      </a>

      <div style={{ background: "var(--bg-input)", border: "1px solid var(--green)", borderRadius: 6, padding: 16, marginBottom: 16, textAlign: "left" }}>
        <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", marginBottom: 8 }}>
          Install command
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <code style={{ flex: 1, color: "var(--green)", fontSize: 13, wordBreak: "break-all" }}>
            {result.installCommand}
          </code>
          <button
            className="btn btn-ghost"
            style={{ fontSize: 11, padding: "4px 10px", flexShrink: 0 }}
            onClick={copy}
          >
            {copied ? "✓ Copied" : "Copy"}
          </button>
        </div>
      </div>

      <button
        className="btn btn-ghost"
        onClick={() => window.location.reload()}
        style={{ fontSize: 12 }}
      >
        Create another package
      </button>
    </div>
  );
}

function Summary({ state }: { state: StepProps["state"] }) {
  const targetLabel = { claude: "Claude Code", copilot: "GitHub Copilot", codex: "Codex" }[state.deploymentTarget];
  const customPrimitiveCount =
    state.instructions.length + state.skills.length + state.agents.length +
    state.prompts.length + state.hooks.length;
  const communitySkillCount = state.selectedCommunitySkills.length;
  const hasCommunityDep = communitySkillCount > 0;
  const totalApmDeps = state.apmDependencies.length + (hasCommunityDep ? 1 : 0);

  return (
    <div className="card">
      <Row label="Package" value={`${state.name} v${state.version}`} />
      <Row label="Author" value={state.author} />
      <Row label="Target" value={targetLabel} />
      <Row label="Custom primitives" value={`${customPrimitiveCount} total`} />
      {communitySkillCount > 0 && (
        <Row label="Community skills" value={`${communitySkillCount} from github/awesome-copilot`} />
      )}
      <Row label="APM deps" value={String(totalApmDeps)} />
      <Row label="MCP deps" value={String(state.mcpDependencies.length)} />
      {Object.keys(state.scripts).length > 0 && (
        <Row label="Scripts" value={Object.keys(state.scripts).join(", ")} />
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
      <span style={{ color: "var(--text-muted)", fontSize: 12 }}>{label}</span>
      <span style={{ color: "var(--text)", fontSize: 12 }}>{value}</span>
    </div>
  );
}

function FilePreview({ label, content }: { label: string; content: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "10px 16px",
          background: "transparent",
          border: "none",
          cursor: "pointer",
          color: "var(--text-dim)",
          fontSize: 12,
          fontFamily: "var(--mono)",
        }}
      >
        <code style={{ color: "var(--green)" }}>{label}</code>
        <span style={{ color: "var(--text-muted)" }}>{open ? "▲ hide" : "▼ preview"}</span>
      </button>
      {open && (
        <pre style={{
          padding: "0 16px 16px",
          margin: 0,
          fontSize: 11,
          color: "var(--text-dim)",
          overflowX: "auto",
          lineHeight: 1.6,
          borderTop: "1px solid var(--border)",
        }}>
          {content}
        </pre>
      )}
    </div>
  );
}

// ── File content builders (mirrors server-side logic for preview) ──────────────

const AWESOME_COPILOT = "github/awesome-copilot";

function effectiveApmDeps(state: StepProps["state"]): string[] {
  const manual = state.apmDependencies.map((d) => d.repo);
  const hasCommunity = state.selectedCommunitySkills.length > 0;
  if (hasCommunity && !manual.includes(AWESOME_COPILOT)) {
    return [AWESOME_COPILOT, ...manual];
  }
  return manual;
}

function buildApmYml(state: StepProps["state"]): string {
  const lines: string[] = [
    `name: ${state.name}`,
    `version: ${state.version}`,
    `description: "${state.description.replace(/"/g, '\\"')}"`,
    `author: ${state.author}`,
    "",
    "dependencies:",
  ];

  const apmDeps = effectiveApmDeps(state);
  if (apmDeps.length > 0) {
    lines.push("  apm:");
    apmDeps.forEach((d) => lines.push(`    - ${d}`));
  } else {
    lines.push("  apm: []");
  }

  if (state.mcpDependencies.length > 0) {
    lines.push("  mcp:");
    state.mcpDependencies.forEach((d) => {
      lines.push(`  - name: ${d.name}`);
      lines.push(`    registry: false`);
      lines.push(`    transport: stdio`);
      lines.push(`    command: ${d.command}`);
      lines.push(`    args:`);
      d.args.forEach((a) => lines.push(`    - ${a}`));
    });
  } else {
    lines.push("  mcp: []");
  }

  if (Object.keys(state.scripts).length > 0) {
    lines.push("");
    lines.push("scripts:");
    Object.entries(state.scripts).forEach(([k, v]) => {
      lines.push(`  ${k}: "${v.replace(/"/g, '\\"')}"`);
    });
  }

  return lines.join("\n") + "\n";
}

function buildLockYaml(state: StepProps["state"]): string {
  const lines = [
    "lockfile_version: 1",
    `generated_at: "${new Date().toISOString()}"`,
    "apm_version: 1.0.0",
    "",
    "dependencies:",
  ];

  const apmDeps = effectiveApmDeps(state);
  if (apmDeps.length === 0) {
    lines.push("  {}");
  } else {
    apmDeps.forEach((d) => {
      lines.push(`  ${d}:`);
      lines.push(`    repo_url: https://github.com/${d}`);
      lines.push(`    host: github.com`);
      lines.push(`    resolved_commit: ""`);
      lines.push(`    package_type: apm`);
      lines.push(`    deployed_files: []`);
      lines.push(`    content_hash: ""`);
    });
  }

  return lines.join("\n") + "\n";
}
