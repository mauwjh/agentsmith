import * as path from "path";
import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

export class AgentsmithStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ── DynamoDB ──────────────────────────────────────────────────────────────
    const table = new dynamodb.Table(this, "AgentsmithTable", {
      tableName: "agentsmith",
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: "ttl",
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // ── Secrets Manager ───────────────────────────────────────────────────────
    const githubOAuthSecret = new secretsmanager.Secret(this, "GithubOAuthSecret", {
      secretName: "agentsmith/github-oauth",
      description: "GitHub OAuth App credentials for Agentsmith",
      secretObjectValue: {
        clientId: cdk.SecretValue.unsafePlainText("REPLACE_WITH_YOUR_GITHUB_CLIENT_ID"),
        clientSecret: cdk.SecretValue.unsafePlainText("REPLACE_WITH_YOUR_GITHUB_CLIENT_SECRET"),
      },
    });

    // ── S3 + CloudFront ───────────────────────────────────────────────────────
    const frontendBucket = new s3.Bucket(this, "FrontendBucket", {
      bucketName: `agentsmith-frontend-${this.account}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const oac = new cloudfront.S3OriginAccessControl(this, "FrontendOAC", {
      description: "OAC for Agentsmith frontend",
    });

    const distribution = new cloudfront.Distribution(this, "FrontendDistribution", {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(frontendBucket, {
          originAccessControl: oac,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      defaultRootObject: "index.html",
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
        },
      ],
    });

    const frontendOrigin = `https://${distribution.distributionDomainName}`;

    // ── Lambda shared config ──────────────────────────────────────────────────
    const lambdaDir = path.join(__dirname, "../../lambdas/dist");

    const commonEnv: Record<string, string> = {
      TABLE_NAME: table.tableName,
      FRONTEND_ORIGIN: frontendOrigin,
      NODE_OPTIONS: "--enable-source-maps",
    };

    // ── Auth Lambda ───────────────────────────────────────────────────────────
    const authFn = new lambda.Function(this, "AuthFn", {
      functionName: "agentsmith-auth",
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "auth/handler.handler",
      code: lambda.Code.fromAsset(lambdaDir),
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      environment: {
        ...commonEnv,
        GITHUB_OAUTH_SECRET_ARN: githubOAuthSecret.secretArn,
      },
    });
    githubOAuthSecret.grantRead(authFn);

    // ── Publish Lambda ────────────────────────────────────────────────────────
    const publishFn = new lambda.Function(this, "PublishFn", {
      functionName: "agentsmith-publish",
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "publish/handler.handler",
      code: lambda.Code.fromAsset(lambdaDir),
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      environment: commonEnv,
    });
    table.grantWriteData(publishFn);

    // ── Generate Lambda ───────────────────────────────────────────────────────
    const generateFn = new lambda.Function(this, "GenerateFn", {
      functionName: "agentsmith-generate",
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "generate/handler.handler",
      code: lambda.Code.fromAsset(lambdaDir),
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      environment: commonEnv,
    });
    table.grantReadWriteData(generateFn);

    // Bedrock access for generate Lambda
    generateFn.addToRolePolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: ["bedrock:InvokeModel"],
        resources: [
          "arn:aws:bedrock:*::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0",
          `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/global.anthropic.claude-haiku-4-5-20251001-v1:0`,
        ],
      })
    );

    // ── Skills Lambda ─────────────────────────────────────────────────────────
    const skillsFn = new lambda.Function(this, "SkillsFn", {
      functionName: "agentsmith-skills",
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "skills/handler.handler",
      code: lambda.Code.fromAsset(lambdaDir),
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      environment: commonEnv,
    });
    table.grantReadWriteData(skillsFn);

    // ── API Gateway ───────────────────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "AgentsmithApi", {
      restApiName: "agentsmith-api",
      description: "Agentsmith API",
      deployOptions: {
        stageName: "prod",
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
      },
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ["Content-Type", "Authorization", "X-Github-Token"],
      },
    });

    const authIntegration = new apigateway.LambdaIntegration(authFn);
    const publishIntegration = new apigateway.LambdaIntegration(publishFn);
    const generateIntegration = new apigateway.LambdaIntegration(generateFn);
    const skillsIntegration = new apigateway.LambdaIntegration(skillsFn);

    // /auth/github
    const authResource = api.root.addResource("auth");
    const githubResource = authResource.addResource("github");
    githubResource.addMethod("GET", authIntegration);

    // /auth/callback
    const callbackResource = authResource.addResource("callback");
    callbackResource.addMethod("GET", authIntegration);

    // /publish
    const publishResource = api.root.addResource("publish");
    publishResource.addMethod("POST", publishIntegration);

    // /generate
    const generateResource = api.root.addResource("generate");
    generateResource.addMethod("POST", generateIntegration);

    // /skills/community
    const skillsResource = api.root.addResource("skills");
    const communityResource = skillsResource.addResource("community");
    communityResource.addMethod("GET", skillsIntegration);

    // Construct the API base URL without referencing api.url (which would create a circular
    // dependency through the deployment/stage resources back to the Lambda integration).
    const apiBaseUrl = `https://${api.restApiId}.execute-api.${this.region}.amazonaws.com/prod`;
    authFn.addEnvironment("API_BASE_URL", apiBaseUrl);

    // ── Outputs ───────────────────────────────────────────────────────────────
    new cdk.CfnOutput(this, "ApiUrl", {
      value: api.url,
      description: "API Gateway URL",
      exportName: "AgentsmithApiUrl",
    });

    new cdk.CfnOutput(this, "FrontendUrl", {
      value: frontendOrigin,
      description: "CloudFront frontend URL",
      exportName: "AgentsmithFrontendUrl",
    });

    new cdk.CfnOutput(this, "FrontendBucketName", {
      value: frontendBucket.bucketName,
      description: "S3 bucket for frontend deployment",
      exportName: "AgentsmithFrontendBucket",
    });

    new cdk.CfnOutput(this, "GithubOAuthSecretArn", {
      value: githubOAuthSecret.secretArn,
      description: "ARN of the GitHub OAuth credentials secret",
      exportName: "AgentsmithGithubOAuthSecretArn",
    });

    new cdk.CfnOutput(this, "DynamoTableName", {
      value: table.tableName,
      description: "DynamoDB table name",
      exportName: "AgentsmithDynamoTable",
    });
  }
}
