import type { CommunitySkill, GeneratedPrimitives, PublishResult } from "../types";

const API_BASE: string = import.meta.env.VITE_API_URL ?? "";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText })) as { error?: string };
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function getGithubAuthUrl(): string {
  return `${API_BASE}/auth/github`;
}

export async function getCommunitySkills(): Promise<CommunitySkill[]> {
  const data = await apiFetch<{ skills: CommunitySkill[] }>("/skills/community");
  return data.skills;
}

export async function generatePrimitives(
  description: string,
  selectedPrimitives: string[],
  githubUsername: string,
  communitySkillNames: string[] = []
): Promise<{ result: GeneratedPrimitives; cached: boolean }> {
  return apiFetch("/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description, selectedPrimitives, githubUsername, communitySkillNames }),
  });
}

export async function publishPackage(data: unknown): Promise<PublishResult> {
  return apiFetch("/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}
