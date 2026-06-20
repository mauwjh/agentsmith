import {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
  Context,
} from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { createHash } from "crypto";
import { GenerateRequest, GeneratedPrimitives } from "../types";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const bedrock = new BedrockRuntimeClient({ region: process.env["AWS_REGION"] ?? "us-east-1" });

const TABLE = process.env["TABLE_NAME"] ?? "";
const RATE_LIMIT = 10;
const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;
const MODEL_ID = "global.anthropic.claude-haiku-4-5-20251001-v1:0";

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  };
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function cacheKey(prompt: string, primitives: string[], communitySkillNames: string[]): string {
  const normalised = prompt.toLowerCase().trim().replace(/\s+/g, " ");
  const sorted = [...primitives].sort().join(",");
  // Include whether community skills are in scope (not the full list, just presence)
  const hasSkillRec = communitySkillNames.length > 0 ? "community" : "custom";
  return createHash("sha256").update(`${normalised}::${sorted}::${hasSkillRec}`).digest("hex");
}

async function checkRateLimit(username: string): Promise<boolean> {
  const pk = `ratelimit#${username}#${todayKey()}`;
  const res = await ddb.send(
    new GetCommand({ TableName: TABLE, Key: { pk, sk: "count" } })
  );
  const count = (res.Item?.["count"] as number | undefined) ?? 0;
  return count < RATE_LIMIT;
}

async function incrementRateLimit(username: string): Promise<void> {
  const pk = `ratelimit#${username}#${todayKey()}`;
  const ttl = Math.floor(Date.now() / 1000) + 86400 * 2;
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { pk, sk: "count" },
      UpdateExpression: "SET #c = if_not_exists(#c, :zero) + :one, #ttl = :ttl",
      ExpressionAttributeNames: { "#c": "count", "#ttl": "ttl" },
      ExpressionAttributeValues: { ":zero": 0, ":one": 1, ":ttl": ttl },
    })
  );
}

async function getCached(key: string): Promise<GeneratedPrimitives | null> {
  const res = await ddb.send(
    new GetCommand({ TableName: TABLE, Key: { pk: `cache#${key}`, sk: "result" } })
  );
  if (!res.Item) return null;
  const ttl = (res.Item["ttl"] as number | undefined) ?? 0;
  if (ttl < Math.floor(Date.now() / 1000)) return null;
  return res.Item["payload"] as GeneratedPrimitives;
}

async function putCache(key: string, payload: GeneratedPrimitives): Promise<void> {
  const ttl = Math.floor(Date.now() / 1000) + CACHE_TTL_SECONDS;
  await ddb.send(
    new PutCommand({
      TableName: TABLE,
      Item: { pk: `cache#${key}`, sk: "result", payload, ttl },
    })
  );
}

function buildSystemPrompt(primitives: string[], communitySkillNames: string[]): string {
  const wantsSkills = primitives.includes("skills");
  const hasCommunitList = wantsSkills && communitySkillNames.length > 0;

  const skillsSection = hasCommunitList
    ? `"recommendedCommunitySkills": [
    /* Array of skill names chosen from the provided community list that best match the described agent.
       Return 1-5 names maximum. Only use names that appear EXACTLY in the list below.
       Community skill names: ${communitySkillNames.slice(0, 100).join(", ")} */
  ]`
    : wantsSkills
    ? `/* skills: omitted — user has no community skill list loaded */`
    : "";

  return `You are an APM (Agent Package Manager) package generator. Given a plain-English description of an agent, generate content for the requested primitive types.

Return ONLY valid JSON matching this exact schema — no preamble, no markdown fences, no commentary:

{
  ${primitives.includes("instructions") ? `"instructions": [{"description": "string (max 512 chars)", "applyTo": "glob pattern e.g. **/*.ts", "content": "markdown rules content"}],` : ""}
  ${hasCommunitList || wantsSkills ? skillsSection + "," : ""}
  ${primitives.includes("agents") ? `"agents": [{"filename": "kebab-case-name.agent.md", "content": "---\\nname: kebab-case-name\\ndescription: one-line description of what this agent does and when to invoke it\\n---\\n\\n# Agent Title\\n\\nagent instructions here"}],` : ""}
  ${primitives.includes("prompts") ? `"prompts": [{"filename": "name.prompt.md", "content": "prompt template markdown"}],` : ""}
  ${primitives.includes("hooks") ? `"hooks": [{"filename": "hookname.json", "content": {}}],` : ""}
  "suggestedMcpDeps": [{"name": "string", "command": "npx", "args": ["-y", "<npm-package-name>"]}]
}

Rules:
- instructions applyTo: valid glob pattern
- recommendedCommunitySkills: only names from the provided list, 1-5 max, best fit only
- suggestedMcpDeps: use real npm package names (e.g. @modelcontextprotocol/server-fetch, @modelcontextprotocol/server-git). command is always "npx", args always starts with "-y" then the npm package name. Only suggest MCPs that genuinely fit the agent's purpose. Omit if none apply.
- Return only the JSON object, nothing else`;
}

async function invokeModel(
  description: string,
  primitives: string[],
  communitySkillNames: string[]
): Promise<GeneratedPrimitives> {
  const body = JSON.stringify({
    anthropic_version: "bedrock-2023-05-31",
    max_tokens: 4096,
    system: buildSystemPrompt(primitives, communitySkillNames),
    messages: [
      {
        role: "user",
        content: `Generate APM primitives for: ${description}`,
      },
    ],
  });

  const res = await bedrock.send(
    new InvokeModelCommand({
      modelId: MODEL_ID,
      contentType: "application/json",
      accept: "application/json",
      body: Buffer.from(body),
    })
  );

  const responseBody = JSON.parse(Buffer.from(res.body).toString()) as {
    content: Array<{ text: string }>;
  };
  const text = responseBody.content[0]?.text ?? "{}";

  const cleaned = text.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim();
  return JSON.parse(cleaned) as GeneratedPrimitives;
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
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  let body: GenerateRequest;
  try {
    body = JSON.parse(event.body ?? "{}") as GenerateRequest;
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON" }) };
  }

  const { description, selectedPrimitives, githubUsername, communitySkillNames = [] } = body;
  if (!description || !selectedPrimitives?.length || !githubUsername) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Missing required fields: description, selectedPrimitives, githubUsername" }),
    };
  }

  const allowed = await checkRateLimit(githubUsername);
  if (!allowed) {
    return {
      statusCode: 429,
      headers,
      body: JSON.stringify({ error: "Rate limit exceeded. Max 10 generations per day." }),
    };
  }

  const ck = cacheKey(description, selectedPrimitives, communitySkillNames);
  const cached = await getCached(ck);
  if (cached) {
    return { statusCode: 200, headers, body: JSON.stringify({ result: cached, cached: true }) };
  }

  let result: GeneratedPrimitives;
  try {
    result = await invokeModel(description, selectedPrimitives, communitySkillNames);
  } catch (err) {
    console.error("Bedrock error", err);
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: "AI generation failed" }),
    };
  }

  await Promise.all([putCache(ck, result), incrementRateLimit(githubUsername)]);

  return { statusCode: 200, headers, body: JSON.stringify({ result, cached: false }) };
}
