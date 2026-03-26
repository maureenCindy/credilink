# RepayIntel — Authentication & Permissions

## Authentication

Multiple authentication methods are supported:

- **Passwordless OTP** — Primary auth flow. One-time passcodes delivered via email or SMS.
- **Google OAuth2** — ID token exchange. The backend validates the Google-issued token and issues a local JWT.
- **TOTP 2FA** — Optional time-based one-time password as a second factor.

### Token Management

- **Access tokens**: JWT signed with HS256. Expiry is configurable. Claims include user ID, tenant ID, and roles.
- **Refresh tokens**: Stored in the database. Delivered to clients via `HttpOnly` cookies to prevent XSS-based theft.

## Security Filter Chain

Requests pass through filters in this order:

1. **RateLimitFilter** — Applied before authentication. Throttles abusive clients.
2. **JwtAuthFilter** (order=1) — Validates the access token, populates the Spring Security context.
3. **TenantFilter** (order=2) — Extracts tenant ID from JWT claims into `TenantContext`.

Configuration:

- CSRF is disabled (stateless API, no server-side sessions).
- CORS origins are configurable per environment.

## Rate Limiting

- **Algorithm**: In-memory sliding window using `ConcurrentHashMap`.
- **Limit**: 10 requests per 60 seconds on authentication endpoints.
- **Client identification**: IP-based, resolved from `X-Forwarded-For` header (supports reverse proxy deployments).

Note: The in-memory store does not survive restarts and is not shared across instances. Suitable for single-node deployments.

## Authorization

Role-based access is enforced at the controller layer using `@PreAuthorize` annotations.

### Roles

| Role       | Scope                                                       |
|------------|-------------------------------------------------------------|
| OWNER      | Full access to all tenant resources and settings.           |
| STAFF      | Access limited to assigned staff groups and their entities.  |
| LENDER     | Read-only access to their own portfolio.                    |

Example: `@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")`

## Staff Permissions

Staff access is fine-grained, controlled through **StaffGroups**:

- Each group defines entity-level permissions (which resource types a staff member can view or modify).
- **StaffPermissionService** resolves the effective permission set for the current user.
- **ResponseShaper** applies field-level masking on API responses based on the staff member's visibility tier.

### Visibility Tiers

| Tier       | Fields Visible                                    |
|------------|---------------------------------------------------|
| none       | No access to the entity.                          |
| reference  | ID and display name only.                         |
| basic      | Non-sensitive summary fields.                     |
| standard   | Most fields, sensitive data redacted.             |
| full       | All fields including sensitive data.              |

## Encryption

- **Passwords**: Hashed with BCrypt (cost factor 12).
- **Sensitive fields**: Encrypted at rest using AES-256-GCM via `EncryptionConverter` (JPA attribute converter). Applied to bank account numbers and similar PII.
