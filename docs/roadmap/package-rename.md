# RepayIntel — Package Rename Plan

**Status**: Planned
**Priority**: P3 (low — internal-only, no user impact)

---

## Scope

Rename the Java/Kotlin package from `com.credilink` to `com.repayintel` across the entire backend.

## What Changes

| Area | Current | Target |
|------|---------|--------|
| Package declarations | `package com.credilink.*` | `package com.repayintel.*` |
| Directory structure | `backend/src/main/kotlin/com/credilink/` | `backend/src/main/kotlin/com/repayintel/` |
| Test directory | `backend/src/test/kotlin/com/credilink/` | `backend/src/test/kotlin/com/repayintel/` |
| Spring component scan | `com.credilink` | `com.repayintel` |
| Logging config | `com.credilink` in application-prod.yml | `com.repayintel` |
| Application class | `com.credilink.CrediLinkApplication` | `com.repayintel.RepayIntelApplication` |
| Gradle group | `com.credilink` | `com.repayintel` |

## What Does NOT Change

- Database schema, table names, column names (no migration needed)
- Flyway migration files (SQL, not package-dependent)
- Frontend code (no Java package references)
- API endpoints (URL paths are independent of packages)
- Docker configuration
- Environment variables

## Estimated Impact

- ~160 source files (package declaration + imports)
- ~4 test files
- ~5 config files (Gradle, application YAML, logging)
- Directory rename (mv command)

## Approach

1. Create a dedicated branch: `refactor/package-rename`
2. Use IntelliJ's "Rename Package" refactoring (handles all references automatically)
3. Verify build: `./gradlew clean build`
4. Verify tests: `./gradlew test`
5. Verify Flyway migrations still apply on clean DB
6. Verify application starts and all endpoints respond
7. Single commit, single PR

## Risk

Low. This is a mechanical refactoring with no logic changes. The build will catch any missed references immediately. Flyway migrations are SQL files and are not affected by package names.

## Prerequisites

- No other branches with active backend work (to avoid merge conflicts across 160 files)
- Clean CI pipeline to verify the build (see backlog item: GitHub Actions)
