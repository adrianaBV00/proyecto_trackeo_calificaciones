# Production Readiness Review — Tracky360 (Trackeo de Calificaciones)

Multi-perspective assessment covering code quality, AWS architecture, QA readiness, and product completeness. The app is an offline-first PWA for Mexican teachers to manage grades, attendance, and student progress, backed by Cognito + API Gateway + DynamoDB.

**Watch for:**
- Password stored as unsalted SHA-256 hash locally — trivially reversible via rainbow tables (confirmed)
- Duplicate db.version(5) declarations in db.js will cause Dexie upgrade errors on fresh installs (confirmed)
- syncService marks all records as SYNCED when no API URL is configured, silently discarding the sync contract (confirmed)
- ProtectedRoute creates its own useAuth instance separate from the app tree, causing redundant session DB queries on every route (confirmed)
- No tests exist for auth flow, sync service, or any critical path — only UI components and utility services have test coverage (confirmed)
- No CSRF protection and no rate limiting on the Cognito direct-call pattern from the frontend (confirmed)

---

## High-level view

The authentication system implements a dual-layer model: Cognito for cloud JWT tokens and a local IndexedDB-based session with SHA-256 password hashing. The local hash serves as an offline credential gate, but SHA-256 without salt or iteration is the weakest viable choice, and the password is stored in a table without encryption-at-rest guarantees. When Cognito is unreachable the app silently falls back to local-only auth, which is appropriate for offline-first but means a stolen device with browser access exposes password hashes.

The sync pipeline follows a sound architectural pattern — pull before push, batch processing, conflict detection — but degrades poorly. When no API URL is configured (the current default until deployment), it marks everything SYNCED without actually transmitting data. This means a teacher could use the app for months, deploy the backend later, and find zero records queued for upload because they were already marked synced. The data exists in IndexedDB but the sync metadata is lost.

The Dexie schema in db.js has grown organically to 10 versions, but version 5 is declared twice with different table sets. Dexie uses the last declaration for a given version number, so the `plantillasPersonalizadas` table from the first v5 block may not be created depending on initialization order. This is a latent schema corruption risk.

The cross-screen data flow between Planeación, Calendario, and Mis Actividades is well-designed: PlaneacionSemanalScreen creates a calendar event + optional bridged evaluation using the shared `useCreateEvaluation` hook, links them via `evaluacionId`, and CalendarScreen redirects edits of linked events to their source screen. The weak point is that this bidirectional link relies on ad-hoc `evaluacionId` fields without foreign key enforcement, so deletions can leave orphaned references (partially mitigated by `cleanupOrphanedEvents` on mount).

Test coverage is concentrated on services and UI components related to grades spreadsheet functionality. Zero coverage exists for authentication, synchronization, evaluation creation, calendar operations, or any end-to-end flow. The 29 test files cover ~15% of the codebase by module count.

---

<details>
<summary>Issues (14)</summary>

1. **Unsalted SHA-256 password hash** — Replace with PBKDF2 (available via Web Crypto) or Argon2 WASM. Even for offline-only verification, SHA-256 without salt is insufficient.
2. **Duplicate db.version(5)** — Merge the two version(5) blocks into a single declaration to avoid Dexie ignoring one table set.
3. **Sync marks data SYNCED without backend** — When no API URL is configured, keep records as PENDING (or introduce a LOCAL status) so data is ready to push when the backend is eventually deployed.
4. **ProtectedRoute instantiates standalone useAuth** — useAuth reads IndexedDB on every mount. Since ProtectedRoute wraps the entire app layout, this duplicates the session check that AppContext/SyncContext already performs. Share auth state via context instead.
5. **No auth token refresh propagation to sync** — When `getActiveSession` refreshes Cognito tokens, the new token is stored in DB but `_autoSyncToken` in syncService keeps the stale one until the next `useEffect` cycle fires.
6. **clearStaleDataOnLogin is dead code** — The function exists but is never called; the equivalent logic was inlined into `login()`. Remove or unify.
7. **CORS AllowOrigins wildcard on S3 bucket** — The uploads bucket allows `*` origins for PUT, enabling any site to upload files if it obtains a presigned URL. Lock to the deployment domain.
8. **No retry/backoff strategy** — syncService stops retrying a table on the first batch error. Add exponential backoff for transient failures.
9. **No test coverage for critical paths** — Add integration tests for: auth register/login/logout, sync push/pull, evaluation creation, and CalificacionesCell save flow.
10. **useSync enables autoSync on mount with stale token** — The hook calls `enableAutoSync(authToken)` inside useEffect with `[]` deps, so the initial token (often null) is captured and never updated inside the interval.
11. **CalendarScreen orphan cleanup on every mount** — `cleanupOrphanedEvents` runs on every navigation to /calendario. This is an O(n) scan that should be debounced or moved to a background sync cycle.
12. **PlaneacionSemanalScreen sets syncStatus as string 'pending'** — The calendar event is added with `syncStatus: 'pending'` (string) while the rest of the app uses numeric `SYNC_STATUS.PENDING (0)`. This record will never be picked up by sync.
13. **No input sanitization on event/evaluation names** — User-provided strings are `.trim()`-ed but not sanitized for HTML. Since React escapes by default this is low-risk, but PDF generation (jsPDF) may render injected content.
14. **HomeScreen redirect to /nuevo-ciclo can loop** — If WizardCicloScreen fails to create a ciclo, the user is redirected back to Home which checks `!configStatus.ciclo` and redirects again.

</details>

---

<details>
<summary>Details</summary>

## 1. FullStack Developer — Code Quality and React Patterns

### Unsalted SHA-256 password hashing

`authService.js` uses `crypto.subtle.digest('SHA-256', ...)` without a per-user salt or key-stretching iterations. The same password always produces the same hash, making the IndexedDB `sesionUsuario` table vulnerable to precomputed rainbow table attacks on any device with physical or debug access. Web Crypto's `deriveBits` with PBKDF2 is available in all target browsers and would fix this with minimal code change:

```javascript
// Recommended replacement:
async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
}
```

### ProtectedRoute redundant auth instantiation

`ProtectedRoute` calls `useAuth()` which triggers an async `getActiveSession()` read from IndexedDB. But `useAuth` is also called in `LoginScreen`, and auth state is implicitly managed by `SyncContext` which reads the session token. Every protected route navigation re-queries the DB unnecessarily. The fix is to lift auth state into a shared `AuthContext` provider that wraps the entire app, and have `ProtectedRoute` consume it.

### Stale closure in useSync auto-sync interval

```javascript
// useSync.js — enableAutoSync is called with initial authToken (often null):
useEffect(() => {
  enableAutoSync(authToken); // captures initial value
  // ...
}, []); // never re-runs
```

The second `useEffect` that calls `updateSyncToken(authToken)` updates the module-level `_autoSyncToken` variable, but the `enableAutoSync` function already registered its own interval closure. This works by accident because the interval reads `_autoSyncToken` (not a captured value), but the `handleOnline` listener was already bound with the old reference. The code relies on module-level mutation for correctness, which is fragile.

### db.js version 5 declared twice

Lines defining `db.version(5)` appear twice — once adding `plantillasPersonalizadas` and once adding `alertasRiesgo`. Dexie will use the last `version(5)` call, potentially losing the first definition's table. Since version 6+ re-declares both tables, the issue only manifests during a fresh install that somehow stops at version 5, but it signals schema management debt.

### Bundle size concerns

The dependency on `@aws-sdk/client-cognito-identity-provider` (listed in package.json) pulls a heavy SDK, but `cognitoService.js` doesn't import it — it uses raw `fetch` against Cognito's HTTP API. The SDK dependency should be removed from package.json to reduce bundle size.

---

## 2. AWS Architecture — Security, Sync, and Infrastructure

### Cognito user pool password policy mismatch

The SAM template sets `RequireUppercase: false` while `cognitoService.js` translates `InvalidPasswordException` as "mínimo 8 caracteres, una mayúscula y un número." The error message promises uppercase is required, but the pool doesn't enforce it. Users may set weak passwords that Cognito accepts but that the UI claims are invalid.

### API Gateway authorization scope misconfiguration

The HTTP API authorizer requires the `openid` scope. Standard Cognito `USER_PASSWORD_AUTH` flow returns an ID token and access token, but the ID token doesn't carry scopes. If the authorizer validates against `openid` scope on the ID token, requests may be rejected. The `buildAuthHeaders` function sends `Bearer {idToken}`, which might need to be the access token depending on API Gateway's JWT validation logic.

### S3 bucket CORS allows all origins for PUT

```yaml
CorsConfiguration:
  CorsRules:
    - AllowedOrigins: ["*"]
```

This permits any website to upload to the bucket if given a presigned URL. The presigned URL generation isn't in the reviewed code, but the bucket's CORS should be restricted to the deployment domain.

### Sync marks data SYNCED without transmission

When `AWS_CONFIG.api.baseUrl` is empty (development/pre-deployment), `runSync` iterates all tables and marks `PENDING` records as `SYNCED` without sending them anywhere. This permanently loses the sync intent. If the teacher later deploys the backend, those records won't sync. The correct behavior is either to skip the sync entirely or to introduce a third status like `LOCAL_ONLY`.

### Single-table DynamoDB design is sound

The PK/SK pattern (`USER#{userId}` / `{tableName}#{recordId}`) with a GSI on `updatedAt` supports the pull-by-table-and-date access pattern efficiently. PAY_PER_REQUEST billing is appropriate for the unpredictable usage pattern of individual teachers. Point-in-time recovery is enabled. This is well-designed.

### No WAF or throttling on API Gateway

The HTTP API has no throttling configuration. A misbehaving sync loop or leaked endpoint could generate unlimited Lambda invocations. Consider adding default throttle limits at the stage level.

---

## 3. QA/Release Manager — Test Coverage and Error Handling

### Test coverage gaps

29 test files exist, covering:
- Grades spreadsheet service (unit + property-based)
- Keyboard navigation hook
- UI components (CalificacionesCell, CalificacionesTable, CalificacionesFilters)
- Utility services (correlación, promedios, periodos, reportes)

**Not tested:**
- `authService.js` (register, login, logout, session restore)
- `syncService.js` (push, pull, conflict resolution, auto-sync)
- `cognitoService.js` (sign up, sign in, token refresh)
- `useCreateEvaluation` hook
- `useAuth` hook
- Any screen-level integration
- Database migration paths (version upgrades)
- PlaneacionSemanalScreen → Calendar bridge
- Offline → online transition behavior

### Error handling gaps that could cause crashes

1. `PlaneacionSemanalScreen.handleEventSubmit` writes `syncStatus: 'pending'` (string) instead of the numeric constant `SYNC_STATUS.PENDING`. The `.where('syncStatus').equals(0)` query in syncService will never find these records.

2. `useCreateEvaluation.submitEvaluation` throws on service errors with `finally { setLoading(false) }`. If the caller doesn't catch, React's error boundary will unmount the screen. Callers do wrap in try/catch, but `PlaneacionSemanalScreen` only catches around the non-bridge path — if `submitEvaluation` throws during the bridge flow, the toast shows but the event is already committed to DB, creating an inconsistent state.

3. `login()` in `authService.js` clears ALL data tables when a different user logs in. If the clear fails partway through (e.g., table doesn't exist), subsequent tables are still cleared via `try/catch` per table, but the user gets a partial state without notification.

4. `CalendarScreen` calls `cleanupOrphanedEvents()` on every mount without error boundary protection. If the function throws (e.g., concurrent DB access during migration), the screen won't render.

### Deployment process

No CI/CD configuration was found in the repository (no `.github/workflows`, no `buildspec.yml`, no deployment scripts). The SAM template exists but there's no automated pipeline to deploy it. Build and deployment are manual.

---

## 4. Product Owner (Education) — User Flows and Data Integrity

### Auth flow UX issues

- After registration, the user is NOT auto-logged in (confirmed in `useAuth.register`). The register function returns without calling login. The teacher must manually navigate to login and re-enter credentials. This is a friction point for non-technical users.
- No "forgot password" flow exists. If a teacher forgets their password, they have no recovery path (Cognito supports it but no UI is implemented).
- No email confirmation UI exists (`cognitoConfirmSignUp` is exported but never called from any screen).

### Data integrity risk: user switching

The `login()` function detects when a different user logs in and clears ALL local data tables. This is documented as "datos se re-descargan del cloud vía sync pull" — but if the backend isn't deployed yet, the data is permanently destroyed. A teacher sharing a device with a colleague would lose all locally-entered grades on the next login switch.

### Cross-screen sync: Planeación → Calendario → Mis Actividades

The bridge works for the happy path: create event in Planeación with `crearActividad=true` → evaluation created + calendar event linked. CalendarScreen correctly routes linked events to their source screen for editing. The gap is deletion: when PlaneacionSemanalScreen deletes an event with a linked evaluation, it dynamically imports `deleteEvaluation` which cascades to calificaciones. But if that evaluation already has grades, the teacher loses grade data by deleting a planning event — with only a generic "Eliminar evento" confirmation dialog that doesn't mention grade data will be lost.

### Grade entry ergonomics

CalificacionesCell implements keyboard navigation (arrows, Enter to advance, digit-to-start-edit) which is appropriate for bulk data entry. The `handleSaveGradeWithNav` wrapper advances focus after save. The 0-10 range with 0.1 step matches Mexican grading scales. The semáforo (traffic light) color coding for mastery levels is educationally sound.

One concern: the cell validates `isValidGradeValue` on save but shows a brief error flash (2s timeout) without persisting feedback. A teacher typing quickly might not notice the flash and think the grade was saved when it wasn't.

### Feature completeness

The app covers the core feature set comprehensively:
- Group and student management with auto-numbering
- Multi-method grade capture (spreadsheet, voice, OCR, bulk)
- Attendance tracking
- Weekly planning with calendar bridge
- Analysis with three views (group, individual, boleta)
- PDF export for reports
- Offline-first with background sync
- Configuration wizard for school year setup

Missing for production:
- Password recovery
- Email verification
- Multi-device conflict resolution UI (conflicts are detected but no user-facing resolution exists)
- Data export/backup for teachers (beyond PDF)
- Audit trail or undo for bulk operations (clearing grades via deletion)

### Student auto-numbering

`StudentForm` only sends `nombreCompleto` — the comment confirms the service assigns `numeroDeLista` automatically based on alphabetical order. This is correct for Mexican schools where list numbers are alphabetical. Import via CSV does allow explicit `numeroDeLista` assignment with validation (1-50, no duplicates).

</details>

---

<details>
<summary>File map</summary>

| File | Role |
|------|------|
| `src/services/authService.js` | Register/login/logout with local SHA-256 + optional Cognito, session management, user-switch data clearing |
| `src/services/syncService.js` | Push/pull orchestration, auto-sync interval, batch processing, event emitter |
| `src/services/cognitoService.js` | Raw fetch against Cognito Identity Provider API (no SDK), sign up/in/out/refresh |
| `src/services/awsConfig.js` | Centralized env-var config for region, Cognito, API Gateway, S3 |
| `src/hooks/useAuth.js` | React hook wrapping authService, session restore on mount, exposes login/register/logout |
| `src/hooks/useSync.js` | React hook wrapping syncService, event listener for UI state, auto-sync lifecycle |
| `src/hooks/useCreateEvaluation.js` | Shared evaluation creation logic: auto-tema, periodo detection, calendar event bridge |
| `src/context/SyncContext.jsx` | Global sync state provider reading Cognito token from DB reactively |
| `src/screens/CalificacionesScreen.jsx` | Grade spreadsheet with filters, keyboard nav, voice/OCR/bulk modals, inline evaluation creation |
| `src/screens/PlaneacionSemanalScreen.jsx` | Weekly planning grid, event CRUD, bridge to evaluations via useCreateEvaluation |
| `src/screens/CalendarScreen.jsx` | Monthly calendar + upcoming events panel, linked event routing, orphan cleanup |
| `src/screens/HomeScreen.jsx` | Dashboard: greeting, today's actions, quick access, group summary, onboarding redirect |
| `src/screens/AnalisisUnifiedScreen.jsx` | Tab container for group analysis, student report, and boleta sub-screens |
| `src/screens/LoginScreen.jsx` | Login page wrapper, redirects if authenticated |
| `src/screens/CentroConfiguracionScreen.jsx` | Configuration hub: account, school year, groups, subjects, thresholds |
| `src/components/auth/ProtectedRoute.jsx` | Auth guard wrapper, redirects to /login if no session |
| `src/components/grades/CalificacionesCell.jsx` | Editable grade cell with keyboard nav, validation, accessibility labels |
| `src/navigation/AppRouter.jsx` | Route definitions, lazy loading, protected route wrapping, legacy redirects |
| `src/data/db.js` | Dexie schema definitions (versions 1-10), 30+ tables |
| `infra/template.yaml` | SAM template: Cognito, HTTP API Gateway, Lambda sync functions, DynamoDB single-table, S3 |
| `package.json` | Dependencies and scripts |

</details>
