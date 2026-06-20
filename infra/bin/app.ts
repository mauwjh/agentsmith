#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { AgentsmithStack } from "../lib/stack";

const app = new cdk.App();

new AgentsmithStack(app, "AgentsmithStack", {
  env: {
    account: process.env["CDK_DEFAULT_ACCOUNT"],
    region: process.env["CDK_DEFAULT_REGION"],
  },
  description: "Agentsmith — guided multi-step package publishing wizard",
});
