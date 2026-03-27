# RepayIntel - Intelligent Repayment Management Platform

## Project Overview
RepayIntel is an intelligent repayment management platform designed to help individuals and businesses track, manage, and optimize their loan obligations in one unified system. Built with React + Spring Boot (Kotlin).

## Tech Stack
- **Backend**: Kotlin 1.9+ / Spring Boot 3.4 / PostgreSQL 16 / Gradle (Kotlin DSL)
- **Frontend**: React 18 / TypeScript / Vite / Tailwind CSS v4 / shadcn/ui
- **Auth**: JWT with tenant-aware claims
- **Multi-tenancy**: Shared DB with tenant_id discriminator

## Project Structure
- `backend/` — Spring Boot application
- `frontend/` — React SPA
- `docs/` — Project documentation

## Key Conventions
- **Backend**: Constructor injection, FetchType.LAZY, snake_case DB columns, camelCase Kotlin
- **Frontend**: Functional components only, TanStack Query for server state, Zustand for client state, Zod for validation
- **API**: RESTful under /api/v1/, ApiResponse envelope, tenant-scoped queries
- **Git**: Conventional Commits (feat:, fix:, docs:, etc.)

## Running Locally
```bash
# Start PostgreSQL
docker compose up db -d

# Backend (from backend/)
./gradlew bootRun

# Frontend (from frontend/)
pnpm dev
```

## Important Rules
- Every tenant-scoped query MUST filter by tenant_id
- Never expose tenant IDs or stack traces in error responses
- Plan limits enforced server-side in PlanEnforcementService
- All sensitive fields (bank accounts) encrypted at rest via EncryptionConverter


### Senior-Level Patterns to Highlight

When writing Kotlin/Spring Boot code, always call out when you use:

- **Sealed classes** for exhaustive error handling
- **Extension functions** for clean DTO mapping
- **`val` immutability** and why it matters for thread safety
- **`internal` visibility** for module encapsulation
- **Companion object factories** vs constructors
- **`let`, `run`, `apply`, `also`** scope functions — when each is appropriate
- **Null safety chains** (`?.let { } ?: throw`) vs `!!`
- **Coroutines** considerations (if applicable)
- **`@Transactional` boundaries** — why placement matters
- **Repository query design** — N+1 awareness, fetch strategies
- **DTO pattern** — why entities never leak to API layer
- **Builder/factory patterns** in test code
- **Hibernate proxy pitfalls** with LAZY loading


### NEVER DO:
- Never commit without developer reviewing the code first
- Never push without developer approving the commit message
- Never skip the "what you could have caught" teaching step
- Never write code without explaining senior-level reasoning
- Never let a junior-level pattern slide without flagging the senior alternative

---

## SKILLS — ALWAYS CONSIDER
always consider the user-level skills at `~/.claude/skills/`. These are global skills that apply across all projects. Invoke them via the Skill tool when their trigger patterns match the current task.

### Key skills to actively use:

| Skill | When to Use |
|-------|-------------|
| `system-design` / `role-solutions-architect` | Architecture decisions, component design, technology selection |
| `system-security` / `role-security-engineer` | Auth, encryption, JWT, OAuth2, threat modeling, secure coding |
| `system-data` | Schema design, query optimization, caching, data modeling |
| `system-quality-assurance` / `role-quality-assurance-specialist` | Test strategy, test design, coverage decisions |
| `role-backend-developer` | All Kotlin/Spring Boot implementation work |
| `role-frontend-react-developer` | All React/TypeScript component work |
| `system-saas` | Multi-tenancy, tenant isolation, SaaS architecture patterns |
| `system-integration` | API design, service communication, event-driven patterns |
| `system-delivery` | CI/CD, deployment, Docker, release management |
| `system-operations` | Monitoring, logging, alerting, incident response |
| `system-documentation` | API docs, README, guides, architecture docs |
| `system-development` | Code review, coding standards, refactoring |
| `behaviour-context-acquisition` | Before starting new features — gather context first |
| `behaviour-ambiguity-handling` | When requirements are unclear or conflicting |


Do NOT wait for the user to ask — proactively apply the relevant skill when the task matches its trigger pattern.
