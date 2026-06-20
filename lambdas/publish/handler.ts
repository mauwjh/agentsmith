import {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
  Context,
} from "aws-lambda";
import {
  DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";
import { PackageData } from "../types";
import { generateApmYml, generateLockYaml, generateReadme, buildFileTree } from "./files";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env["TABLE_NAME"] ?? "";

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  };
}

interface GithubFile {
  path: string;
  content: string; // base64
}

async function githubRequest<T>(url: string, token: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      "User-Agent": "Agentsmith/1.0",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API error ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

function githubPost<T>(url: string, token: string, body: unknown): Promise<T> {
  return githubRequest<T>(url, token, "POST", body);
}

function githubGet<T>(url: string, token: string): Promise<T> {
  return githubRequest<T>(url, token, "GET");
}

function githubPatch<T>(url: string, token: string, body: unknown): Promise<T> {
  return githubRequest<T>(url, token, "PATCH", body);
}

async function createRepo(token: string, name: string, description: string): Promise<{ full_name: string; html_url: string }> {
  return githubPost<{ full_name: string; html_url: string }>(
    "https://api.github.com/user/repos",
    token,
    { name, description, private: false, auto_init: true }
  );
}

async function getInitialCommit(
  token: string,
  owner: string,
  repo: string
): Promise<{ commitSha: string; treeSha: string }> {
  const ref = await githubGet<{ object: { sha: string } }>(
    `https://api.github.com/repos/${owner}/${repo}/git/ref/heads/main`,
    token
  );
  const commit = await githubGet<{ tree: { sha: string } }>(
    `https://api.github.com/repos/${owner}/${repo}/git/commits/${ref.object.sha}`,
    token
  );
  return { commitSha: ref.object.sha, treeSha: commit.tree.sha };
}

async function createTree(
  token: string,
  owner: string,
  repo: string,
  files: GithubFile[],
  baseTreeSha: string
): Promise<{ sha: string }> {
  const tree = files.map((f) => ({
    path: f.path,
    mode: "100644",
    type: "blob",
    content: Buffer.from(f.content, "base64").toString("utf-8"),
  }));
  return githubPost<{ sha: string }>(
    `https://api.github.com/repos/${owner}/${repo}/git/trees`,
    token,
    { tree, base_tree: baseTreeSha }
  );
}

async function createCommit(
  token: string,
  owner: string,
  repo: string,
  treeSha: string,
  message: string,
  parentShas: string[]
): Promise<{ sha: string }> {
  return githubPost<{ sha: string }>(
    `https://api.github.com/repos/${owner}/${repo}/git/commits`,
    token,
    { message, tree: treeSha, parents: parentShas }
  );
}

async function updateRef(
  token: string,
  owner: string,
  repo: string,
  commitSha: string
): Promise<void> {
  await githubPatch<unknown>(
    `https://api.github.com/repos/${owner}/${repo}/git/refs/heads/main`,
    token,
    { sha: commitSha, force: true }
  );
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

  let pkg: PackageData;
  try {
    pkg = JSON.parse(event.body ?? "{}") as PackageData;
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON" }) };
  }

  const required = ["name", "version", "description", "author", "githubToken", "deploymentTarget"] as const;
  for (const field of required) {
    if (!pkg[field]) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: `Missing required field: ${field}` }) };
    }
  }

  const token = pkg.githubToken;

  // Get GitHub username from token
  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "Agentsmith/1.0",
    },
  });
  if (!userRes.ok) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: "Invalid GitHub token" }) };
  }
  const ghUser = await userRes.json() as { login: string };
  const owner = ghUser.login;

  // Build all file contents
  const apmYml = generateApmYml(pkg);
  const lockYaml = generateLockYaml(pkg);
  const readme = generateReadme(pkg, owner);
  const primitiveFiles = buildFileTree(pkg);

  const allFiles: GithubFile[] = [
    { path: "apm.yml", content: Buffer.from(apmYml).toString("base64") },
    { path: "apm.lock.yaml", content: Buffer.from(lockYaml).toString("base64") },
    { path: "README.md", content: Buffer.from(readme).toString("base64") },
    ...primitiveFiles.map((f) => ({
      path: f.path,
      content: Buffer.from(f.content).toString("base64"),
    })),
  ];

  let repoFullName: string;
  let repoHtmlUrl: string;

  try {
    const repo = await createRepo(token, pkg.name, pkg.description);
    repoFullName = repo.full_name;
    repoHtmlUrl = repo.html_url;
  } catch (err) {
    const msg = (err as Error).message;
    const alreadyExists = msg.includes("name already exists");
    console.error("Create repo failed", err);
    return {
      statusCode: 422,
      headers,
      body: JSON.stringify({
        error: alreadyExists
          ? `A repository named "${pkg.name}" already exists on your account. Delete it on GitHub first, or choose a different package name.`
          : `Failed to create repo: ${msg}`,
      }),
    };
  }

  try {
    const [, repoName] = repoFullName.split("/");
    const { commitSha: initCommitSha, treeSha: initTreeSha } = await getInitialCommit(token, owner, repoName!);
    const tree = await createTree(token, owner, repoName!, allFiles, initTreeSha);
    const commit = await createCommit(
      token,
      owner,
      repoName!,
      tree.sha,
      "feat: initialise apm package via Agentsmith",
      [initCommitSha]
    );
    await updateRef(token, owner, repoName!, commit.sha);
  } catch (err) {
    console.error("Commit failed", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: `Failed to push files: ${(err as Error).message}` }),
    };
  }

  // Log to DynamoDB
  await ddb.send(
    new PutCommand({
      TableName: TABLE,
      Item: {
        pk: `package#${owner}`,
        sk: new Date().toISOString(),
        packageName: pkg.name,
        version: pkg.version,
        repoUrl: repoHtmlUrl,
        deploymentTarget: pkg.deploymentTarget,
      },
    })
  ).catch((e) => console.error("DDB log failed", e));

  const installCmd = `apm install ${repoFullName} --target ${pkg.deploymentTarget}`;

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({
      repoUrl: repoHtmlUrl,
      installCommand: installCmd,
      fullName: repoFullName,
    }),
  };
}
