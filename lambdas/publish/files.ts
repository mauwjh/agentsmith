import { PackageData } from "../types";

const AWESOME_COPILOT_REPO = "github/awesome-copilot";

function effectiveApmDeps(pkg: PackageData): string[] {
  const manual = pkg.apmDependencies.map((d) => d.repo);
  const hasCommunitySkills = (pkg.selectedCommunitySkills?.length ?? 0) > 0;
  if (hasCommunitySkills && !manual.includes(AWESOME_COPILOT_REPO)) {
    return [AWESOME_COPILOT_REPO, ...manual];
  }
  return manual;
}

export function generateApmYml(pkg: PackageData): string {
  const lines: string[] = [];
  lines.push(`name: ${pkg.name}`);
  lines.push(`version: ${pkg.version}`);
  lines.push(`description: "${pkg.description.replace(/"/g, '\\"')}"`);
  lines.push(`author: ${pkg.author}`);
  lines.push("");
  lines.push("dependencies:");

  const manualDeps = pkg.apmDependencies.map((d) => d.repo);
  const communitySkills = pkg.selectedCommunitySkills ?? [];
  const hasApmDeps = manualDeps.length > 0 || communitySkills.length > 0;

  if (hasApmDeps) {
    lines.push("  apm:");
    // Community skills: use skill-scoped syntax so only selected skills install
    if (communitySkills.length > 0) {
      lines.push(`  - git: ${AWESOME_COPILOT_REPO}`);
      lines.push(`    skills:`);
      for (const skill of communitySkills) {
        lines.push(`    - ${skill.name}`);
      }
    }
    for (const dep of manualDeps) {
      lines.push(`  - ${dep}`);
    }
  } else {
    lines.push("  apm: []");
  }

  if (pkg.mcpDependencies.length > 0) {
    lines.push("  mcp:");
    for (const mcp of pkg.mcpDependencies) {
      const safeName = /[#@:{}[\]|>&*!,'"?]/.test(mcp.name[0] ?? "") ? `'${mcp.name}'` : mcp.name;
      lines.push(`  - name: ${safeName}`);
      lines.push(`    registry: false`);
      lines.push(`    transport: stdio`);
      lines.push(`    command: ${mcp.command}`);
      lines.push(`    args:`);
      for (const arg of mcp.args) {
        const safeArg = /[#@:{}[\]|>&*!,'"?]/.test(arg[0] ?? "") ? `'${arg}'` : arg;
        lines.push(`    - ${safeArg}`);
      }
    }
  } else {
    lines.push("  mcp: []");
  }

  if (Object.keys(pkg.scripts).length > 0) {
    lines.push("");
    lines.push("scripts:");
    for (const [key, val] of Object.entries(pkg.scripts)) {
      lines.push(`  ${key}: "${val.replace(/"/g, '\\"')}"`);
    }
  }

  return lines.join("\n") + "\n";
}

export function generateLockYaml(pkg: PackageData): string {
  const now = new Date().toISOString();
  const lines: string[] = [];
  lines.push("lockfile_version: 1");
  lines.push(`generated_at: "${now}"`);
  lines.push("apm_version: 1.0.0");
  lines.push("");
  lines.push("dependencies:");

  const apmDeps = effectiveApmDeps(pkg);
  if (apmDeps.length === 0) {
    lines.push("  {}");
  } else {
    for (const dep of apmDeps) {
      lines.push(`  ${dep}:`);
      lines.push(`    repo_url: https://github.com/${dep}`);
      lines.push(`    host: github.com`);
      lines.push(`    resolved_commit: ""`);
      lines.push(`    package_type: apm`);
      lines.push(`    deployed_files: []`);
      lines.push(`    content_hash: ""`);
    }
  }

  return lines.join("\n") + "\n";
}

export function generateReadme(pkg: PackageData, owner: string): string {
  const target = pkg.deploymentTarget;
  const installCmd = `apm install ${owner}/${pkg.name} --target ${target}`;

  const targetLabel =
    target === "claude" ? "Claude Code" : target === "copilot" ? "GitHub Copilot" : "Codex";

  return `# ${pkg.name}

${pkg.description}

**Version:** ${pkg.version}
**Author:** ${pkg.author}

## Installation

\`\`\`bash
${installCmd}
\`\`\`

## Deployment Target

${targetLabel}

## Primitives

${pkg.instructions.length > 0 ? `### Instructions\n${pkg.instructions.map((i) => `- **${i.filename}** — ${i.description} (applies to \`${i.applyTo}\`)`).join("\n")}\n` : ""}
${pkg.skills.length > 0 ? `### Custom Skills\n${pkg.skills.map((s) => `- **${s.name}** — ${s.description}`).join("\n")}\n` : ""}
${(pkg.selectedCommunitySkills?.length ?? 0) > 0 ? `### Community Skills (from github/awesome-copilot)\n${pkg.selectedCommunitySkills!.map((s) => `- **${s.name}** — ${s.description}`).join("\n")}\n` : ""}
${pkg.agents.length > 0 ? `### Agents\n${pkg.agents.map((a) => `- ${a.filename}`).join("\n")}\n` : ""}
${pkg.prompts.length > 0 ? `### Prompts\n${pkg.prompts.map((p) => `- ${p.filename}`).join("\n")}\n` : ""}

## Dependencies

${pkg.apmDependencies.length > 0 ? `### APM Packages\n${pkg.apmDependencies.map((d) => `- \`${d.repo}\``).join("\n")}\n` : ""}
${pkg.mcpDependencies.length > 0 ? `### MCP Servers\n${pkg.mcpDependencies.map((d) => `- ${d.name}: ${d.url}`).join("\n")}\n` : ""}

---
*Published with [APM Wizard](https://github.com/microsoft/apm)*
`;
}

interface FileEntry {
  path: string;
  content: string;
}


export function buildFileTree(pkg: PackageData): FileEntry[] {
  const files: FileEntry[] = [];

  // Instructions → .apm/instructions/
  for (const instr of pkg.instructions) {
    const fname = instr.filename.endsWith(".instructions.md")
      ? instr.filename
      : `${instr.filename}.instructions.md`;
    const content = `---
description: ${instr.description}
applyTo: "${instr.applyTo}"
---

${instr.content}
`;
    files.push({ path: `.apm/instructions/${fname}`, content });
  }

  // Custom skills → .apm/skills/{name}/SKILL.md
  for (const skill of pkg.skills) {
    const content = `---
name: ${skill.name}
description: ${skill.description.slice(0, 1024)}
---

${skill.content}
`;
    files.push({ path: `.apm/skills/${skill.name}/SKILL.md`, content });
  }

  // Agents → .apm/agents/
  // Both name and description are required frontmatter fields for Claude Code sub-agents.
  for (const agent of pkg.agents) {
    const fname = agent.filename.endsWith(".agent.md")
      ? agent.filename
      : `${agent.filename}.agent.md`;
    const agentName = fname.replace(".agent.md", "");

    let content: string;
    if (agent.content.trimStart().startsWith("---")) {
      const hasName = /^name:\s*.+/m.test(agent.content);
      content = hasName
        ? agent.content
        : agent.content.replace(/^(---\s*\n)/, `$1name: ${agentName}\n`);
    } else {
      const firstHeading = agent.content.match(/^#\s+(.+)/m)?.[1] ?? agentName;
      content = `---\nname: ${agentName}\ndescription: ${firstHeading}\n---\n\n${agent.content}`;
    }

    files.push({ path: `.apm/agents/${fname}`, content });
  }

  // Prompts → .apm/prompts/
  for (const prompt of pkg.prompts) {
    const fname = prompt.filename.endsWith(".prompt.md")
      ? prompt.filename
      : `${prompt.filename}.prompt.md`;
    files.push({ path: `.apm/prompts/${fname}`, content: prompt.content });
  }

  // Hooks → .apm/hooks/
  for (const hook of pkg.hooks) {
    const fname = hook.filename.endsWith(".json")
      ? hook.filename
      : `${hook.filename}.json`;
    files.push({ path: `.apm/hooks/${fname}`, content: hook.content });
  }

  return files;
}
