# Privacy/Data Safety Template

## Product data categories (placeholder)

### Account + session data

- Email / authentication state
- Business profile metadata
- Session identifiers and workspace context

### Content data

- Documents metadata (name/type/size/status)
- Optional document references or extracted chunks (as processed by backend)
- Chat sessions and message history in workspace
- Tool and KB linkage selections

### Telemetry

- Optional UI timing/error signals if collected

## In-app disclosures needed before store submission

- Does the app transmit user data to backend services? `TODO`
- Does the app store any data locally? `TODO`
- Retention window for uploaded documents and generated artifacts: `TODO`
- Deletion path for user-requested data removal: `TODO`
- Analytics SDKs used: `TODO`

## Declarations to prepare

- AI/ML usage explanation:
  - Data sent for query execution and document context inference.
  - Retention policy and deletion policy aligned with backend policy.
- User content visibility to service operators: `TODO`
- Security posture summary (auth, encryption in transit, tenant isolation): `TODO`

## Data collection minimization notes

- Capture only data required for workflow and feature delivery.
- Avoid collecting device identifiers unless necessary.
- Avoid hidden tracking data collection without user-facing disclosure.

## Final sign-off fields (fill before submission)

- Privacy policy URL: `TODO`
- Terms URL: `TODO`
- Contact email: `TODO`
- Data retention statement approved by counsel: `TODO`
