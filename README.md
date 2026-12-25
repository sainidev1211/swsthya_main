# Swasthya public product preview

This release is a no-account public preview of Swasthya. The first impression, public navigation and document reader work without an account. The existing authenticated client code remains available for reviewed backend integration, but its providers are **not mounted** and private pages cannot access patient data through this preview.

## Local build and QA

```sh
npm ci
npm run dev
npm run build
npm run test:security
npx playwright install chromium
node test/browser-smoke.mjs
```

The production smoke test serves the built files with the Vercel security headers on a local-only port. It uses only invented sample records and a generated synthetic document, exercises mobile and desktop navigation, actual OCR, public preview interactions and removed auth/private routes, and rejects external/API requests. Set `CHROMIUM_PATH` if using a compatible system Chromium, and optionally `QA_SCREENSHOTS_DIR` to save screenshots.

## What is available

- Public workspace, sample health timeline/reminders, family consent and clinician review previews. Sample actions are in memory only and do not represent clinical decisions, bookings, messages or real permissions.
- On-device English OCR for PNG/JPEG/WebP/BMP images. The pinned Tesseract worker, WASM core and English model are copied from installed dependencies to same-origin static assets during development and build; no external CDN or upload is required. Text/image processing is transient and no output is saved automatically. Users must compare extracted information with original documents and consult their clinician. OCR is not diagnosis or medication advice.
- Official healthcare provider/hospital discovery links and public emergency information. External sites have independent terms and availability. No affiliation or ABDM integration is claimed.

## What is not available

Real patient profiles, family access, clinical appointment booking, clinician chat, prescriptions, persistent reminders and AI clinical advice are unavailable in public preview. The supplied repository contains only the frontend, not the medical server or database. Do not deploy older authenticated routes with a localhost backend or unaudited server configuration.

A production medical backend must undergo independent verification of identity, patient/clinician roles, consent, file and record permissions, authenticated Socket.IO rooms, confirmed appointment/reminder acknowledgments, exact-origin CORS, encryption, backups, retention and privacy safeguards. Any clinical AI requires independent clinician and privacy review before patient-facing use. No real patient data should be used in development or demonstration.

If the authenticated product is resumed later, configure its verified HTTPS `VITE_API_URL` (including API prefix) and optional HTTPS `VITE_SOCKET_URL` through the deployment environment, not committed secrets. The retained API boundary fails closed on missing/insecure production endpoints and requires bearer tokens on private requests, but server-side authorization remains mandatory. Restoring private routes requires an explicit product/backend review, not just removing the preview notice.
