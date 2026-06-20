import { getGithubAuthUrl } from "../../lib/api";
import type { StepProps } from "./types";

export default function StepAuth({ state, onNext }: StepProps) {
  if (state.user) {
    return (
      <div className="card" style={{ textAlign: "center" }}>
        <img
          src={state.user.avatar}
          alt={state.user.username}
          style={{ width: 64, height: 64, borderRadius: "50%", border: "2px solid var(--green)", marginBottom: 16 }}
        />
        <div style={{ color: "var(--green)", fontWeight: 600, marginBottom: 4 }}>
          Authenticated as @{state.user.username}
        </div>
        <div style={{ color: "var(--text-dim)", fontSize: 12, marginBottom: 24 }}>{state.user.name}</div>
        <button className="btn btn-primary" onClick={onNext}>
          Continue →
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ textAlign: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 16 }}>⬡</div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8, color: "var(--green)" }}>
        Agentsmith
      </h1>
      <p style={{ color: "var(--text-dim)", marginBottom: 8, lineHeight: 1.7 }}>
        Create and publish your Agent Package Manager package to GitHub in minutes.
      </p>
      <p style={{ color: "var(--text-muted)", fontSize: 12, marginBottom: 32 }}>
        We need GitHub access to create repositories on your behalf.
      </p>
      <a
        href={getGithubAuthUrl()}
        className="btn btn-primary"
        style={{ display: "inline-flex", textDecoration: "none", fontSize: 14, padding: "10px 24px" }}
      >
        <GithubIcon />
        Connect GitHub Account
      </a>
      <div style={{ marginTop: 16, color: "var(--text-muted)", fontSize: 11 }}>
        Requires: <code style={{ color: "var(--text-dim)" }}>repo</code> and{" "}
        <code style={{ color: "var(--text-dim)" }}>read:user</code> scopes
      </div>
    </div>
  );
}

function GithubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
    </svg>
  );
}
