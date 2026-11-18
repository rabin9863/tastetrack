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

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env.local
```

Fill in the Firebase public environment variables in `.env.local`. Do not commit `.env.local`.

Run the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

## Project Structure

```text
src/
  app/                 App Router routes and route groups
  components/          Reusable UI, layout, analytics, and navigation components
  config/              Role and navigation configuration
  constants/           Shared constants
  data/mock/           Small frontend-only sample data
  hooks/               Reusable React hooks
  lib/firebase/        Firebase initialization
  types/               Shared TypeScript domain types
  utils/               General helpers
docs/                  Project and architecture documentation
```

## Current Milestone

The current milestone includes Firestore role resolution, cafe onboarding, trial subscriptions, plan entitlements, and platform cafe and subscription management. Read the [Firebase setup](docs/AUTH_SETUP.md) before testing against a cloud project or local emulator.

## Future modules

Operational POS and order processing, payment collection, historical import processing, aggregation jobs, and predictive analytics remain planned.
