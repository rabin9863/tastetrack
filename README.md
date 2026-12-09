# TasteTrack

TasteTrack is a SaaS-based Cafe Business Intelligence and Predictive Analytics platform for cafes and growing food businesses in Nepal. It is analytics-first rather than POS-first: operational modules exist to support cleaner cafe data, better dashboards, and future forecasting.

## Technology Stack

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Firebase, Firestore, Firebase Authentication, Firebase Storage
- Recharts
- Lucide React
- Vercel-ready deployment structure

## Getting Started

Install dependencies and create a local environment file:

```bash
npm install
cp .env.example .env.local   # never commit .env.local
```

The app refuses to start without an explicit Firebase environment. For local work, use the emulators:

```bash
# Terminal 1
firebase emulators:start --only auth,firestore --project demo-tastetrack
# Terminal 2
NEXT_PUBLIC_TASTETRACK_ENV=emulator TASTETRACK_ENV=emulator NEXT_PUBLIC_FIREBASE_EMULATORS=true \
  NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-tastetrack npm run dev -- --hostname 127.0.0.1 --port 3012
```

## Environment Variables

The browser settings are pinned in `src/lib/firebase/environment.ts`. Each value must match the registered app for the selected environment, or the app and API refuse to run. Templates: [`.env.example`](.env.example) (production) and [`.env.staging.example`](.env.staging.example) (staging).

| Variable | Scope | Production value |
| --- | --- | --- |
| `NEXT_PUBLIC_TASTETRACK_ENV` | Browser + server | `production` |
| `TASTETRACK_ENV` | Server | `production` (must equal the public value) |
| `NEXT_PUBLIC_FIREBASE_EMULATORS` | Browser + server | `false` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Browser | Registered web API key (verified by SHA-256 digest) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Browser | `taste-track-f3182.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Browser | `taste-track-f3182` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Browser | `747995250329` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Browser | `1:747995250329:web:8c4323b931baae3e384208` |
| `FIREBASE_ADMIN_PROJECT_ID` | Server secret | `taste-track-f3182` |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Server secret | Service account `client_email` |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Server secret | Service account `private_key` (literal `\n` sequences are accepted) |
| `IMPORT_MAX_BYTES`, `IMPORT_MAX_ROWS` | Server, optional | Leave unset to use the built-in import limits |

Never set `FIRESTORE_EMULATOR_HOST` or `FIREBASE_AUTH_EMULATOR_HOST` on a hosted deployment; the server rejects them outside emulator mode. On Vercel (`VERCEL=1`) all three `FIREBASE_ADMIN_*` values are required. Application Default Credentials are only used off Vercel, so no local key file path is needed in production. Storage is not used.

## Deploying to Vercel

1. Import the GitHub repository into Vercel (framework preset: Next.js, default build command `npm run build`).
2. Add every variable from the table above to the **Production** environment. Mark the three `FIREBASE_ADMIN_*` values as sensitive. Use a separate Vercel project or Preview environment with the staging values from `.env.staging.example` for staging.
3. Add the deployed domain to Firebase Authentication → Settings → Authorized domains.
4. Deploy Firestore indexes, wait for them to report `READY`, then deploy the rules (see [deployment readiness](docs/DEPLOYMENT_READINESS.md)).
5. Deploy, then run the post-deployment smoke checklist in [deployment readiness](docs/DEPLOYMENT_READINESS.md#post-deployment-smoke-checklist).

## Testing

Run the historical classification unit tests with Node.js 24:

```bash
node --experimental-transform-types --test tests/unit/*.test.mjs
```

With the emulators and the app running on `127.0.0.1:3012` (see above):

```bash
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  TASTETRACK_ENV=emulator NEXT_PUBLIC_TASTETRACK_ENV=emulator NEXT_PUBLIC_FIREBASE_EMULATORS=true \
  NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-tastetrack PLAYWRIGHT_BASE_URL=http://127.0.0.1:3012 \
  TABLE_TEST_ORIGIN=http://127.0.0.1:3012 APP_ORIGIN=http://127.0.0.1:3012
node --test --test-concurrency=1 tests/*.test.mjs
npx playwright test
npm run lint && npm run build && git diff --check
```

## Secrets and secret scanning

- `.env*` (except the two templates), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `serviceAccount*.json`, `service-account*.json`, `firebase-admin*.json`, `*firebase-adminsdk*.json`, `.firebase/` and `.vercel` are git-ignored.
- Firebase web API keys are public identifiers, but keep them out of the repository anyway; the templates leave them blank.
- Before every push, scan the tracked and untracked files:

  ```bash
  (git ls-files; git ls-files --others --exclude-standard) | tr '\n' '\0' | xargs -0 grep -nIE \
    "BEGIN (RSA |EC )?PRIVATE KEY|\"private_key\"|AIza[0-9A-Za-z_-]{35}|ghp_[0-9A-Za-z]{36}|github_pat_|AKIA[0-9A-Z]{16}|client_secret"
  ```

  No output means no match. If a key is ever committed, rotate it in Google Cloud first, then remove it from history.

## Project Structure

```text
src/
  app/                 App Router routes and route groups
  components/          Reusable UI, layout, analytics, and navigation components
  config/              Role and navigation configuration
  constants/           Shared constants
  data/mock/           Small frontend-only sample data
  hooks/               Reusable React hooks
  lib/firebase/        Firebase initialization and environment guards
  services/            Client services; services/server/ holds API-side logic
  types/               Shared TypeScript domain types
  utils/               General helpers
docs/                  Project and architecture documentation
```

## Current Milestone

Implemented: Firestore role resolution, cafe onboarding, trial subscriptions and plan entitlements, platform administration, POS with tables, takeaway and billing, customers with per-cafe phone identity, expenses, inventory, menu recipes, historical import, and live analytics (profit, RFM, Menu Engineering). Read the [Firebase setup](docs/AUTH_SETUP.md) and [deployment readiness](docs/DEPLOYMENT_READINESS.md) before testing against a cloud project.

## Future modules

Predictive analytics and forecasting remain planned.
