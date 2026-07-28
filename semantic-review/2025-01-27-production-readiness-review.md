# Production Readiness Review — Tracky360 PWA

## Verdict: NO-GO

The three originally identified blockers (SHA-256 without salt, string syncStatus in PlaneacionSemanalScreen, sync marking everything SYNCED without upload) have been correctly fixed. However, the fixes were incomplete — the same string `syncStatus: 'pending'` bug persists in two other files, and the API Gateway authorizer configuration will reject all authenticated requests in production.

**Watch for:**
- `syncStatus: 'pending'` (string instead of numeric `0`) still present in `cicloEscolarService.js` (5 occurrences) and `useMobileGrade.js` (3 occurrences) — **confirmed BLOCKER**, these records will never sync
- `AuthorizationScopes: [openid]` in API Gateway with a UserPoolClient that doesn't define OAuth flows — **likely BLOCKER**, all sync API calls will return 401 in production
- Duplicate `db.version(5)` declarations in `db.js` — **confirmed**, second call silently overwrites the first

---

## High-level view

The PBKDF2 migration in `authService.js` is well implemented: 100k iterations, random 16-byte salt, stored as `salt:hash`, with transparent fallback for legacy SHA-256 hashes that auto-migrates on successful login. The `verifyPassword` function correctly handles both formats.

The sync service correctly leaves records as PENDING when no API URL is configured or no token is available, and only marks SYNCED after a successful server response. The retry logic with exponential backoff in `syncPush.mjs` and pagination in `syncPull.mjs` are solid.

The `PlaneacionSemanalScreen` fix is correct (line 205: `syncStatus: 0`), but the same migration was not applied to `cicloEscolarService.js` or `useMobileGrade.js`, which still write string `'pending'`. These strings never match the numeric `=== 0` comparison in `getPendingRecords`, so affected records are silently orphaned.

The API Gateway template declares `AuthorizationScopes: [openid]` but the UserPoolClient only enables `ALLOW_USER_PASSWORD_AUTH` without configuring `AllowedOAuthFlows` or `AllowedOAuthScopes`. Cognito's `InitiateAuth` with `USER_PASSWORD_AUTH` does not include the `openid` scope in the access token's `scope` claim, which means the API Gateway authorizer will deny every request.

---

<details>
<summary>Issues (7)</summary>

1. **String syncStatus in cicloEscolarService.js** — 5 places write `syncStatus: 'pending'` instead of `SYNC_STATUS.PENDING` (0). These records will never be picked up for sync. Fix: import `SYNC_STATUS` from constants and use `SYNC_STATUS.PENDING`.
2. **String syncStatus in useMobileGrade.js** — 3 places write `syncStatus: 'pending'`. Mobile grade saves will never sync to the cloud. Same fix.
3. **API Gateway openid scope mismatch** — `AuthorizationScopes: [openid]` requires the access token to contain this scope, but `USER_PASSWORD_AUTH` tokens don't include it without OAuth flow configuration. Fix: either remove `AuthorizationScopes` from the authorizer (validate only audience/issuer) or add `AllowedOAuthFlows`/`AllowedOAuthScopes` to the UserPoolClient.
4. **Duplicate db.version(5) in db.js** — Two separate `db.version(5).stores()` calls exist. Dexie's behavior with duplicate version numbers is undefined/last-wins, meaning the `plantillasPersonalizadas` table defined in the first call may not be created on upgrade. Fix: merge into a single `version(5)` block.
5. **S3 CORS AllowedOrigins: ["*"]** — The uploads bucket allows any origin for GET/PUT. For a production app storing student evidence, restrict to the actual frontend domain.
6. **CORS missing production domain** — The API Gateway CORS configuration includes `https://tracky360.com` but if the actual deployment uses `www.tracky360.com` or a CloudFront distribution URL, those requests will be blocked.
7. **`hashPasswordPublic` still exported** — The old insecure SHA-256 function remains exported. While only used internally for legacy verification, the public export could be accidentally used by future code. Consider making it private or renaming to `_legacyHashSHA256`.

</details>

---

<details>
<summary>Details</summary>

### syncStatus string contamination in cicloEscolarService and useMobileGrade

The original blocker fix in `PlaneacionSemanalScreen` changed `syncStatus: 'pending'` to `syncStatus: 0`. But the same pattern exists in:

**`src/services/cicloEscolarService.js`** — functions `clonarGrupos`, `clonarEstudiantes`, `clonarTemas`, `crearGruposNuevos`, `crearTemasNuevos` all write:
```js
syncStatus: 'pending',  // BUG: should be SYNC_STATUS.PENDING (0)
```

**`src/hooks/useMobileGrade.js`** — the mobile grading flow writes:
```js
syncStatus: 'pending'  // BUG: should be SYNC_STATUS.PENDING (0)
```

The sync service's `getPendingRecords` filters with `.equals(SYNC_STATUS.PENDING)` which is `0`. A string `'pending'` will never match, so these records are permanently orphaned from sync. For `cicloEscolarService` this means all groups, students, and topics created via the new-school-year wizard will never reach the cloud. For `useMobileGrade` it means grades entered via the mobile interface will never sync.

### API Gateway AuthorizationScopes vs USER_PASSWORD_AUTH

The template configures:
```yaml
AuthorizationScopes:
  - openid
```

When using `InitiateAuth` with `AuthFlow: USER_PASSWORD_AUTH`, Cognito returns tokens without OAuth scopes in the access token. The `scope` claim is only populated when using OAuth flows (Authorization Code, Implicit) with a client that has `AllowedOAuthScopes` defined.

API Gateway's JWT authorizer checks that the `scope` claim in the access token contains all listed `AuthorizationScopes`. Since the token won't have `openid`, every sync request will get a 401.

Note: if the authorizer evaluates the ID token (which contains different claims), this might not apply. However, the standard HTTP API JWT authorizer uses the access token for scope validation. The `IdentitySource` is set to `$request.header.Authorization`, and the client sends the ID token as a Bearer token (`buildAuthHeaders` uses `idToken`). This creates an additional mismatch — the authorizer expects an access token but receives an ID token. Testing against the deployed stack is needed to confirm exact behavior, but the configuration is non-standard and likely to fail.

### Duplicate db.version(5) declarations

```
db.version(5).stores({ ...plantillasPersonalizadas... });
db.version(5).stores({ ...alertasRiesgo... });  // overwrites first
```

Dexie processes version declarations sequentially. The second call replaces the schema for version 5, meaning `plantillasPersonalizadas` might not be created during a fresh install or upgrade from version 4. Users who already ran the first declaration on their device will have the table; new users won't. This leads to silent runtime errors when accessing `db.plantillasPersonalizadas`.

### PBKDF2 implementation review

The implementation is correct:
- 16-byte random salt via `crypto.getRandomValues`
- 100,000 iterations of PBKDF2 with SHA-256
- 256-bit derived key
- Salt stored alongside hash as `saltHex:hashHex`
- Legacy verification with transparent migration on login

One minor observation: the `changePassword` function's JSDoc comment still says "Almacena el hash SHA-256 de la nueva contraseña" but the implementation correctly calls the PBKDF2 `hashPassword`. This is cosmetic.

### Sync service correctness

The corrected flow:
1. If no `AWS_CONFIG.api.baseUrl` → returns early with `{ pushed: 0 }` and leaves records as PENDING. Correct.
2. If no token → emits `sync_complete` without modifying any records. Correct.
3. On successful push → marks only server-confirmed IDs as SYNCED. Correct.
4. On server/network error → leaves records as PENDING (via `result.errors`). Correct.

The `pushBatch` function no longer marks everything as SYNCED in local-only mode — it returns `synced` IDs but those are only processed in the main loop which requires `AWS_CONFIG.api.baseUrl`. Wait — actually, looking again at `pushBatch`:

```js
if (!AWS_CONFIG.api.baseUrl) {
  // No API configured — mark all as synced (local-only mode)
  result.synced = records.map(r => r.id);
  return result;
}
```

But the caller (`runSync`) already returns early before reaching the push loop:
```js
if (!AWS_CONFIG.api.baseUrl) {
  return { pushed: 0, pulled: 0, conflicts: 0, error: null };
}
```

So `pushBatch` with `!AWS_CONFIG.api.baseUrl` is dead code that will never execute. Harmless but confusing.

### CalificacionesCell keyboard navigation

The implementation is solid: read-mode intercepts Arrow keys, Tab, digits; edit-mode handles Enter/Tab (save + propagate) and Escape (cancel). The `autoEdit` prop uses a ref to prevent infinite re-render loops. The `onBlur` handler calls `handleSave` which validates before persisting — this ensures no invalid data on accidental blur.

### CalendarScreen today refresh

Correctly handles the "teacher leaves tab open overnight" scenario:
```js
useEffect(() => {
  const refresh = () => setToday(new Date());
  window.addEventListener('focus', refresh);
  const interval = setInterval(refresh, 60 * 60 * 1000);
  return () => { ... };
}, []);
```

### useCreateEvaluation periodoId auto-detection

The hook correctly auto-detects the periodo when the caller doesn't provide one:
```js
if (!finalPeriodoId && data.fecha && (periodosGlobales || []).length > 0) {
  const match = periodosGlobales.find(
    p => data.fecha >= p.fechaInicio && data.fecha <= p.fechaFin
  );
  if (match) finalPeriodoId = String(match.id);
}
```

This ensures evaluations from Planeacion appear in the Mapa de Dominio. The string comparison for ISO dates works correctly for YYYY-MM-DD format.

</details>

---

## Categorized findings

### BLOCKER (must fix before deploy)

| # | Issue | Confidence | Impact |
|---|-------|-----------|--------|
| 1 | `syncStatus: 'pending'` (string) in `cicloEscolarService.js` — 5 occurrences | confirmed | Groups/students/topics from wizard never sync |
| 2 | `syncStatus: 'pending'` (string) in `useMobileGrade.js` — 3 occurrences | confirmed | Mobile grades never sync |
| 3 | API Gateway `AuthorizationScopes: [openid]` with `USER_PASSWORD_AUTH` flow | likely | All sync API calls return 401 |

### HIGH (fix within first week)

| # | Issue | Confidence | Impact |
|---|-------|-----------|--------|
| 4 | Duplicate `db.version(5)` — `plantillasPersonalizadas` may not exist for new users | confirmed | Runtime crash when accessing custom templates |
| 5 | S3 uploads bucket CORS: `AllowedOrigins: ["*"]` | confirmed | Overly permissive; any site can PUT to the bucket |

### MEDIUM (fix within first month)

| # | Issue | Confidence | Impact |
|---|-------|-----------|--------|
| 6 | CORS may block production if actual domain differs from `tracky360.com` | possible | Frontend sync calls fail with CORS errors |
| 7 | `hashPasswordPublic` (insecure SHA-256) remains exported | confirmed | Future developer might accidentally use it |
| 8 | Dead code path in `pushBatch` (local-only mode marks as synced) | confirmed | Confusing; could mask future bugs if early return is removed |

### LOW (nice to have)

| # | Issue | Confidence | Impact |
|---|-------|-----------|--------|
| 9 | `changePassword` JSDoc still says "SHA-256" | confirmed | Misleading documentation |
| 10 | `getPendingCount` uses `toArray()` + filter instead of indexed query on all tables | confirmed | Performance concern at scale (60 students * 50 evals) |

---

## Recommended fix sequence

1. Global find-replace `syncStatus: 'pending'` → `syncStatus: SYNC_STATUS.PENDING` (import from constants) in `cicloEscolarService.js` and `useMobileGrade.js`
2. Remove `AuthorizationScopes` from the API Gateway authorizer in `template.yaml` (keep audience + issuer validation, which is sufficient for single-app setups)
3. Merge the two `db.version(5)` blocks into one
4. Restrict S3 CORS to the actual frontend domain
5. Deploy and test sync end-to-end with a real Cognito user

After items 1-3, re-assess for GO.
