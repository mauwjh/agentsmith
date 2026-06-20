import {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
  Context,
} from "aws-lambda";
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";

const sm = new SecretsManagerClient({});

interface GithubOAuthSecret {
  clientId: string;
  clientSecret: string;
}

interface GithubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GithubUser {
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string;
}

const FRONTEND_ORIGIN = process.env["FRONTEND_ORIGIN"] ?? "";
const SECRET_ARN = process.env["GITHUB_OAUTH_SECRET_ARN"] ?? "";

async function getOAuthCredentials(): Promise<GithubOAuthSecret> {
  const res = await sm.send(
    new GetSecretValueCommand({ SecretId: SECRET_ARN })
  );
  if (!res.SecretString) throw new Error("Secret has no string value");
  return JSON.parse(res.SecretString) as GithubOAuthSecret;
}

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  };
}

export async function handler(
  event: APIGatewayProxyEvent,
  _context: Context
): Promise<APIGatewayProxyResult> {
  const origin = event.headers["origin"] ?? event.headers["Origin"] ?? FRONTEND_ORIGIN;
  const headers = corsHeaders(origin);

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  const path = event.path;

  // GET /auth/github — redirect to GitHub OAuth
  if (path.endsWith("/auth/github") && event.httpMethod === "GET") {
    const creds = await getOAuthCredentials();
    const state = Math.random().toString(36).slice(2);
    const params = new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: `${process.env["API_BASE_URL"] ?? ""}/auth/callback`,
      scope: "public_repo read:user user:email",
      state,
    });
    return {
      statusCode: 302,
      headers: {
        ...headers,
        Location: `https://github.com/login/oauth/authorize?${params.toString()}`,
      },
      body: "",
    };
  }

  // GET /auth/callback — exchange code for token
  if (path.endsWith("/auth/callback") && event.httpMethod === "GET") {
    const code = event.queryStringParameters?.["code"];
    if (!code) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Missing code parameter" }),
      };
    }

    const creds = await getOAuthCredentials();
    const tokenRes = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          code,
        }),
      }
    );

    const tokenData = (await tokenRes.json()) as GithubTokenResponse;

    if (tokenData.error || !tokenData.access_token) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: tokenData.error ?? "token_exchange_failed",
          description: tokenData.error_description,
        }),
      };
    }

    // Fetch GitHub user profile
    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github.v3+json",
      },
    });
    const user = (await userRes.json()) as GithubUser;

    // Redirect to frontend with token + user info
    const frontendParams = new URLSearchParams({
      token: tokenData.access_token,
      username: user.login,
      name: user.name ?? user.login,
      email: user.email ?? "",
      avatar: user.avatar_url,
    });

    return {
      statusCode: 302,
      headers: {
        ...headers,
        Location: `${FRONTEND_ORIGIN}/#/auth/callback?${frontendParams.toString()}`,
      },
      body: "",
    };
  }

  return {
    statusCode: 404,
    headers,
    body: JSON.stringify({ error: "Not found" }),
  };
}
