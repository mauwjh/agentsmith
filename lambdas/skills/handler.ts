import {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
  Context,
} from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { CommunitySkill } from "../types";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env["TABLE_NAME"] ?? "";
const CACHE_TTL_SECONDS = 24 * 60 * 60;
const AWESOME_COPILOT_OWNER = "github";
const AWESOME_COPILOT_REPO = "awesome-copilot";
const SKILLS_PATH = "skills";

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Github-Token",
    "Access-Control-Allow-Methods": "GET,OPTIONS",
  };
}

function parseFrontmatter(content: string): { name?: string; description?: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (!match) return {};
  const fm = match[1]!;
  const nameMatch = /^name:\s*(.+)$/m.exec(fm);
  const descMatch = /^description:\s*(.+)$/m.exec(fm);
  return {
    name: nameMatch?.[1]?.trim(),
    description: descMatch?.[1]?.trim(),
  };
}

async function fetchJson<T>(url: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "Agentsmith/1.0",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${url}`);
  return res.json() as Promise<T>;
}

interface GithubContentItem {
  name: string;
  path: string;
  type: "file" | "dir";
  download_url: string | null;
  content?: string;
  encoding?: string;
}

async function fetchCommunitySkills(token?: string): Promise<CommunitySkill[]> {
  const base = `https://api.github.com/repos/${AWESOME_COPILOT_OWNER}/${AWESOME_COPILOT_REPO}/contents`;

  // List the skills/ directory
  const entries = await fetchJson<GithubContentItem[]>(`${base}/${SKILLS_PATH}`, token);
  const dirs = entries.filter((e) => e.type === "dir");

  // Fetch SKILL.md for each directory in parallel (cap concurrency at 10)
  const results: CommunitySkill[] = [];
  const chunkSize = 10;

  for (let i = 0; i < dirs.length; i += chunkSize) {
    const chunk = dirs.slice(i, i + chunkSize);
    const settled = await Promise.allSettled(
      chunk.map(async (dir) => {
        const file = await fetchJson<GithubContentItem>(
          `${base}/${SKILLS_PATH}/${dir.name}/SKILL.md`,
          token
        );
        // GitHub returns base64 encoded content
        const raw =
          file.encoding === "base64"
            ? Buffer.from(file.content ?? "", "base64").toString("utf-8")
            : (file.content ?? "");
        const fm = parseFrontmatter(raw);
        return {
          name: fm.name ?? dir.name,
          description: fm.description ?? "",
          path: `${SKILLS_PATH}/${dir.name}`,
        } satisfies CommunitySkill;
      })
    );
    for (const r of settled) {
      if (r.status === "fulfilled") results.push(r.value);
      else console.warn("Skill fetch failed:", (r.reason as Error).message);
    }
  }

  return results.sort((a, b) => a.name.localeCompare(b.name));
}

export async function handler(
  event: APIGatewayProxyEvent,
  _context: Context
): Promise<APIGatewayProxyResult> {
  const origin = event.headers["origin"] ?? event.headers["Origin"] ?? "";
  const headers = corsHeaders(origin);

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const githubToken =
    event.headers["x-github-token"] ??
    event.headers["X-Github-Token"] ??
    undefined;

  // DynamoDB cache check
  const now = Math.floor(Date.now() / 1000);
  try {
    const cached = await ddb.send(
      new GetCommand({ TableName: TABLE, Key: { pk: "cache#community-skills", sk: "list" } })
    );
    if (cached.Item && (cached.Item["ttl"] as number) > now) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ skills: cached.Item["skills"] as CommunitySkill[], cached: true }),
      };
    }
  } catch (err) {
    console.warn("DDB cache read failed, proceeding to fetch:", (err as Error).message);
  }

  // Fetch from GitHub
  let skills: CommunitySkill[];
  try {
    skills = await fetchCommunitySkills(githubToken);
  } catch (err) {
    console.error("GitHub fetch failed:", err);
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: "Failed to fetch community skills from GitHub" }),
    };
  }

  // Write cache
  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE,
        Item: {
          pk: "cache#community-skills",
          sk: "list",
          skills,
          ttl: now + CACHE_TTL_SECONDS,
        },
      })
    );
  } catch (err) {
    console.warn("DDB cache write failed:", (err as Error).message);
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ skills, cached: false }),
  };
}
