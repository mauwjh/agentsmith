# Agentsmith

A guided multi-step wizard that helps developers create and publish Microsoft APM (Agent Package Manager) packages to GitHub.

## What it does

Walk through 8 steps to publish a complete APM package:

1. **GitHub Auth** — OAuth with `repo` + `read:user` scopes
2. **Package Identity** — name, version, description, author (pre-filled from GitHub)
3. **Deployment Target** — Claude Code / GitHub Copilot / Codex
4. **Select Primitives** — instructions, skills, agents, prompts, hooks
5. **Define Primitives** — forms per type + AI generation via Bedrock (Claude Haiku); browse and include community skills from `github/awesome-copilot`
6. **Dependencies** — APM packages and MCP servers
7. **Scripts** — optional `apm run` commands
8. **Review & Publish** — preview generated files, create GitHub repo, push in one commit

Install command shown on success: `apm install username/package-name --target claude`

## Project Structure

```
agentsmith/
├── frontend/          # React + TypeScript + Vite
├── lambdas/           # Lambda handlers (auth, generate, publish, skills)
├── infra/             # AWS CDK stack
└── README.md
```

## Prerequisites

- Node.js 20+
- AWS CLI configured (`aws configure`)
- AWS CDK CLI: `npm install -g aws-cdk`
- A GitHub account

## Setup

### 1. Register a GitHub OAuth App

1. Go to https://github.com/settings/applications/new
2. Fill in:
   - **Application name**: Agentsmith
   - **Homepage URL**: `https://your-cloudfront-domain.cloudfront.net` (update after deploy)
   - **Authorization callback URL**: `https://your-api-id.execute-api.{your-region}.amazonaws.com/prod/auth/callback`
3. Click **Register application**
4. Note the **Client ID** and generate a **Client Secret**

### 2. Install dependencies

```bash
# Root
npm install

# Lambdas
cd lambdas && npm install && cd ..

# Infra
cd infra && npm install && cd ..

# Frontend
cd frontend && npm install && cd ..
```

### 3. Build Lambda handlers

```bash
cd lambdas && npm run build
```

### 4. Bootstrap CDK (first time only)

```bash
cd infra
cdk bootstrap
```

### 5. Deploy the stack

```bash
cd infra
cdk deploy
```

After deployment, note the outputs:
- `AgentsmithApiUrl` — your API Gateway URL
- `AgentsmithFrontendUrl` — your CloudFront URL
- `AgentsmithFrontendBucket` — S3 bucket name
- `AgentsmithGithubOAuthSecretArn` — Secrets Manager ARN
- `AgentsmithDynamoTable` — DynamoDB table name

### 6. Populate the GitHub OAuth secret

```bash
aws secretsmanager update-secret \
  --secret-id agentsmith/github-oauth \
  --secret-string '{"clientId":"YOUR_CLIENT_ID","clientSecret":"YOUR_CLIENT_SECRET"}'
```

### 7. Update the GitHub OAuth App callback URL

Go back to your GitHub OAuth App settings and update the callback URL to the `AgentsmithApiUrl` value + `/auth/callback`.

### 8. Build and deploy the frontend

```bash
cd frontend
cp .env.example .env
# Edit .env and set VITE_API_URL to your AgentsmithApiUrl value

npm run build

# Deploy to S3
aws s3 sync dist/ s3://YOUR_FRONTEND_BUCKET_NAME --delete

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id YOUR_DISTRIBUTION_ID \
  --paths "/*"
```

### 9. Enable Bedrock model access

In the AWS Console, go to **Amazon Bedrock → Model access** in your deployment region and enable access for:

- `Anthropic Claude Haiku` (`anthropic.claude-haiku-4-5-20251001-v1:0`)

## Local development

```bash
# Run frontend dev server
cd frontend
VITE_API_URL=https://your-api-id.execute-api.{your-region}.amazonaws.com/prod npm run dev
```

The frontend will be available at http://localhost:3000.

## Architecture

```
Browser
  │
  ├── CloudFront → S3 (React SPA)
  │
  └── API Gateway
        ├── GET  /auth/github        → AuthFn Lambda
        ├── GET  /auth/callback      → AuthFn Lambda
        ├── POST /generate           → GenerateFn Lambda → Bedrock (Claude Haiku)
        ├── POST /publish            → PublishFn Lambda → GitHub API
        └── GET  /skills/community   → SkillsFn Lambda → GitHub API (github/awesome-copilot)

DynamoDB (single table):
  - Rate limiting: pk=ratelimit#{username}#{date}
  - Generate cache: pk=cache#{promptHash}
  - Community skills cache: pk=cache#community-skills
  - Package log: pk=package#{owner}

Secrets Manager:
  - agentsmith/github-oauth: { clientId, clientSecret }
```

## AI generation

The `/generate` endpoint calls Claude Haiku on AWS Bedrock. It is:
- **Rate limited** to 10 invocations per GitHub user per day
- **Cached** for 7 days using a SHA-256 hash of `(normalised description + sorted primitive types)`

If the same description has been generated before, the cached result is returned without a Bedrock call.

## Community skills

The `/skills/community` endpoint fetches the skill catalogue from the `github/awesome-copilot` repository and caches it in DynamoDB for 24 hours. Users can browse and select community skills in the wizard; selected skills are added to `apm.yml` as scoped dependencies and their package (`github/awesome-copilot`) is added to `apm.lock.yaml`.

## APM package structure

Published repos follow this layout:

```
my-package/
├── apm.yml
├── apm.lock.yaml
├── README.md
└── .apm/
    ├── instructions/
    │   └── rule-1.instructions.md
    ├── skills/
    │   └── my-skill/
    │       └── SKILL.md
    ├── agents/
    │   └── my-agent.agent.md
    ├── prompts/
    │   └── my-prompt.prompt.md
    └── hooks/
        └── my-hook.json
```

The `.claude/` (or `.github/` / `.codex/`) directory mirrors `.apm/` contents after `apm install`.

## Cost estimate

| Service | Usage | ~Monthly cost |
|---------|-------|---------------|
| Lambda | 1000 invocations | < $0.01 |
| API Gateway | 1000 requests | < $0.01 |
| DynamoDB | On-demand | < $0.01 |
| S3 + CloudFront | Low traffic | ~$0.50 |
| Bedrock (Haiku) | 100 generations | ~$0.05 |
| Secrets Manager | 1 secret | ~$0.40 |

Rate limiting and caching keep Bedrock costs near zero at typical usage levels.
