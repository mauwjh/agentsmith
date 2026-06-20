import type {
  GithubUser,
  PrimitiveType,
  PrimitiveInstruction,
  PrimitiveSkill,
  PrimitiveAgent,
  PrimitivePrompt,
  PrimitiveHook,
  ApmDependency,
  McpDependency,
  CommunitySkill,
  DeploymentTarget,
} from "../../types";

export type Action =
  | { type: "SET_USER"; user: GithubUser }
  | { type: "SET_IDENTITY"; name: string; version: string; description: string; author: string }
  | { type: "SET_SELECTED_PRIMITIVES"; primitives: PrimitiveType[] }
  | { type: "SET_INSTRUCTIONS"; instructions: PrimitiveInstruction[] }
  | { type: "SET_SKILLS"; skills: PrimitiveSkill[] }
  | { type: "SET_COMMUNITY_SKILLS"; skills: CommunitySkill[] }
  | { type: "SET_AGENTS"; agents: PrimitiveAgent[] }
  | { type: "SET_PROMPTS"; prompts: PrimitivePrompt[] }
  | { type: "SET_HOOKS"; hooks: PrimitiveHook[] }
  | { type: "SET_APM_DEPS"; deps: ApmDependency[] }
  | { type: "SET_MCP_DEPS"; deps: McpDependency[] }
  | { type: "SET_SCRIPTS"; scripts: Record<string, string> }
  | { type: "SET_TARGET"; target: DeploymentTarget };
