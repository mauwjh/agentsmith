export interface GithubUser {
  token: string;
  username: string;
  name: string;
  email: string;
  avatar: string;
}

export type PrimitiveType = "instructions" | "skills" | "agents" | "prompts" | "hooks";

export interface PrimitiveInstruction {
  filename: string;
  description: string;
  applyTo: string;
  content: string;
}

export interface PrimitiveSkill {
  name: string;
  description: string;
  content: string;
}

export interface PrimitiveAgent {
  filename: string;
  content: string;
}

export interface PrimitivePrompt {
  filename: string;
  content: string;
}

export interface PrimitiveHook {
  filename: string;
  content: string;
}

export interface ApmDependency {
  repo: string;
}

export interface McpDependency {
  name: string;
  command: string;
  args: string[];
}

export interface CommunitySkill {
  name: string;
  description: string;
  path: string; // e.g. "skills/code-review"
}

export type DeploymentTarget = "claude" | "copilot" | "codex";

export interface WizardState {
  // Step 1 — auth
  user: GithubUser | null;

  // Step 2 — identity
  name: string;
  version: string;
  description: string;
  author: string;

  // Step 3 — deployment target
  deploymentTarget: DeploymentTarget;

  // Step 4 — selected primitive types
  selectedPrimitives: PrimitiveType[];

  // Step 5 — defined primitives
  instructions: PrimitiveInstruction[];
  skills: PrimitiveSkill[];           // custom skills
  selectedCommunitySkills: CommunitySkill[]; // from github/awesome-copilot
  agents: PrimitiveAgent[];
  prompts: PrimitivePrompt[];
  hooks: PrimitiveHook[];

  // Step 6 — dependencies
  apmDependencies: ApmDependency[];
  mcpDependencies: McpDependency[];

  // Step 7 — scripts
  scripts: Record<string, string>;
}

export type WizardStep =
  | "auth"
  | "identity"
  | "select-primitives"
  | "define-primitives"
  | "dependencies"
  | "scripts"
  | "deployment-target"
  | "review";

export const STEPS: WizardStep[] = [
  "auth",
  "identity",
  "deployment-target",
  "select-primitives",
  "define-primitives",
  "dependencies",
  "scripts",
  "review",
];

export const STEP_LABELS: Record<WizardStep, string> = {
  auth: "GitHub Auth",
  identity: "Package Identity",
  "select-primitives": "Select Primitives",
  "define-primitives": "Define Primitives",
  dependencies: "Dependencies",
  scripts: "Scripts",
  "deployment-target": "Deployment Target",
  review: "Review & Publish",
};

export interface GeneratedPrimitives {
  instructions?: Array<{ description: string; applyTo: string; content: string }>;
  recommendedCommunitySkills?: string[];
  agents?: Array<{ filename: string; content: string }>;
  prompts?: Array<{ filename: string; content: string }>;
  hooks?: Array<{ filename: string; content: Record<string, unknown> }>;
  suggestedMcpDeps?: Array<{ name: string; command: string; args: string[] }>;
}

export interface PublishResult {
  repoUrl: string;
  installCommand: string;
  fullName: string;
}
