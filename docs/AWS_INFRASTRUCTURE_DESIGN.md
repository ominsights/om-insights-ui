# OmInsights AWS Infrastructure Design

> **Version:** 1.0  
> **Last Updated:** December 29, 2025  
> **Status:** Approved for P0 Implementation  
> **Author:** OmInsights Engineering Team

## Executive Summary

This document defines the AWS infrastructure architecture for OmInsights platform. The design prioritizes **cost efficiency** for an early-stage startup while maintaining **production-grade reliability** and **scalability**.

**Key Design Principles:**
- Pay-per-use wherever possible (Lambda, API Gateway)
- Minimize idle costs (no always-on EC2 instances)
- Use managed services (less ops overhead)
- Design for 10x growth without re-architecture
- Keep monthly costs under $100 for P0

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Design Decisions & Rationale](#2-design-decisions--rationale)
3. [Service-by-Service Specification](#3-service-by-service-specification)
4. [Cost Analysis](#4-cost-analysis)
5. [Networking & Security](#5-networking--security)
6. [Deployment Strategy](#6-deployment-strategy)
7. [Monitoring & Observability](#7-monitoring--observability)
8. [Scaling Strategy](#8-scaling-strategy)
9. [Disaster Recovery](#9-disaster-recovery)
10. [Infrastructure as Code](#10-infrastructure-as-code)

---

## 1. Architecture Overview

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        OMINSIGHTS AWS INFRASTRUCTURE                             │
│                        (Cost-Optimized Production Architecture)                  │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  EXTERNAL                                                                        │
│  ┌──────────────┐  ┌──────────────┐                                             │
│  │  Admin       │  │  Business    │                                             │
│  │  Portal      │  │  Owners      │                                             │
│  └──────┬───────┘  └──────┬───────┘                                             │
│         │                 │                                                      │
│         └─────────────────┘                                                      │
│                           │                                                      │
│                           ▼                                                      │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                      AWS API GATEWAY (Regional)                          │    │
│  │                      • REST API with usage plans                         │    │
│  │                      • Rate limiting & throttling                        │    │
│  │                      • Request validation                                │    │
│  │                      • Cost: ~$3.50 per million requests                 │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
│         │                           │                           │                │
│         │ /v1/business/*            │ /v1/context-*                                │
│         ▼                           ▼                                            │
│  ┌─────────────────┐        ┌─────────────────┐                                │
│  │  AWS LAMBDA     │        │  ECS FARGATE    │                                │
│  │  business-svc   │        │  context-engine │                                │
│  │                 │        │  + mcp-server   │                                │
│  │  • 256MB RAM    │        │                 │                                │
│  │  • 15s timeout  │        │  • 0.5 vCPU     │                                │
│  │  • Python 3.11  │        │  • 1GB RAM      │                                │
│  └────────┬────────┘        └────────┬────────┘                                │
│           │                          │                                          │
│           │                          │                                          │
│           └──────────────────────────┘                                          │
│                                      │                                           │
│           ┌──────────────────────────┼──────────────────────────┐               │
│           ▼                          ▼                          ▼               │
│  ┌─────────────────┐        ┌─────────────────┐        ┌─────────────────┐      │
│  │  S3             │        │  MONGODB ATLAS  │        │  ELASTICACHE    │      │
│  │  (Documents)    │        │  (External)     │        │  SERVERLESS     │      │
│  │                 │        │                 │        │  (Redis)        │      │
│  │  • ~$0.023/GB   │        │  • M0 Free Tier │        │                 │      │
│  │                 │        │  • → M10 later  │        │  • Pay per use  │      │
│  │                 │        │  • $0 → $57/mo  │        │  • ~$0.125/hr   │      │
│  └─────────────────┘        └─────────────────┘        └─────────────────┘      │
│                                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                         SUPPORTING SERVICES                              │    │
│  │                                                                          │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │    │
│  │  │ S3           │  │ CloudWatch   │  │ Secrets      │  │ Bedrock      │ │    │
│  │  │ (Assets)     │  │ (Logs/Metrics│  │ Manager      │  │ (LLM API)    │ │    │
│  │  │              │  │  /Alarms)    │  │ (API Keys)   │  │              │ │    │
│  │  │ ~$0.023/GB   │  │ ~$5-15/mo    │  │ ~$0.40/secret│  │ Pay per token│ │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘ │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Component Summary

| Component | AWS Service | Why This Choice |
|-----------|-------------|-----------------|
| API Gateway | API Gateway (REST) | Pay-per-request, built-in throttling |
| Business Service | Lambda | Bursty traffic, scales to zero |
| Context Engine | ECS Fargate | Persistent connections, memory-intensive |
| MCP Server | ECS Fargate (sidecar) | Streamable HTTP MCP transport, co-located with Context Engine |
| Session Memory | ElastiCache Serverless | Pay-per-use Redis, no idle costs |
| Business Data | MongoDB Atlas | Free tier available, managed service |
| Assets | S3 | Cheap storage, CDN-ready |
| Secrets | Secrets Manager | Secure API key storage |
| LLM | Bedrock | AWS-native, no external API calls |

---

## 2. Design Decisions & Rationale

### Decision 1: Lambda for Business Service

**Choice:** AWS Lambda (not ECS, not EC2)

**Rationale:**
```
Traffic Pattern Analysis:
- Business registrations: ~5-20 per day initially
- Profile updates: ~10-50 per day
- Status checks: ~100-500 per day

Total: ~500 requests/day = ~0.006 requests/second average

This is EXTREMELY bursty and low-volume.
```

**Why Lambda Wins:**
| Factor | Lambda | ECS Fargate | EC2 |
|--------|--------|-------------|-----|
| Cost at 500 req/day | ~$0.01/month | ~$15/month | ~$10/month |
| Scales to zero | ✅ Yes | ❌ No | ❌ No |
| Cold start acceptable | ✅ Yes (user waits for form) | N/A | N/A |
| Ops overhead | None | Low | High |

**Decision:** Lambda is 1000x cheaper for this workload.

---

### Decision 3: ECS Fargate for Context Engine + MCP Server

**Choice:** ECS Fargate (not Lambda, not EC2)

**Rationale:**
```
Workload Characteristics:
- LLM calls: 3-15 seconds each
- MCP Server: Needs a long-lived MCP runtime with persistent client sessions
- Memory: Conversation context can be large
- Connection pooling: Redis, MongoDB connections

Lambda Limitations:
- 15 minute max timeout (LLM can be slow)
- No persistent service runtime for MCP session reuse
- Cold starts hurt user experience
- Connection pooling inefficient
```

**Why ECS Fargate Wins:**
| Factor | Lambda | ECS Fargate | EC2 |
|--------|--------|-------------|-----|
| Persistent connections | ❌ No | ✅ Yes | ✅ Yes |
| Long-running requests | ⚠️ 15min limit | ✅ Unlimited | ✅ Unlimited |
| Connection pooling | ❌ Poor | ✅ Good | ✅ Good |
| Ops overhead | None | Low | High |
| Cost (always-on) | N/A | ~$15/month | ~$10/month |

**Why Fargate over EC2:**
- No server management
- Auto-scaling built-in
- Pay per second (can scale to zero with Fargate Spot)
- Security patches automatic

**Decision:** ECS Fargate balances cost, performance, and operational simplicity.

---

### Decision 4: Co-locate Context Engine + MCP Server

**Choice:** Single ECS Task with two containers (sidecar pattern)

**Rationale:**
```
Communication Pattern:
- Context Engine calls MCP Server 2-5 times per request
- Each call: tool discovery, tool execution
- Latency matters for user experience

Options:
1. Separate ECS Services: Network latency between services
2. Single Task (sidecar): Localhost communication (0ms latency)
3. Merge into one app: Tight coupling, harder to maintain
```

**Why Sidecar Wins:**
| Factor | Separate Services | Sidecar | Merged App |
|--------|-------------------|---------|------------|
| Latency | ~5-10ms per call | ~0ms | ~0ms |
| Deployment | Independent | Together | Together |
| Scaling | Independent | Together | Together |
| Code coupling | None | None | High |
| Cost | 2x tasks | 1x task | 1x task |

**Decision:** Sidecar pattern gives best latency with clean separation.

---

### Decision 5: MongoDB Atlas (External) vs DocumentDB

**Choice:** MongoDB Atlas (not AWS DocumentDB)

**Rationale:**
```
Cost Comparison:
- MongoDB Atlas M0: FREE (512MB storage)
- MongoDB Atlas M10: $57/month (10GB storage)
- AWS DocumentDB: ~$200/month minimum (no free tier)

Feature Comparison:
- Atlas: Full MongoDB compatibility, free tier
- DocumentDB: 95% compatible, no free tier, AWS-native
```

**Why MongoDB Atlas Wins:**
| Factor | MongoDB Atlas | AWS DocumentDB |
|--------|---------------|----------------|
| Free tier | ✅ Yes (M0) | ❌ No |
| Entry cost | $0 | ~$200/month |
| MongoDB compatibility | 100% | ~95% |
| Managed backups | ✅ Yes | ✅ Yes |
| Cross-region | ✅ Yes | ⚠️ Complex |

**Decision:** Start with Atlas free tier, migrate to DocumentDB only if AWS-native is required.

---

### Decision 6: ElastiCache Serverless vs Provisioned

**Choice:** ElastiCache Serverless (not Provisioned)

**Rationale:**
```
Usage Pattern:
- Session reads: ~10-50 per minute
- Session writes: ~5-20 per minute
- Peak: 100 ops/minute
- Off-peak: Near zero

Provisioned Minimum: cache.t3.micro = ~$12/month (always on)
Serverless: Pay per ECPU + storage = ~$5-15/month (scales to near-zero)
```

**Why Serverless Wins:**
| Factor | Provisioned | Serverless |
|--------|-------------|------------|
| Minimum cost | ~$12/month | ~$0.10/month |
| Scales to zero | ❌ No | ✅ Nearly |
| Auto-scaling | Manual | Automatic |
| Ops overhead | Medium | None |

**Decision:** Serverless Redis for unpredictable, low-volume workloads.

---

### Decision 8: API Gateway (REST) vs ALB

**Choice:** API Gateway REST API (not ALB, not HTTP API)

**Rationale:**
```
Requirements:
- Rate limiting per business
- Request validation
- API key management
- Usage plans for billing

ALB: No rate limiting, no usage plans
HTTP API: Limited features, cheaper
REST API: Full features, slightly more expensive
```

**Why REST API Wins:**
| Factor | REST API | HTTP API | ALB |
|--------|----------|----------|-----|
| Rate limiting | ✅ Built-in | ❌ No | ❌ No |
| Usage plans | ✅ Yes | ❌ No | ❌ No |
| Request validation | ✅ Yes | ⚠️ Limited | ❌ No |
| Cost per million | $3.50 | $1.00 | ~$0.50 |
| Lambda integration | Native | Native | Needs config |

**Decision:** REST API for production-grade API management.

---

## 3. Service-by-Service Specification

### 3.1 Business Service (Lambda)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        BUSINESS SERVICE (Lambda)                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  Configuration:                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Function Name: ominsights-business-service                          │    │
│  │  Runtime: Python 3.11                                                │    │
│  │  Architecture: arm64 (Graviton2 - 20% cheaper)                       │    │
│  │  Memory: 256 MB                                                      │    │
│  │  Timeout: 15 seconds                                                 │    │
│  │  Reserved Concurrency: None (use account default)                    │    │
│  │  Provisioned Concurrency: None (not needed for this traffic)         │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Environment Variables:                                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  MONGODB_URI: (from Secrets Manager)                                 │    │
│  │  MONGODB_DATABASE: summarization                                     │    │
│  │  ENVIRONMENT: prod                                                   │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  API Endpoints:                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  POST   /v1/business/register        → Start registration            │    │
│  │  POST   /v1/business/verify-otp      → Verify OTP                    │    │
│  │  GET    /v1/business/{id}            → Get business profile          │    │
│  │  PUT    /v1/business/{id}            → Update business profile       │    │
│  │  DELETE /v1/business/{id}            → Soft delete business          │    │
│  │  POST   /v1/business/{id}/status     → Change status                 │    │
│  │  GET    /v1/business/{id}/tools      → List enabled tools            │    │
│  │  POST   /v1/business/{id}/tools      → Enable/disable tools          │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Dependencies:                                                               │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  → MongoDB Atlas (business data)                                     │    │
│  │  → Secrets Manager (API keys)                                        │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**IAM Role Permissions:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": "arn:aws:secretsmanager:ap-south-1:*:secret:ominsights/*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "*"
    }
  ]
}
```

---

### 3.3 Context Engine + MCP Server (ECS Fargate)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   CONTEXT ENGINE + MCP SERVER (ECS Fargate)                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ECS Cluster:                                                                │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Cluster Name: ominsights-cluster                                    │    │
│  │  Capacity Provider: FARGATE (default), FARGATE_SPOT (cost savings)   │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Task Definition:                                                            │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Family: ominsights-context-engine                                   │    │
│  │  CPU: 512 (0.5 vCPU)                                                 │    │
│  │  Memory: 1024 MB                                                     │    │
│  │  Network Mode: awsvpc                                                │    │
│  │  Requires Compatibilities: FARGATE                                   │    │
│  │                                                                      │    │
│  │  Container 1: context-engine                                         │    │
│  │  ┌─────────────────────────────────────────────────────────────┐    │    │
│  │  │  Image: {account}.dkr.ecr.ap-south-1.amazonaws.com/          │    │    │
│  │  │         ominsights-context-engine:latest                     │    │    │
│  │  │  Port: 8000                                                  │    │    │
│  │  │  CPU: 256                                                    │    │    │
│  │  │  Memory: 512 MB                                              │    │    │
│  │  │  Health Check: /health                                       │    │    │
│  │  │  Essential: true                                             │    │    │
│  │  └─────────────────────────────────────────────────────────────┘    │    │
│  │                                                                      │    │
│  │  Container 2: mcp-server (sidecar)                                   │    │
│  │  ┌─────────────────────────────────────────────────────────────┐    │    │
│  │  │  Image: {account}.dkr.ecr.ap-south-1.amazonaws.com/          │    │    │
│  │  │         ominsights-mcp-server:latest                         │    │    │
│  │  │  Port: 8001                                                  │    │    │
│  │  │  CPU: 256                                                    │    │    │
│  │  │  Memory: 512 MB                                              │    │    │
│  │  │  Health Check: /health                                       │    │    │
│  │  │  Essential: true                                             │    │    │
│  │  └─────────────────────────────────────────────────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  ECS Service:                                                                │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Service Name: context-engine-service                                │    │
│  │  Desired Count: 1 (scale to 2-3 as needed)                           │    │
│  │  Deployment: Rolling update (min 100%, max 200%)                     │    │
│  │  Load Balancer: None (API Gateway direct integration)                │    │
│  │  Service Discovery: AWS Cloud Map (context-engine.ominsights.local)  │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Environment Variables (context-engine):                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  MCP_SERVER_URL: http://localhost:8001/mcp                           │    │
│  │  REDIS_URL: (ElastiCache endpoint)                                   │    │
│  │  MONGODB_URI: (from Secrets Manager)                                 │    │
│  │  OPENAI_API_KEY: (from Secrets Manager)                              │    │
│  │  BEDROCK_REGION: ap-south-1                                          │    │
│  │  ENVIRONMENT: prod                                                   │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Environment Variables (mcp-server):                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  MONGODB_URI: (from Secrets Manager)                                 │    │
│  │  MONGODB_DATABASE: summarization                                     │    │
│  │  MCP_TRANSPORT: streamable-http                                      │    │
│  │  MCP_PORT: 8001                                                      │    │
│  │  ENVIRONMENT: prod                                                   │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### 3.5 ElastiCache Serverless (Redis)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ELASTICACHE SERVERLESS (Redis)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  Configuration:                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Cache Name: ominsights-sessions                                     │    │
│  │  Engine: Redis                                                       │    │
│  │  Type: Serverless                                                    │    │
│  │  Maximum ECPU/second: 1000 (auto-scales)                             │    │
│  │  Maximum Data Storage: 1 GB (auto-scales)                            │    │
│  │  Encryption: In-transit and at-rest                                  │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Usage:                                                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Key Pattern: session:{customer_phone}_{business_id}                 │    │
│  │  TTL: 24 hours                                                       │    │
│  │  Data: Conversation history, rolling summary                         │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│  Cost Estimate:                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  ECPU: ~100 ECPU-hours/month × $0.0034 = $0.34                       │    │
│  │  Storage: 100MB × $0.125/GB = $0.0125                                │    │
│  │  Total: ~$10-30/month (depends on usage)                             │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Cost Analysis

### P0 Phase (0-100 businesses, ~10K messages/month)

| Service | Configuration | Monthly Cost |
|---------|---------------|--------------|
| API Gateway | 50K requests | $0.18 |
| Lambda (business-service) | 5K invocations, 256MB | $0.01 |
| ECS Fargate | 1 task, 0.5 vCPU, 1GB, 24/7 | $15.00 |
| ElastiCache Serverless | Minimal usage | $10.00 |
| MongoDB Atlas | M0 Free Tier | $0.00 |
| S3 | 1GB storage | $0.03 |
| CloudWatch | Logs + basic metrics | $5.00 |
| Secrets Manager | 5 secrets | $2.00 |
| ECR | 2 images, 1GB each | $0.20 |
| **Total** | | **~$33/month** |

### P1 Phase (100-500 businesses, ~100K messages/month)

| Service | Configuration | Monthly Cost |
|---------|---------------|--------------|
| API Gateway | 500K requests | $1.75 |
| Lambda (business-service) | 20K invocations | $0.10 |
| ECS Fargate | 2 tasks | $30.00 |
| ElastiCache Serverless | Medium usage | $30.00 |
| MongoDB Atlas | M10 | $57.00 |
| S3 | 10GB storage | $0.30 |
| CloudWatch | Logs + metrics + alarms | $15.00 |
| Secrets Manager | 10 secrets | $4.00 |
| ECR | 2 images | $0.50 |
| **Total** | | **~$139/month** |

### P2 Phase (500-2000 businesses, ~1M messages/month)

| Service | Configuration | Monthly Cost |
|---------|---------------|--------------|
| API Gateway | 5M requests | $17.50 |
| Lambda (business-service) | 100K invocations | $0.50 |
| ECS Fargate | 4 tasks | $60.00 |
| ElastiCache Serverless | High usage | $60.00 |
| MongoDB Atlas | M30 | $150.00 |
| S3 | 50GB storage | $1.50 |
| CloudWatch | Full observability | $30.00 |
| Secrets Manager | 15 secrets | $6.00 |
| ECR | 2 images | $1.00 |
| **Total** | | **~$327/month** |

### Cost Optimization Tips

1. **Use Graviton2 (arm64):** 20% cheaper for Lambda and Fargate
2. **Fargate Spot:** Up to 70% savings for non-critical workloads
3. **Reserved Capacity:** Commit to 1-year for 30-50% savings (when stable)
4. **Right-size ECS:** Start with 0.5 vCPU, scale up only if needed
5. **CloudWatch Logs:** Set retention to 7-14 days (not forever)
6. **API Gateway Caching:** Cache GET requests to reduce Lambda invocations

---

## 5. Networking & Security

### VPC Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              VPC (10.0.0.0/16)                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  Availability Zone A                    Availability Zone B                  │
│  ┌─────────────────────────────┐       ┌─────────────────────────────┐      │
│  │  Public Subnet (10.0.1.0/24)│       │  Public Subnet (10.0.2.0/24)│      │
│  │  • NAT Gateway              │       │  • NAT Gateway (optional)   │      │
│  │  • ALB (if needed)          │       │                             │      │
│  └─────────────────────────────┘       └─────────────────────────────┘      │
│                                                                              │
│  ┌─────────────────────────────┐       ┌─────────────────────────────┐      │
│  │  Private Subnet (10.0.3.0/24│       │  Private Subnet (10.0.4.0/24│      │
│  │  • ECS Fargate Tasks        │       │  • ECS Fargate Tasks        │      │
│  │  • Lambda (VPC-enabled)     │       │  • Lambda (VPC-enabled)     │      │
│  └─────────────────────────────┘       └─────────────────────────────┘      │
│                                                                              │
│  ┌─────────────────────────────┐       ┌─────────────────────────────┐      │
│  │  Data Subnet (10.0.5.0/24)  │       │  Data Subnet (10.0.6.0/24)  │      │
│  │  • ElastiCache              │       │  • ElastiCache              │      │
│  └─────────────────────────────┘       └─────────────────────────────┘      │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Security Groups

| Security Group | Inbound | Outbound | Used By |
|----------------|---------|----------|---------|
| `sg-api-gateway` | 443 from 0.0.0.0/0 | All | API Gateway VPC Link |
| `sg-ecs-tasks` | 8000-8001 from sg-api-gateway | All | ECS Fargate |
| `sg-lambda` | None | All | Lambda functions |
| `sg-elasticache` | 6379 from sg-ecs-tasks, sg-lambda | None | ElastiCache |

### Secrets Management

| Secret | Service | Rotation |
|--------|---------|----------|
| `ominsights/mongodb-uri` | All services | Manual |
| `ominsights/openai-api-key` | Context Engine | Manual |
| `ominsights/langfuse-keys` | Context Engine | Manual |

### IAM Roles

| Role | Services | Permissions |
|------|----------|-------------|
| `ominsights-lambda-business-role` | Business Service Lambda | Secrets, CloudWatch |
| `ominsights-ecs-task-role` | ECS Tasks | Secrets, Bedrock, CloudWatch |
| `ominsights-ecs-execution-role` | ECS Task Execution | ECR, CloudWatch, Secrets |

---

## 6. Deployment Strategy

### CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
name: Deploy to AWS

on:
  push:
    branches: [main]
  workflow_dispatch:

jobs:
  deploy-business-service:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
      - name: Deploy Lambda
        run: |
          cd business-service
          pip install -r requirements.txt -t .
          zip -r function.zip .
          aws lambda update-function-code \
            --function-name ominsights-business-service \
            --zip-file fileb://function.zip

  deploy-context-engine:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
      - uses: aws-actions/amazon-ecr-login@v2
      - name: Build and Push
        run: |
          docker build -t ominsights-context-engine ./context-engine
          docker tag ominsights-context-engine:latest \
            ${{ secrets.ECR_REGISTRY }}/ominsights-context-engine:latest
          docker push ${{ secrets.ECR_REGISTRY }}/ominsights-context-engine:latest
      - name: Deploy to ECS
        run: |
          aws ecs update-service \
            --cluster ominsights-cluster \
            --service context-engine-service \
            --force-new-deployment
```

### Deployment Environments

| Environment | Purpose | AWS Account |
|-------------|---------|-------------|
| `dev` | Development & testing | Same account (different resources) |
| `staging` | Pre-production validation | Same account (different resources) |
| `prod` | Production | Same account (or separate for isolation) |

### Blue-Green Deployment (ECS)

```
Current (Blue)                    New (Green)
┌─────────────────┐              ┌─────────────────┐
│  Task v1.0      │              │  Task v1.1      │
│  (serving)      │              │  (testing)      │
└────────┬────────┘              └────────┬────────┘
         │                                │
         └────────────┬───────────────────┘
                      │
              ┌───────▼───────┐
              │  Target Group │
              │  (switches)   │
              └───────────────┘
```

---

## 7. Monitoring & Observability

### CloudWatch Dashboards

**Main Dashboard: OmInsights Overview**
- API Gateway: Request count, latency, 4xx/5xx errors
- Lambda: Invocations, duration, errors, throttles
- ECS: CPU, memory, task count
- ElastiCache: Cache hits, connections, memory

### CloudWatch Alarms

| Alarm | Metric | Threshold | Action |
|-------|--------|-----------|--------|
| High API Errors | 5xx errors | > 10/minute | SNS → Slack |
| Lambda Throttling | Throttles | > 0 | SNS → Slack |
| ECS High CPU | CPU Utilization | > 80% for 5 min | Auto-scale |
| ECS Task Failures | Running Task Count | < 1 | SNS → PagerDuty |
| Redis High Memory | Memory Usage | > 80% | SNS → Slack |

### Logging Strategy

| Service | Log Group | Retention |
|---------|-----------|-----------|
| API Gateway | `/aws/apigateway/ominsights` | 14 days |
| Lambda (business) | `/aws/lambda/ominsights-business-service` | 14 days |
| ECS (context-engine) | `/ecs/ominsights-context-engine` | 30 days |
| ECS (mcp-server) | `/ecs/ominsights-mcp-server` | 30 days |

### Langfuse Integration (LLM Observability)

```python
# Already integrated in Context Engine
# Tracks: LLM calls, token usage, latency, tool usage
```

---

## 8. Scaling Strategy

### Auto-Scaling Configuration

**ECS Service Auto-Scaling:**
```
Metric: Average CPU Utilization
Target: 70%
Min Tasks: 1
Max Tasks: 10
Scale-out cooldown: 60 seconds
Scale-in cooldown: 300 seconds
```

**Lambda Concurrency:**
```
Business Service: Account default (1000)
```

### Scaling Triggers

| Traffic Level | ECS Tasks | Lambda Concurrency | ElastiCache |
|---------------|-----------|-------------------|-------------|
| Low (< 100 msg/hr) | 1 | Default | Auto |
| Medium (100-1000 msg/hr) | 2 | Default | Auto |
| High (1000-5000 msg/hr) | 3-4 | Default | Auto |
| Peak (> 5000 msg/hr) | 5-10 | Increase reserved | Auto |

---

## 9. Disaster Recovery

### Backup Strategy

| Data | Backup Method | Frequency | Retention |
|------|---------------|-----------|-----------|
| MongoDB Atlas | Automated snapshots | Continuous | 7 days |
| DynamoDB | Point-in-time recovery | Continuous | 35 days |
| ElastiCache | Daily snapshots | Daily | 7 days |
| S3 | Versioning enabled | Continuous | 30 days |
| Secrets Manager | Automatic | Continuous | N/A |

### Recovery Time Objectives

| Scenario | RTO | RPO |
|----------|-----|-----|
| Single AZ failure | 0 (auto-failover) | 0 |
| ECS task crash | < 2 minutes | 0 |
| Lambda failure | Instant (retry) | 0 |
| Database corruption | < 1 hour | < 5 minutes |
| Full region failure | < 4 hours | < 1 hour |

### Multi-AZ Configuration

- ECS: Tasks spread across 2 AZs
- ElastiCache Serverless: Multi-AZ by default
- MongoDB Atlas: Replica set across AZs
- Lambda: Multi-AZ by default

---

## 10. Infrastructure as Code

### Repository Structure

```
infrastructure/
├── terraform/
│   ├── environments/
│   │   ├── dev/
│   │   │   ├── main.tf
│   │   │   ├── variables.tf
│   │   │   └── terraform.tfvars
│   │   ├── staging/
│   │   │   └── ...
│   │   └── prod/
│   │       └── ...
│   │
│   ├── modules/
│   │   ├── networking/
│   │   │   ├── main.tf          # VPC, subnets, NAT, IGW
│   │   │   ├── variables.tf
│   │   │   └── outputs.tf
│   │   │
│   │   ├── api-gateway/
│   │   │   ├── main.tf          # REST API, stages, usage plans
│   │   │   ├── variables.tf
│   │   │   └── outputs.tf
│   │   │
│   │   ├── lambda/
│   │   │   ├── main.tf          # Lambda functions, roles
│   │   │   ├── variables.tf
│   │   │   └── outputs.tf
│   │   │
│   │   ├── ecs/
│   │   │   ├── main.tf          # Cluster, service, task definition
│   │   │   ├── variables.tf
│   │   │   └── outputs.tf
│   │   │
│   │   ├── elasticache/
│   │   │   ├── main.tf          # Serverless Redis
│   │   │   ├── variables.tf
│   │   │   └── outputs.tf
│   │   │
│   │   ├── secrets/
│   │   │   ├── main.tf          # Secrets Manager
│   │   │   ├── variables.tf
│   │   │   └── outputs.tf
│   │   │
│   │   └── monitoring/
│   │       ├── main.tf          # CloudWatch dashboards, alarms
│   │       ├── variables.tf
│   │       └── outputs.tf
│   │
│   └── shared/
│       ├── backend.tf           # S3 backend for state
│       └── providers.tf         # AWS provider config
│
├── docker/
│   ├── context-engine/
│   │   └── Dockerfile
│   └── mcp-server/
│       └── Dockerfile
│
└── scripts/
    ├── deploy.sh
    ├── rollback.sh
    └── setup-secrets.sh
```

### Terraform State Management

```hcl
# shared/backend.tf
terraform {
  backend "s3" {
    bucket         = "ominsights-terraform-state"
    key            = "env/${var.environment}/terraform.tfstate"
    region         = "ap-south-1"
    encrypt        = true
    dynamodb_table = "ominsights-terraform-locks"
  }
}
```

---

## Quick Reference

### AWS Region

**Primary:** `ap-south-1` (Mumbai) - Closest to Indian users

### Resource Naming Convention

```
{project}-{service}-{environment}

Examples:
- ominsights-business-service-prod
- ominsights-context-engine-staging
```

### Tags (Required on All Resources)

```hcl
tags = {
  Project     = "OmInsights"
  Environment = "prod"
  Service     = "business-service"
  ManagedBy   = "terraform"
  CostCenter  = "platform"
}
```

### Key Endpoints

| Service | Endpoint |
|---------|----------|
| API Gateway | `https://api.ominsights.in/v1/` |
| Context Engine (internal) | `http://context-engine.ominsights.local:8000` |
| MCP Server (internal) | `http://localhost:8001` (sidecar) |
| ElastiCache | `ominsights-sessions.serverless.aps1.cache.amazonaws.com:6379` |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2024-12-29 | OmInsights Team | Initial infrastructure design |

---

*This document must be reviewed and approved before any infrastructure changes are made.*
