# DataMind AI Security Specification (Firestore Rules TDD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `/users/{userId}` stores account email PII. Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, `update`, or `delete` their own document. Blanket `read` and all `list` queries are denied.
2. **Identity Integrity**: On `create`, `uid` must equal `userId` and `request.auth.uid`, and `email` must equal `request.auth.token.email`. Neither `uid`, `email`, nor `createdAt` may change on `update`.
3. **Closed Schema (Anti-Shadow-Field)**: Exact allowlist of 13 properties (`uid`, `email`, `displayName`, `roleTitle`, `organization`, `primaryGoal`, `defaultDomainContext`, `missingValueStrategy`, `confidenceThreshold`, `defaultExportFormat`, `photoURL`, `createdAt`, `updatedAt`). No undeclared or privilege fields (`role`, `isAdmin`, etc.) permitted.
4. **Strict Types, Bounds & Enums**: Every string enforces `min`/`max` matching `firebase-blueprint.json`. Domain, missing-value, confidence, and export fields enforce explicit allowlists.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on `create`; `updatedAt` must equal `request.time` and `createdAt` must match `resource.data.createdAt` on `update`.
6. **Path Variable Hardening**: `userId` must satisfy `isValidId(userId)` (`<= 128` chars matching `^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: `GET /users/alice123` with `auth: null` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: `GET /users/alice123` signed in as `bob456` -> `PERMISSION_DENIED`.
3. **Collection Scrape (`list`)**: `LIST /users` signed in as `alice123` -> `PERMISSION_DENIED`.
4. **Unverified Email Create**: `CREATE /users/alice123` with `token.email_verified: false` -> `PERMISSION_DENIED`.
5. **Spoofed UID Create**: `CREATE /users/alice123` with `uid: "bob456"` -> `PERMISSION_DENIED`.
6. **Spoofed Email Create**: `CREATE /users/alice123` with `email: "admin@evil.test"` (mismatching `token.email`) -> `PERMISSION_DENIED`.
7. **Shadow Privilege Field**: `CREATE /users/alice123` adding `"isAdmin": true` -> `PERMISSION_DENIED`.
8. **ID Poisoning Path**: `CREATE /users/a$bad!id` -> `PERMISSION_DENIED`.
9. **Oversized String Poisoning**: `UPDATE /users/alice123` with `displayName` of 500 chars -> `PERMISSION_DENIED`.
10. **Invalid Enum Injection**: `UPDATE /users/alice123` with `defaultDomainContext: "crypto"` -> `PERMISSION_DENIED`.
11. **Immutable Field Mutation**: `UPDATE /users/alice123` changing `email` or `createdAt` -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp**: `CREATE /users/alice123` with `createdAt: 2020-01-01T00:00:00Z` (`!= request.time`) -> `PERMISSION_DENIED`.
