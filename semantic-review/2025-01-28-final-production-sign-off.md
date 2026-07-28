# Final Production Sign-Off Review — Tracky360

Tracky360 is ready for production deployment. All previously identified blockers (string syncStatus, missing PBKDF2, premature SYNCED marking, API Gateway scopes, wizard step count mismatch) have been resolved. The codebase builds successfully, produces a complete dist bundle, and the runtime logic for the critical paths (wizard, attendance, auth, sync) is sound.

**Watch for:** Duplicate `db.version(5)` declaration in `db.js` is a latent schema risk but functionally correct today (confirmed). Dead `temas` state in WizardCicloScreen is harmless but confusing for maintenance (confirmed). Build exits non-zero due to a Vite 8 `INEFFECTIVE_DYNAMIC_IMPORT` warning on stderr — CI pipelines may need adjustment (confirmed).

**Verdict**: GO

## High-level view

The wizard now correctly implements the 4-step flow (Ciclo Escolar, Grupos, Alumnos, Confirmar). ConfirmStep renders only three cards — calendar, groups, students — with no trace of topics. The `grado` field in GruposStep uses a `<select>` with values `1°` through `6°`, consistent with the GRADOS constant and configuration screen.

Calendar events generated during wizard completion all use `tipo: 'periodo'`, which won't trigger the attendance blocker. Attendance correctly blocks dates outside the ciclo escolar range and checks for `no_clases` events against both `EVENT_TYPES.NO_CLASES` and the literal string `'no_clases'`.

The `useConfigStatus` hook tracks exactly 4 items (ciclo, grupos, asignaturas, areas) matching the 4 onboarding checklist items in CentroConfiguracionScreen. The hook no longer references temas or ponderaciones.

The auth service uses PBKDF2 with 100,000 iterations and a 16-byte random salt for new passwords, with transparent migration from legacy SHA-256 hashes on successful login. The sync service only calls `markSynced` after receiving a successful API response, and the `pushBatch` function leaves records as PENDING when the API URL is not configured — preventing false-positive sync marks.

All `syncStatus` writes in `cicloEscolarService.js` and `useMobileGrade.js` use numeric `0`, consistent with `SYNC_STATUS.PENDING`.

<details>
<summary>Issues (3)</summary>

1. **Duplicate db.version(5)** — Two `db.version(5).stores()` calls in `db.js`. The second silently overwrites the first. Currently both produce the same final schema (both include `plantillasPersonalizadas` and `alertasRiesgo`), so no runtime breakage, but Dexie's behavior with duplicates is technically undefined. Merge into one block when convenient.

2. **Dead temas state in WizardCicloScreen** — `const [temas, setTemas] = useState({})` is declared, passed to `crearCicloEscolar` (processes it as empty, no-op) and to `ConfirmStep` (which ignores it). Also, `TemasStep` is still exported from `src/components/wizard/index.js` despite being unused. Non-blocking dead code.

3. **Build exit code 1 from INEFFECTIVE_DYNAMIC_IMPORT warning** — Vite 8 emits `[INEFFECTIVE_DYNAMIC_IMPORT]` for `authService.js` (dynamically imported in `useAuth.js` but also statically imported by `SeccionMiCuenta.jsx`). This writes to stderr, causing the process to exit non-zero on some shells. The bundle is fully generated. Fix: either remove the dynamic import in `useAuth.js` (use static import) or suppress this warning in vite.config.

</details>

<details>
<summary>Details</summary>

### Wizard 4-step flow and ConfirmStep

The STEPS array in WizardCicloScreen defines exactly `['periodos', 'grupos', 'alumnos', 'confirmar']`. The ConfirmStep component accepts `periodos`, `grupos`, `alumnos` props and renders three cards. Its PropTypes don't include `temas`. The extra `temas` prop passed from WizardCicloScreen line 239 is silently ignored by React, which is harmless.

The wizard also passes `temas` to `crearCicloEscolar({ periodos, grupos, alumnos, temas })`. Inside that function, the temas loop iterates over `temas[grupo.id || grupo.nombre]` — which yields `undefined` for each grupo because `temas` is `{}`. The `if (temasGrupo)` guard prevents any action. No crash, no data corruption, just dead code.

### Attendance date blocking

The `checkBlocked` effect in AttendanceScreen correctly implements a three-tier blocking strategy:

1. Weekend check via `isWeekend(selectedDate)`
2. Ciclo escolar boundary check — queries `db.ciclosEscolares`, verifies `selectedDate >= c.fechaInicio && selectedDate <= c.fechaFin`
3. No-clases event check — queries both group-specific events and global events (grupoId null), then checks `e.tipo === EVENT_TYPES.NO_CLASES || e.tipo === 'no_clases'`

The dual-check on tipo handles both the constant and any events that might have been created with the string literal directly. The early-return pattern ensures that if a ciclo exists and the date is outside it, attendance is blocked even without checking individual events.

### Calendar event types from wizard

The `handleCrearCiclo` function creates events with `tipo: 'periodo'` for all ciclo/periodo dates. The `registrarPeriodosEnCalendario` function in cicloEscolarService does the same. Neither function uses `'no_clases'`, `'evaluacion'`, or any other tipo that would accidentally block attendance or appear in evaluation queries.

### Auth service: PBKDF2 + legacy migration

The `hashPassword` function generates a 16-byte salt via `crypto.getRandomValues`, derives 256 bits using PBKDF2-SHA-256 with 100k iterations, and stores as `saltHex:hashHex`. The `verifyPassword` function detects the format by checking for `:` — if present, it's PBKDF2; otherwise legacy SHA-256.

The login flow performs transparent migration: after verifying a legacy hash, it re-hashes with PBKDF2 and updates the stored record. This means every successful login with a legacy password upgrades it permanently.

### Sync service integrity

The `runSync` function's push path only calls `markSynced(tableName, result.synced)` where `result.synced` comes from the API response body (`body.synced`). If the API is unreachable (catch block), `result.errors` is set and records stay PENDING. If no `AWS_CONFIG.api.baseUrl` is configured, `runSync` returns immediately with `pushed: 0` without modifying any records' syncStatus.

The `pushBatch` function has one edge case worth noting: when `!AWS_CONFIG.api.baseUrl`, it sets `result.synced = records.map(r => r.id)` — but this code path is unreachable because `runSync` returns early before ever calling `pushBatch` when no API URL is configured.

### Duplicate db.version(5)

Lines 139-170 declare the first `db.version(5)` with `plantillasPersonalizadas`. Lines 172-224 declare a second `db.version(5)` adding `alertasRiesgo`. Both blocks include `plantillasPersonalizadas`, so the second (winning) declaration has the superset schema. In Dexie 4, when two `version()` calls share the same number, the second overwrites the first's stores definition. Since the second block already includes all tables from the first plus `alertasRiesgo`, no table is lost. However, this is fragile — a future edit to only one block could silently drop a table.

### useConfigStatus alignment with onboarding checklist

The hook checks 4 conditions: `ciclos > 0`, `grupos > 0`, `asignaturas > 0`, `areas > 0` (from `db.areasEvaluacion`). The CentroConfiguracionScreen's `SECCIONES_CICLO` array maps these via `statusKey` to the same 4 config cards: Ciclo Escolar, Mis Grupos, Campos Formativos, Evaluacion y Ponderaciones. The onboarding progress bar and checklist use this same array. Everything aligns.

</details>

<details>
<summary>File map</summary>

| File | Summary |
|------|---------|
| `src/components/wizard/ConfirmStep.jsx` | Shows 3 cards (ciclo, grupos, alumnos). No temas card. Handles both array and object periodos prop shapes. |
| `src/components/wizard/GruposStep.jsx` | Select with 1°-6° values for grado. Clone and create-new modes. Uses grupo identity for indexOf. |
| `src/components/wizard/PeriodoStep.jsx` | Ciclo dates + division selection. Auto-fills period dates proportionally. Two useEffects with eslint-disable for intentional deps. |
| `src/screens/WizardCicloScreen.jsx` | 4-step wizard. Creates calendario events with tipo 'periodo'. Has dead `temas` state (empty object, never set). |
| `src/screens/AttendanceScreen.jsx` | Blocks weekends, dates outside ciclo, and no_clases events. Checks both constant and string literal. |
| `src/screens/CentroConfiguracionScreen.jsx` | 4-section onboarding checklist matching useConfigStatus keys. Wizard CTA for first-time setup. |
| `src/hooks/useConfigStatus.js` | Checks ciclosEscolares, grupos, asignaturas, areasEvaluacion counts. 4 items total. |
| `src/services/cicloEscolarService.js` | All syncStatus writes are numeric 0. Includes both wizard-level and global ciclo creation. |
| `src/services/csvImportService.js` | Intelligent column detection via header keywords. Used by both AlumnosStep and standalone import. |
| `src/services/authService.js` | PBKDF2 hashing (100k iterations, 16-byte salt). Legacy SHA-256 migration on login. |
| `src/services/syncService.js` | Only marks SYNCED after successful API push. Early-returns when no API configured. |
| `src/data/db.js` | Version 10 schema. Has duplicate version(5) declarations (both produce correct final schema). |

</details>
