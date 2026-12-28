# Requirements Document

## Introduction

The MindMate frontend (`mindmate/frontend`, React 19 + Vite + TypeScript) has known `npm audit` findings, including a critical Vite dev-server remote code execution advisory (GHSA-p4f5-76q4-ffq7) in vite 8.3.6. This spec upgrades or documents each finding while keeping exact version pinning. The findings below come from an earlier audit run and are re-confirmed during implementation, not trusted blindly.

Earlier findings (to be re-confirmed):
- critical: vite 8.3.6 (GHSA-p4f5-76q4-ffq7, reported fixed in 8.4.6)
- critical: cross-spawn (transitive)
- high: parse5 (transitive, likely via jsdom)
- 7 moderate: minimatch via typescript-eslint

## Glossary

- **Frontend**: The package at `mindmate/frontend`.
- **Audit_Tool**: `npm audit --json` run in the Frontend.
- **Package_Manifest**: `mindmate/frontend/package.json` and its lockfile.
- **Finding**: One vulnerable package reported by the Audit_Tool.
- **Dev_Only**: A Finding whose package is not included in the production output of `vite build`.
- **Decision_Record**: `mindmate/docs/decisions/0005-frontend-security-deps.md`.
- **Verification_Suite**: vitest (48 existing tests), eslint, `tsc -b`, and `vite build`.
- **Upgrade_Process**: The implementation work that changes Package_Manifest.

## Requirements

### Requirement 1: Re-confirm audit findings

**User Story:** As a maintainer, I want the current audit findings re-confirmed, so that upgrades target real, verified advisories.

#### Acceptance Criteria

1. WHEN the Upgrade_Process starts, THE Upgrade_Process SHALL run the Audit_Tool and record each Finding with its severity, advisory ID, and dependency path.
2. WHEN a fixed version is chosen for a Finding, THE Upgrade_Process SHALL confirm that version against the official GitHub advisory or the npm registry.
3. IF a fixed version cannot be confirmed from an official source, THEN THE Upgrade_Process SHALL mark that version "UNVERIFIED" in the Decision_Record.

### Requirement 2: Upgrade vite to the patched version

**User Story:** As a maintainer, I want vite upgraded to the first patched version, so that the dev-server RCE is closed.

#### Acceptance Criteria

1. THE Package_Manifest SHALL pin vite to the first patched version confirmed under Requirement 1.
2. WHEN vite is upgraded, THE Upgrade_Process SHALL keep the other pinned Vite-related packages (@vitejs/plugin-react, @tailwindcss/vite, vitest) compatible with the new vite version.

### Requirement 3: Resolve or document remaining findings

**User Story:** As a maintainer, I want every remaining finding fixed or documented, so that no finding is silently ignored.

#### Acceptance Criteria

1. WHEN a Finding has a non-breaking fix, THE Upgrade_Process SHALL apply it through an exact-pinned upgrade or an npm `overrides` entry.
2. IF a Finding cannot be fixed without a breaking change, THEN THE Upgrade_Process SHALL record in the Decision_Record the package, severity, reason, and whether the Finding is Dev_Only.
3. WHEN the Upgrade_Process finishes, THE Audit_Tool SHALL report 0 critical and 0 high Findings, or each remaining critical or high Finding SHALL be documented under criterion 3.2.

### Requirement 4: Keep dependency rules

**User Story:** As a maintainer, I want the project's dependency rules kept, so that builds stay reproducible.

#### Acceptance Criteria

1. THE Package_Manifest SHALL use exact versions with no `^` or `~` prefix for every dependency and `overrides` entry.
2. WHEN a dependency version changes, THE Decision_Record SHALL state a one-line reason for that change.
3. IF a new dependency is strictly needed, THEN THE Upgrade_Process SHALL add it with an exact version and a one-line reason in the Decision_Record.

### Requirement 5: Verify no regression

**User Story:** As a maintainer, I want the upgrade verified, so that no existing behavior regresses.

#### Acceptance Criteria

1. WHEN the upgrade is complete, THE Verification_Suite SHALL show all 48 existing vitest tests passing.
2. WHEN the upgrade is complete, THE Verification_Suite SHALL show eslint with 0 errors and 0 warnings.
3. WHEN the upgrade is complete, THE Verification_Suite SHALL show `tsc -b` with 0 errors.
4. WHEN the upgrade is complete, THE Verification_Suite SHALL show `vite build` exiting with code 0.

### Requirement 6: Record the outcome

**User Story:** As a maintainer, I want the outcome recorded, so that the residual risk is visible later.

#### Acceptance Criteria

1. WHEN verification passes, THE Upgrade_Process SHALL write the Decision_Record containing advisory IDs, before and after versions, and residual risk.
2. THE Decision_Record SHALL list every item marked "UNVERIFIED".

### Requirement 7: Respect environment constraints

**User Story:** As a maintainer, I want the upgrade to fit the constrained dev machine, so that it runs without filling the C: drive or touching the repository history.

#### Acceptance Criteria

1. THE Upgrade_Process SHALL set TEMP, TMP, and npm_config_cache to directories on the D: drive before any npm or node command.
2. THE Upgrade_Process SHALL run tools through `node_modules\.bin\*.cmd` and not through npx.
3. THE Upgrade_Process SHALL leave the dev server unstarted.
4. THE Upgrade_Process SHALL leave changes uncommitted for the orchestrator to commit.
