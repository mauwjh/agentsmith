---
paths:
  - "**/*.{ts,tsx}"
---

# AWS CDK TypeScript Standards

## Stack Organization
- One logical resource group per stack class
- Use construct composition for reusability
- Export stack outputs for cross-stack references
- Use meaningful stack names and resource IDs

## Infrastructure as Code
- Define all resources with explicit types
- Use environment-specific configuration objects
- Implement proper IAM policies with least privilege principle
- Add tags to all resources for cost tracking and management

## Common AWS Services
- **Lambda**: Use handler types, define environment variables explicitly
- **DynamoDB**: Configure billing mode (PAY_PER_REQUEST vs PROVISIONED), set appropriate TTL
- **S3**: Enable versioning and encryption, configure appropriate lifecycle policies
- **CloudFront**: Use OAI for S3 origins, set appropriate cache behaviors
- **API Gateway**: Define CORS policies, use request/response models

## Testing
- Use CDK assertions for template validation
- Test stack instantiation and resource properties
- Validate IAM permissions are correctly scoped
