# Security Summary

This report summarizes the pre-launch security hardening completed across the Roomee application and backend APIs.

## Authentication, Sessions & Password Resets
- **Real login and salted password hashing**: Every account password—including public registrations and seeded bootstrap accounts—is hashed using salted `scrypt` with 16-byte random salts and verified with timing-safe comparisons (`src/server/authService.ts`). Unauthenticated portal entry (`/api/auth/portal-enter`) and unclaimed password takeover (`claim-credential`) were locked down so no session can be opened without valid credentials or OTP verification.
- **Expiring session tokens & secure client storage**: Signed HMAC session tokens include issued-at (`iat`) and expiration (`exp`, 12-hour lifetime) claims validated on every request (`src/server/authService.ts`). Client session tokens stay strictly in memory (`src/services/authClient.ts`) rather than persistent browser storage.
- **Brute-force lockouts & expiring single-use reset links**: Repeated wrong passwords trigger a 15-minute lockout after 5 failed attempts (`429`), and API rate limiters guard login, OTP, verification resend, password reset, and contact routes (`server.ts`). Password reset tokens are stored as SHA-256 hashes, expire after 10–15 minutes (`410 RESET_TOKEN_EXPIRED`), work only once (`410 RESET_TOKEN_USED`), and automatically revoke prior active sessions upon password change.

## API Keys, Secrets & Debug Mode
- **Server-only secrets & gateway webhooks**: Paystack, DPO Pay, M-Pesa, SMTP, TalkSasa, and session secrets live exclusively on the server and are configured via environment variables (`.env.example`, `src/server/financeDb.ts`). Webhook verification fails closed (`401`) when Paystack signatures or DPO company tokens are missing or invalid (`src/server/paystackPaymentAdapter.ts`, `src/server/dpoPaymentAdapter.ts`). Hardcoded UI hint examples were replaced with non-secret placeholder guidance (`src/components/admin/settings/PaymentGatewaysConfig.tsx`).
- **Debug output off in production**: `x-powered-by` is disabled, internal 500 error details are hidden when running in production (`server.ts`), and verification/OTP preview codes are omitted from API responses in production (`src/server/authService.ts`, `src/server/phoneService.ts`).
- **Git & codebase secret scan**: No `.git` repository directory exists in this workspace, so commit history could not be inspected; however, a full workspace scan across `src/`, `server.ts`, and `firestore.rules` confirmed zero hardcoded private secrets or browser-exposed `VITE_*` private keys.

## Transport, Headers, CSRF, Validation & XSS
- **HTTPS & defensive headers**: Production non-localhost HTTP traffic is redirected to HTTPS (`301`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` are applied (`src/server/securityMiddleware.ts`), while preserving iframe embedding compatibility for preview environments.
- **CORS & CSRF protection**: Explicit origin allowlisting plus state-changing CSRF checks (`Origin`/`Referer` and `X-Requested-With: XMLHttpRequest` or `Authorization: Bearer`) block forged cross-site POST/PUT/PATCH/DELETE calls (`403`), with `X-Requested-With` injected automatically by client fetch wrappers (`src/services/authClient.ts`). Webhook callbacks remain exempt and verify cryptographic signatures/tokens instead.
- **XSS, SQL safety & upload allowlists**: Direct `innerHTML` cleanup sinks in `src/components/hunter/Panorama360Canvas.tsx` were replaced with `replaceChildren()`. SQLite queries use parameterized prepared statements (`src/server/reservationDb.ts`). File uploads across maintenance reports, condition reports, and KYC submissions enforce strict MIME, extension (blocking `.svg`/HTML/scripts), filename sanitization, and decoded size limits (`validateUploadedAttachments`).

## Database Rules, Admin Locks & Server Price Checks
- **Database & API tenant isolation**: `firestore.rules` enforces default-deny access with public vs. private subcollection separation and owner/participant/admin rules (`npx eslint firestore.rules` clean). Backend routes verify signed Bearer tokens and refuse forged role headers, blocking cross-tenant statements, cross-landlord leases, and unauthorized viewing/dispatch/parking/maintenance mutations (`src/server/financeRoutes.ts`, `src/server/marketplaceRoutes.ts`).
- **Admin gates & authoritative server pricing**: Payment Center, refunds, SMS/SMTP admin config, CMS management, and KYC policy routes enforce `FINANCE_ADMIN`/`SUPER_ADMIN` role checks. Reservation and checkout payment endpoints validate positive finite amounts and reject tampered reservation fees against server unit records (`validateServerPaymentAmount` and `getUnitStatus`).
- **Dependencies cleaned & updated**: Removed the unused `autoprefixer` package and resolved the `@grpc/grpc-js` advisory via `^1.14.7` (`package.json`), bringing `bun audit --json` to zero reported advisories.

---

## PoC Verification

All checks below were executed after the final code edit, build (`npm run build`), TypeScript check (`tsc --noEmit`), and live dev server restart against `http://127.0.0.1:3000`:

| Check | Target / Flow | Observed Result |
| :--- | :--- | :--- |
| Security & iframe headers | `GET /api/health` | `200`, `x-powered-by` absent, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, no `x-frame-options` |
| Unauthenticated admin & portal lock | `GET /api/admin/cms`, `GET /api/payment-center/overview`, `POST /api/reservation/create-hold`, `POST /api/viewing/generate-pin`, `POST /api/payments/initiate`, `POST /api/auth/portal-enter` | `401` across all 6 endpoints |
| Seeded Super Admin takeover blocked | `POST /api/auth/claim-credential` targeting `admin@roomee.co.ke` | `409 CREDENTIAL_ALREADY_CLAIMED` |
| CSRF cross-origin & missing header | `POST /api/cms/contact` (`Origin: https://evil.example`), `POST /api/auth/portal-enter` without `X-Requested-With` | `403` on both requests |
| Registration & weak password rejection | `POST /api/auth/register` with `"123"` vs. valid password -> `/api/auth/verify-email` -> `/api/auth/login` | `400` on weak password; `201` -> `200` -> `200` Bearer session issued |
| Login brute-force lockout | 6 failed attempts on `POST /api/auth/login` | `429` lockout on 6th attempt |
| Expiring & single-use password reset | `verifyPasswordResetToken` after 1ms TTL expiration; `confirmPasswordReset` followed by replay and old-session `verifySessionToken` | Expired token rejected (`410 RESET_TOKEN_EXPIRED`), valid confirm (`200`), replay rejected (`410 RESET_TOKEN_USED`), old session invalidated (`null`), new password login succeeds |
| RBAC header spoofing & cross-tenant IDOR | Signed-in `HUNTER` sending `x-roomee-role: SUPER_ADMIN` / `FINANCE_ADMIN` / `CARETAKER` on `/api/admin/cms`, `/api/payment-center/overview`, `/api/viewing/verify-pin`; `GET /api/tenant/statement?tenantId=user_amina` | `403` on all 4 requests |
| Authoritative price validation | `POST /api/payments/initiate` (negative KES `-100`, tampered reservation KES `1` on `prop_18k`/`unit_2b`); `POST /api/mpesa/initiate-stk-push` (tampered KES `1`) | `400` rejected with server unit fee mismatch (`KSh 1,000`) |
| Dangerous upload rejection | `POST /api/kyc/submit` with `evil.svg` (`image/svg+xml`) | `400` rejected |
| Fail-closed payment webhooks | Forged `POST /api/payments/webhook/paystack` and `POST /api/payments/webhook/dpopay` | `401` rejected |
| Rules, dependencies & workspace scan | `npx eslint firestore.rules`, `bun audit --json`, `tsc --noEmit`, `compile_applet`, workspace grep for secrets/`.innerHTML` | 0 rule lint errors, `{}` (0 audit advisories), build & typecheck passed, 0 active DOM injection sinks or exposed private keys |
