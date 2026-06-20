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
  content: Record<string, unknown>;
}

export interface ApmDependency {
  repo: string; // owner/repo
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

export interface PackageData {
  name: string;
  version: string;
  description: string;
  author: string;
  instructions: PrimitiveInstruction[];
  skills: PrimitiveSkill[];
  agents: PrimitiveAgent[];
  prompts: PrimitivePrompt[];
  hooks: PrimitiveHook[];
  apmDependencies: ApmDependency[];
  mcpDependencies: McpDependency[];
  scripts: Record<string, string>;
  deploymentTarget: DeploymentTarget;
  githubToken: string;
  selectedCommunitySkills?: CommunitySkill[];
}

export interface GenerateRequest {
  description: string;
  selectedPrimitives: Array<"instructions" | "skills" | "agents" | "prompts" | "hooks">;
  githubUsername: string;
  communitySkillNames?: string[];
}

export interface GeneratedPrimitives {
  instructions?: Array<{ description: string; applyTo: string; content: string }>;
  recommendedCommunitySkills?: string[];
  agents?: Array<{ filename: string; content: string }>;
  prompts?: Array<{ filename: string; content: string }>;
  hooks?: Array<{ filename: string; content: Record<string, unknown> }>;
  suggestedMcpDeps?: Array<{ name: string; command: string; args: string[] }>;
}
