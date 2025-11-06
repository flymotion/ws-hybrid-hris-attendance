# Security Guidelines for WSL HRIS & Attendance System

This document defines the security requirements and best practices for the WSL HRIS & Attendance System, built on the `ws-hybrid-hris-attendance` Next.js starter kit. It aligns with industry-standard principles to ensure robust protection of data, services, and users.

---

## 1. Security Principles

- Security by Design: Embed security at every stage—design, development, testing, deployment.
- Least Privilege: Grant each component, service, and user only the permissions needed.
- Defense in Depth: Layer controls so a single failure does not compromise the system.
- Fail Securely: On errors or timeouts, avoid leaking sensitive information or leaving insecure states.
- Secure Defaults: All features default to the most restrictive, secure configuration.

---

## 2. Authentication & Access Control

### 2.1 User Authentication

- Use Better Auth as the foundation for sign-up/sign-in and session management.
- Enforce strong password policies: minimum length, complexity, rotation where required.
- Store passwords with Argon2 or bcrypt using per-user salts.
- Implement Multi-Factor Authentication (MFA) via WhatsApp OTP using the Onesender API.

### 2.2 Session Management & JWT

- Generate high-entropy session identifiers or JWTs.
- Set cookie flags: `HttpOnly`, `Secure`, `SameSite=Strict`.
- Enforce idle and absolute session timeouts with safe logout endpoints.
- Validate JWT signatures, `exp` claim, and disallow the `none` algorithm.

### 2.3 Role-Based Access Control (RBAC)

- Augment the user model with a strict `role` property (e.g., `employee`, `admin`).
- Enforce RBAC at:  
  - **Page level** via Next.js middleware in `/app/middleware.ts`.  
  - **API routes** in `/app/api/**/route.ts` with guard functions.
  - **UI** by conditionally rendering navigation and components (e.g., `app-sidebar.tsx`).
- Deny-by-default: any unrecognized or missing role must be rejected.

---

## 3. Input Validation & Output Encoding

- Use Zod (or a similar schema library) to validate all incoming data on API routes and forms.
- Sanitize and strictly validate:
  - Attendance submissions (timestamps, GPS coordinates, image files).
  - Leave and cash advance request forms.
  - Query parameters and URL segments for pagination or filtering.
- Encode all dynamic data before rendering in React components or HTML to prevent XSS.
- Whitelist allowed file types and enforce maximum file sizes for selfie uploads.
- Reject path traversal by sanitizing filenames; store uploads in a dedicated, non-public S3 bucket or similar.

---

## 4. Data Protection & Privacy

### 4.1 Encryption

- Enforce TLS 1.2+ for all client–server and internal service communication.
- Encrypt sensitive fields at rest in the database if storing PII (e.g., national IDs).
- Store JWT secrets, database credentials, and API keys in a secrets manager (e.g., AWS Secrets Manager, HashiCorp Vault), _not_ in code or `.env` files checked into source control.

### 4.2 Database Security

- Use a dedicated database user with least‐privilege rights.
- Enable SSL/TLS connections to PostgreSQL.
- Sanitize all Drizzle ORM queries to prevent SQL injection (Drizzle uses parameterized queries by default).

### 4.3 Privacy Compliance

- Collect only necessary PII; define data retention and deletion policies in line with GDPR/CCPA.
- Mask or redact sensitive fields in logs and API responses.
- Provide user‐friendly privacy notices and allow for data deletion on request.

---

## 5. API & Service Security

- Enforce HTTPS by redirecting HTTP requests at the load‐balancer or proxy.
- Implement rate limiting on critical endpoints (e.g., login, OTP) using middleware (e.g., `express-rate-limit` or Next.js Edge functions).
- Restrict CORS to trusted origins only; avoid `*`.
- Use appropriate HTTP methods:  
  - `GET` for reads,  
  - `POST` for creates,  
  - `PUT/PATCH` for updates,  
  - `DELETE` for deletions.
- Version all APIs under `/app/api/v1` (or higher) to allow safe evolution.
- Return minimal data in responses; avoid exposing internal IDs or stack traces.

---

## 6. Web Application Security Hygiene

- Apply Content Security Policy (CSP) headers to restrict script, style, and frame sources.
- Set security headers globally:
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`  
  - `X-Content-Type-Options: nosniff`  
  - `X-Frame-Options: DENY`  
  - `Referrer-Policy: same-origin`
- Protect state‐changing requests against CSRF by using synchronizer tokens or the double‐submit cookie pattern.
- Load third‐party scripts with Subresource Integrity (SRI).
- Avoid storing sensitive data in `localStorage` or `sessionStorage`.

---

## 7. Infrastructure & Deployment Security

- Containerization:
  - Use minimal Docker base images (e.g., `node:18-alpine`).
  - Run application processes as a non‐root user.
- Host and network:
  - Expose only required ports (e.g., 443) and disable unused services.
  - Harden OS images and keep them updated.
- Secrets Management:
  - Inject secrets at runtime via environment or secret volumes; do not bake them into images.
- Disable debug mode and verbose logging in production.

---

## 8. Dependency Management & CI/CD

- Maintain a lockfile (`package-lock.json`) and audit dependencies regularly.
- Integrate SCA tools (e.g., GitHub Dependabot, Snyk) in CI to detect vulnerabilities.
- Mandate security and lint checks in pull requests.
- Scan container images for CVEs before deployment.

---

## 9. Testing, Logging & Monitoring

- Testing:
  - Unit tests (Jest/Vitest) for business logic (e.g., geolocation radius, payroll calculations).
  - Integration tests for API endpoints and database interactions.
  - End-to-End tests (Playwright/Cypress) for critical user flows (e.g., clock-in -> report generation).
- Logging & Monitoring:
  - Use a structured logger (e.g., Pino) to capture errors and key events.
  - Scrub PII from logs.
  - Integrate APM/monitoring (e.g., Datadog, New Relic) and set up alerting for anomalies.

---

## 10. Next Steps & Continuous Improvement

- Conduct regular security reviews and penetration tests.
- Update threat models as features evolve (e.g., selfie uploads, map integrations).
- Train the development team on secure coding standards and conduct periodic code audits.
- Keep the security handbook and procedures up-to-date as the system scales.

By adhering to these guidelines, the WSL HRIS & Attendance System will achieve a strong security posture and protect both the organization and its users from potential threats.