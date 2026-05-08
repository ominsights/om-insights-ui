# Contributing to om-insights-admin-portal-ui

The Admin Portal is the Angular frontend for OmInsights. It is a thin client: all business rules, auth truth, documents, billing, and AI orchestration go through the Business Service API.

## Prerequisites

Baseline OmInsights tools: Python 3.11, Node.js 20+ for current UI/CDK tooling, AWS CLI, and Docker. Install only the tools needed by this repo.

- Node 20 or newer for the current Angular 21 package set
- npm
- Business Service running at `http://localhost:8005` for local API calls

Python and CodeArtifact are not required for UI-only work. If you are also setting up a Python service, configure pip once:

```bash
aws codeartifact login --tool pip --domain ominsights --domain-owner 119623945317 --repository ominsights-python --region ap-south-1
```

## Install

```bash
cd admin-portal
npm install
```

## Configure Environment

The Angular app reads API URLs from `admin-portal/src/environments/`. The root `.env.example` is only a human-readable local setup reference.

## Run Locally

```bash
cd admin-portal
npm start
```

Runs Angular at `http://localhost:4200`.

## Test

```bash
cd admin-portal
npm test
```

## Verify

```bash
cd admin-portal
npm run build -- --configuration=production
```

## Shared Layer

The UI does not import `ominsights-shared` directly. It depends on the Business Service API contract.

Shared repo: https://github.com/ominsights/ominsights-shared

Platform onboarding: https://github.com/ominsights/ominsights-docs/blob/main/ONBOARDING.md
