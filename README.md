# Swasthya — healthcare partner platform

The active application uses an authenticated same-origin API and a persistent PostgreSQL data model. It has no guest medical accounts, invented patient histories, mock provider listings, fake bookings, checkout or shipment success. Public landing, official provider resources and emergency information remain available without sign-in.

## Run locally

Node 22+ or 24, npm, and a Swasthya-specific Google OAuth web client are needed for real sign-in. The local backend uses embedded PostgreSQL (PGlite) persisted in a private directory, not a mock. **Do not use real patient information until deployment, clinical, provider and privacy controls are independently reviewed.** No production keys or data are included.

```sh
npm ci
cp .env.example .env
# Edit .env using a secure editor; generate a unique key once:
# node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Set SWASTHYA_DATA_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SWASTHYA_ADMIN_EMAILS and a long CRON_SECRET.
# Use http://localhost:5173/api/v1/auth/google/callback as the exact Google redirect.
npm run db:migrate
npm run api:dev      # terminal 1, loopback :5100; includes local 30s queue worker
npm run dev          # terminal 2, http://localhost:5173/
# For dedicated external PostgreSQL only: npm run worker (separate worker).
```

If the backend or OAuth is unconfigured, private services fail closed. Keep the encryption key safe and consistent; rotating keys requires planned migration. Google only requests openid, email and profile. No Gmail/Drive scopes, no client-side credential storage, and no public test-login endpoint.

## Implemented workflows

- Real Google OIDC authorization-code flow with PKCE, state, nonce, issuer/audience-verified ID tokens and opaque hashed server sessions.
- Encrypted private records, dates, corrected local OCR text, owner-only PDF/PNG/JPEG/WebP originals up to 2 MB, personal reminders, deletion/export and source-linked historical search.
- Family members sign in to their own accounts. Individual record text is shared by revocable, expiring, email-bound invitation; originals remain owner-only. Search isolates the selected person.
- Medical terminology retrieval model fitted from the official **U.S. National Library of Medicine Medical Subject Headings (MeSH), 2026 archived edition**; 23,620 descriptors, 129,081 preferred-concept aliases and 34,690 vocabulary IDF weights. It performs local synonym-informed lexical retrieval of accessible records only. No model makes diagnoses, medication safety determinations, treatment recommendations or predictions. NLM does not endorse Swasthya. Source: https://www.nlm.nih.gov/databases/download/mesh.html; terms: https://www.nlm.nih.gov/databases/download/terms_and_conditions_mesh.html. Rebuild: `python scripts/train-mesh.py /path/to/desc2026.gz 2026`. The compiled gzip model is checked into `server/model/`; the full source XML is not committed. Optional existing AI proxy can expand generic search terms **only** after provider/privacy review, server configuration and explicit per-query user consent. No historical records or account identifiers are transmitted.
- Provider applications require human verification by a distinct authorized administrator; no self-approval. Only verified providers appear in the directory. Admins can see provider registration evidence and aggregate operations, **not** private patient records.
- Medicine requests, pharmacist-reviewed quotes, ₹30 platform commission, ₹20–₹60 delivery quote (₹0 pickup), patient acceptance as a request only, pharmacy-confirmed external fulfillment, actual pickup/delivery tracking. Delivery partners access address/contact only while assigned and delivery is active, not medicine or record data. Normal/fast preferences are not a delivery guarantee or emergency service. Licensed partner is responsible for legal prescription, fulfillment and payment checks; Swasthya never collects prescription medication payment.
- Verified doctor consultation requests, confirmation, completion, private participant messages, seven-day doctor access to specifically consented record text during a confirmed consultation. Doctor cannot browse patient histories without that permission; patient may revoke immediately. Insurance and health-plan requests go to verified providers for official information; no purchases/claims approval.
- Durable DB automation queue with transactionally enqueued provider/request events, consultation reminders and personal reminders, idempotent notification keys, concurrent-worker safety and automatic retrieval of due in-app updates. Worker processes current real state; no generated payment/booking/fulfillment success. Vercel daily cron endpoint is protected by `CRON_SECRET`; faster background scheduling requires an appropriate plan/worker service. No SMS, emergency monitoring or live dispatch integration is claimed.

## Hosted restricted pilot

Before testing on a hosted database, set `SWASTHYA_PILOT_ENABLED=true`, `SWASTHYA_AUTH_ALLOWED_EMAILS` to the comma-separated verified Google email addresses of approved testers, and leave `SWASTHYA_LIVE_ENABLED=false`. OAuth must be app-restricted even if Google permits basic scopes to other identities. Existing sessions from identities no longer allowed are denied. Only synthetic records are permitted during the pilot. Use a dedicated database and keep the preview protected.

## Production deployment gate

Use a **dedicated** production PostgreSQL service with verified TLS, backup/restore, least-privilege service credentials and independently reviewed hosting/data retention. Do not reuse ApplyOne's database. Set private server environment variables in the existing Swasthya Vercel project: `APP_ORIGIN` (exact HTTPS site origin), `DATABASE_URL`, `SWASTHYA_DATA_KEY` (32-byte random base64), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SWASTHYA_ADMIN_EMAILS`, `CRON_SECRET` (long random secret). Configure the exact Google redirect `https://YOUR_SWASTHYA_DOMAIN/api/v1/auth/google/callback`. Set optional reviewed AI endpoint/key/model only if the intended server-side provider has been approved for the stated data handling. Set `SWASTHYA_LIVE_ENABLED=true` only after these checks and explicit approval; run migration against the dedicated database. Google OAuth access must be tested with the intended account before launch.

The system cannot manufacture verified doctors, pharmacies, delivery partners or insurers. The owner must verify onboarding evidence and contractual/regulatory operating requirements, incident response, privacy notice/contact, data retention and independent clinical/privacy review. Verify actual provider relationships and end-to-end controlled pilot fulfillment before accepting real users. The integrated quote/request tracking is real, but actual licensed fulfillment and payments happen with verified providers; no stock or sales are assumed.

## Verification

```sh
npm run test:security
npm run test:workflows
npm run build
CHROMIUM_PATH=/path/to/chromium node test/browser-smoke.mjs
npm audit --omit=dev
```

The backend tests use real persisted, isolated PGlite PostgreSQL and synthetic sessions; they exercise OAuth state and nonce contract, encryption, access controls, cross-account isolation, retrieval, consent, pharmacy, delivery, consultation, insurance, automation deduplication and restart persistence. Browser tests use the actual built frontend and same-origin HTTP API, only synthetic data. Live Google OAuth, production database and real-world providers require the configuration and independent verification above. The old preview code is not mounted.
