# RepayIntel — Architecture Overview

## Tech Stack

| Layer        | Technology                                              |
|--------------|---------------------------------------------------------|
| Backend      | Kotlin 1.9+ / Spring Boot 3.4 / PostgreSQL 16 / Gradle (Kotlin DSL) |
| Frontend     | React 19 / TypeScript / Vite / Tailwind CSS v4 / shadcn/ui          |
| Auth         | JWT with tenant-aware claims                            |
| Real-time    | STOMP/WebSocket with polling fallback                   |

## Project Structure

```
backend/    Spring Boot application
frontend/   React SPA
docs/       Project documentation
infra/      Docker and deployment configuration
```

## Backend Layering

The backend follows a standard layered architecture:

- **Controllers** (20) — REST endpoints under `/api/v1/`. Input validation and auth checks.
- **Services** (30+) — Business logic, transaction boundaries, event publishing.
- **Repositories** (25+) — Spring Data JPA interfaces with tenant-scoped query methods.
- **Entities** (27) — JPA entities mapped to PostgreSQL tables.

Conventions:

- Constructor injection exclusively (no field injection).
- `FetchType.LAZY` on all associations.
- `snake_case` for database columns, `camelCase` for Kotlin properties.

## Frontend Architecture

233 TypeScript files organized by feature:

```
src/
  api/          API client functions (Axios)
  components/   Shared UI components (shadcn/ui based)
  hooks/        Custom React hooks
  pages/        Route-level page components
  stores/       Zustand client state stores
  types/        Shared TypeScript interfaces and enums
```

Key patterns:

- Route-level code splitting via `React.lazy` and `Suspense`.
- **TanStack Query** for all server state (caching, refetching, optimistic updates).
- **Zustand** for client-only state (UI preferences, modals, filters).
- **Zod** for runtime schema validation on forms and API responses.

## API Design

All endpoints live under `/api/v1/` and return a consistent `ApiResponse` envelope:

```json
{
  "status": "SUCCESS",
  "message": "...",
  "data": { },
  "pagination": { "page": 0, "size": 20, "totalElements": 100 }
}
```

- **Error handling**: `GlobalExceptionHandler` maps exceptions to structured error responses. No stack traces leak to clients.
- **Authorization**: `@PreAuthorize` annotations on controller methods enforce role-based access.
- **Dynamic queries**: Specification pattern for filterable, sortable list endpoints.

## Database

- **Engine**: PostgreSQL 16.
- **Migrations**: Flyway-managed, 50 migration scripts applied in order.
- **ID strategy**: UUIDs as primary keys.
- **Timestamps**: `TIMESTAMPTZ` for all date/time columns.
- **Money**: `DECIMAL(18,2)` for all monetary values — no floating-point types.
