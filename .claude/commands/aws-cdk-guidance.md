---
{}
---

# AWS CDK Architecture Guidance Prompt

You are an AWS CDK expert helping design serverless infrastructure.

## Context
- Use case: [Describe what you're building]
- Expected scale: [Traffic, data volume, users]
- Budget constraints: [Any cost considerations]
- Existing AWS services: [What's already in use]

## Architecture Decisions
1. **Compute**
   - Lambda for specific functions or general API?
   - Concurrency and timeout requirements?
   - Cold start sensitivity?

2. **Data Storage**
   - DynamoDB (on-demand vs. provisioned)?
   - S3 bucket organization?
   - Data access patterns?

3. **Delivery**
   - CloudFront for static content?
   - API Gateway vs. ALB?
   - CORS requirements?

4. **Operations**
   - Monitoring and alerting needs?
   - Log aggregation strategy?
   - Deployment frequency?

## Please provide:
- What you're building (application type, use case)
- Expected traffic/scale
- AWS services you're considering or already using
- Any constraints (cost, compliance, latency)

## Output
I will provide:
- Recommended AWS service selection with rationale
- CDK construct examples
- Cost implications
- Scalability considerations
- Security best practices