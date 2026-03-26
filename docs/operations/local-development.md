# RepayIntel — Local Development Setup

## Prerequisites

- Java 17+
- Node.js 22+
- pnpm
- Docker
- PostgreSQL 16 (via Docker)

## Quick Start

```bash
# Start database
docker compose -f infra/docker-compose.yml up db -d

# Backend (from backend/)
cp backend/.env.example backend/.env   # fill in values
./gradlew bootRun                      # runs on port 8081 in dev

# Frontend (from frontend/)
cp frontend/.env.example frontend/.env
pnpm install
pnpm dev                               # runs on port 5173
```

## Environment Variables

Reference `backend/.env.example` and `frontend/.env.example` for the full list.

Key variables:

| Variable           | Service  | Description                        |
|--------------------|----------|------------------------------------|
| `DATABASE_URL`     | Backend  | PostgreSQL connection string       |
| `JWT_SECRET`       | Backend  | Secret for signing JWT tokens      |
| `ENCRYPTION_KEY`   | Backend  | AES key for sensitive field encryption |
| `FRONTEND_URL`     | Backend  | Allowed CORS origin                |
| `GOOGLE_CLIENT_ID` | Backend  | OAuth2 Google sign-in              |
| `YOCO_SECRET_KEY`  | Backend  | Payment gateway credentials        |
| `VITE_API_URL`     | Frontend | Backend API base URL               |

## Database

PostgreSQL 16. Flyway migrations run automatically on backend startup. The dev profile uses `ddl-auto: update` for convenience during development.

## API Docs

Swagger UI is available at [http://localhost:8081/swagger-ui.html](http://localhost:8081/swagger-ui.html) when the backend is running.

## Docker Full Stack

To start all three services (database, backend on port 8080, frontend on port 3000):

```bash
docker compose -f infra/docker-compose.yml up
```

This mirrors the production topology and is useful for integration testing.
